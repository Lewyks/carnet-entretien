// Dictée vocale : bouton micro dans le coin d'une zone de texte.
// Le texte dicté s'écrit directement dans la zone, sans ouvrir le clavier.
// Utilise la reconnaissance vocale intégrée au navigateur (la même que la dictée d'Apple) ;
// si l'appareil ne la propose pas, aucun bouton n'est affiché.
import { toast } from './ui.js';

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

const MIC_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/>
  <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" fill="none"/></svg>`;
const STOP_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>';

const ERRORS = {
  'not-allowed': "Micro refusé. Autorisez le micro pour cette app (Réglages de l'iPhone › Safari › Micro).",
  'service-not-allowed': "Dictée indisponible. Vérifiez que « Dictée » est activée (Réglages › Général › Clavier).",
  'audio-capture': 'Aucun micro disponible.',
  network: 'Dictée indisponible : vérifiez la connexion internet.',
  'no-speech': "Je n'ai rien entendu. Touchez le micro et parlez.",
};

let active = null; // une seule dictée à la fois

/**
 * Ajoute un bouton micro dans le coin droit de `textarea`.
 * @returns {() => void} fonction qui arrête la dictée (à appeler en quittant la page).
 */
export function addDictation(textarea) {
  if (!Recognition) return () => {};

  const wrap = document.createElement('div');
  wrap.className = 'dictation-wrap';
  textarea.parentNode.insertBefore(wrap, textarea);
  wrap.append(textarea);
  textarea.classList.add('has-mic');

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'mic-btn';
  wrap.append(btn);

  let rec = null;
  let base = '';
  let cancelled = false; // arrêt voulu (changement de page) : pas de message d'erreur

  const setUi = (on) => {
    btn.classList.toggle('listening', on);
    btn.innerHTML = on ? STOP_ICON : MIC_ICON;
    btn.setAttribute('aria-label', on ? 'Arrêter la dictée' : 'Dicter du texte');
    btn.setAttribute('aria-pressed', String(on));
  };
  setUi(false);

  const write = (spoken) => {
    let text = spoken.replace(/\s+/g, ' ').trim();
    if (!text) return;
    // Majuscule en début de texte ou de phrase.
    if (!base.trim() || /[.!?]\s*$/.test(base)) text = text[0].toLocaleUpperCase('fr') + text.slice(1);
    const sep = base && !/\s$/.test(base) ? ' ' : '';
    textarea.value = base + sep + text;
    textarea.dispatchEvent(new Event('input', { bubbles: true })); // agrandit la case + enregistre
  };

  let finishCurrent = () => {};
  const stop = () => {
    if (!rec) return;
    rec.stop();
    // Sécurité : si iOS ne confirme pas l'arrêt, remettre le bouton à l'état normal.
    setTimeout(finishCurrent, 1500);
  };

  const start = () => {
    if (active) active();
    // Fermer le clavier s'il est ouvert : la dictée écrit seule dans la case.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    base = textarea.value;
    cancelled = false;
    rec = new Recognition();
    rec.lang = 'fr-FR';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      // Tout le texte de cette dictée (définitif + en cours), réécrit à chaque fois.
      write(Array.from(e.results, (r) => r[0].transcript).join(' '));
    };
    // Fin de la dictée (iOS ne signale pas toujours « end » après une erreur).
    const current = rec;
    const finish = () => {
      if (rec !== current) return;
      rec = null;
      if (active === stop) active = null;
      setUi(false);
    };
    finishCurrent = finish;
    rec.onerror = (e) => {
      finish();
      if (e.error === 'aborted' && cancelled) return;
      // « aborted » sans action de l'utilisateur : le moteur de dictée n'a pas pu démarrer.
      const msg = e.error === 'aborted' ? "La dictée n'a pas pu démarrer sur cet appareil." : ERRORS[e.error];
      toast(msg || 'La dictée a été interrompue.', { duration: 4000 });
    };
    rec.onend = finish;
    try {
      rec.start();
      active = stop;
      setUi(true);
    } catch {
      rec = null;
      toast('La dictée ne peut pas démarrer pour le moment.');
    }
  };

  // pointerdown + preventDefault : le toucher ne donne pas le focus à la case (pas de clavier).
  btn.addEventListener('pointerdown', (e) => e.preventDefault());
  btn.addEventListener('click', () => (rec ? stop() : start()));

  return () => { if (rec) { cancelled = true; rec.abort(); } };
}
