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

// Un seul moteur de dictée pour toute l'app, réutilisé d'une dictée à l'autre :
// sur iPhone, recréer un moteur à chaque fois peut empêcher les dictées suivantes de fonctionner.
let recognizer = null;
function getRecognizer() {
  if (!recognizer) {
    recognizer = new Recognition();
    recognizer.lang = 'fr-FR';
    recognizer.continuous = true;
    recognizer.interimResults = true;
  }
  return recognizer;
}

// Champ qui utilise le moteur en ce moment : fonction qui le « libère » (bouton remis au bleu).
let releaseActive = null;

const safely = (fn) => { try { fn(); } catch { /* moteur déjà arrêté */ } };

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

  let listening = false;
  let session = 0; // numéro de la dictée en cours : ignore les événements d'une dictée précédente
  let base = '';

  const setUi = (on) => {
    listening = on;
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

  // Ce champ n'utilise plus le moteur.
  const release = () => {
    session++;
    if (releaseActive === release) releaseActive = null;
    setUi(false);
  };

  const stop = () => {
    const r = getRecognizer();
    const id = session;
    safely(() => r.stop()); // laisse iOS terminer la phrase en cours
    // Sécurité : si iOS ne confirme pas l'arrêt, on coupe complètement le moteur
    // (sinon le micro reste occupé et la dictée suivante ne démarre pas).
    setTimeout(() => {
      if (session !== id) return;
      release();
      safely(() => r.abort());
    }, 1500);
  };

  const start = () => {
    if (releaseActive) releaseActive(); // une seule dictée à la fois
    // Fermer le clavier s'il est ouvert : la dictée écrit seule dans la case.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    base = textarea.value;
    const id = ++session;
    const r = getRecognizer();
    let retrying = false;

    r.onresult = (e) => {
      if (session !== id) return;
      // Tout le texte de cette dictée (définitif + en cours), réécrit à chaque fois.
      write(Array.from(e.results, (x) => x[0].transcript).join(' '));
    };
    r.onerror = (e) => {
      if (session !== id || retrying) return;
      release();
      if (e.error !== 'no-speech') recognizer = null; // moteur neuf au prochain essai
      // « aborted » sans action de l'utilisateur : le moteur de dictée n'a pas pu démarrer.
      const msg = e.error === 'aborted' ? "La dictée n'a pas pu démarrer sur cet appareil." : ERRORS[e.error];
      toast(msg || `La dictée a été interrompue (${e.error}).`, { duration: 4000 });
    };
    r.onend = () => {
      if (session !== id || retrying) return;
      release();
    };

    releaseActive = release;
    setUi(true);
    try {
      r.start();
    } catch {
      // La dictée précédente n'est pas encore totalement arrêtée : on la coupe et on réessaie.
      retrying = true;
      safely(() => r.abort());
      setTimeout(() => {
        retrying = false;
        if (session !== id) return;
        try {
          r.start();
        } catch {
          release();
          recognizer = null; // moteur neuf au prochain essai
          toast('La dictée ne peut pas démarrer pour le moment. Réessayez.');
        }
      }, 500);
    }
  };

  // pointerdown + preventDefault : le toucher ne donne pas le focus à la case (pas de clavier).
  btn.addEventListener('pointerdown', (e) => e.preventDefault());
  btn.addEventListener('click', () => (listening ? stop() : start()));

  // En quittant la page : couper la dictée de ce champ, sans message.
  return () => {
    if (!listening) return;
    release();
    safely(() => getRecognizer().abort());
  };
}
