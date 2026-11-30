// Petits utilitaires d'interface partagés par toutes les vues.

/** Échappe le texte pour l'insérer sans risque dans du HTML. */
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

/** Morceau de HTML déjà sûr (ne sera pas ré-échappé). */
class SafeHtml {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}
export const raw = (value) => new SafeHtml(value);

const part = (v) => (v instanceof SafeHtml ? v.value
  : Array.isArray(v) ? v.map(part).join('')
  : v === false || v == null ? '' : esc(v));

/** Gabarit HTML : html`<p>${texte}</p>`.
 *  Les valeurs interpolées sont échappées automatiquement ; les gabarits html``
 *  imbriqués (et les tableaux de gabarits) sont insérés tels quels. */
export function html(strings, ...values) {
  return raw(strings.reduce((out, str, i) => out + part(values[i - 1]) + str));
}

// ---------- Format ----------
const euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
export const formatAmount = (cents) => euro.format((cents || 0) / 100);

const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
export function formatDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return dateFmt.format(new Date(y, m - 1, d));
}

export function todayISO() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "45,90" ou "45.9" ou "1 200" -> 4590 centimes. Retourne null si invalide. */
export function parseAmount(input) {
  const s = String(input).replace(/[\s €]/g, '').replace(',', '.');
  if (s === '') return null;
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return null;
  return Math.round(parseFloat(s) * 100);
}

const km = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
export const formatMileage = (value) => `${km.format(value)} km`;

/** "123 456" ou "123.456" ou "123456 km" -> 123456. Retourne null si vide, NaN si invalide. */
export function parseMileage(input) {
  const s = String(input).replace(/[\s\u00a0\u202f.]/g, '').replace(/km$/i, '');
  if (s === '') return null;
  if (!/^\d{1,7}$/.test(s)) return NaN;
  return Number(s);
}

/** 4590 -> "45,90" pour pré-remplir un champ. */
export const amountToInput = (cents) => (cents / 100).toFixed(2).replace('.', ',');

// ---------- Paiement ----------
/** Sélecteur « Payé ? OUI / NON » d'un entretien. */
export const paidToggle = (m) => html`
  <div class="paid-toggle" role="group" aria-label="Payé ?" data-paid-for="${m.id}">
    <span class="paid-label">Payé ?</span>
    <button type="button" class="paid-yes ${m.paid ? 'on' : ''}" data-paid="1" aria-pressed="${!!m.paid}">OUI</button>
    <button type="button" class="paid-no ${m.paid ? '' : 'on'}" data-paid="0" aria-pressed="${!m.paid}">NON</button>
  </div>`;

/** Étiquette « Payé » (vert) ou « Non payé » (rouge). */
export const paidBadge = (paid) => html`<span class="badge ${paid ? 'badge-paid' : 'badge-unpaid'}">${paid ? 'Payé' : 'Non payé'}</span>`;

// ---------- En-tête ----------
export function setHeader({ title, back, garage = true, settings = true }) {
  document.getElementById('garage').hidden = !garage;
  document.getElementById('settings').hidden = !settings;
  document.getElementById('title').textContent = title;
  document.title = title === 'Véhicules' ? "Carnet d'entretien" : `${title} – Carnet d'entretien`;
  const backEl = document.getElementById('back');
  if (back) {
    backEl.href = back;
    backEl.hidden = false;
  } else {
    backEl.hidden = true;
  }
}

// ---------- Confirmation ----------
/** Affiche une boîte de confirmation. Résout true si l'utilisateur confirme. */
export function confirmAction(message, okLabel = 'Supprimer', {
  alert = false, primary = alert, cancelLabel = 'Annuler', onConfirm = null,
} = {}) {
  const dialog = document.getElementById('confirm-dialog');
  document.getElementById('confirm-message').textContent = message;
  const okBtn = document.getElementById('confirm-ok');
  const cancelBtn = dialog.querySelector('button[value="cancel"]');
  okBtn.textContent = okLabel;
  okBtn.className = `btn ${primary ? 'btn-primary' : 'btn-danger'}`;
  cancelBtn.textContent = cancelLabel;
  cancelBtn.hidden = alert;
  // Appelé directement dans le toucher (nécessaire pour ouvrir la feuille de partage iPhone).
  okBtn.onclick = onConfirm ? () => onConfirm() : null;
  if (alert && typeof dialog.showModal !== 'function') {
    window.alert(message);
    return Promise.resolve(true);
  }
  if (typeof dialog.showModal !== 'function') {
    const ok = window.confirm(message); // très vieux navigateurs
    if (ok && onConfirm) onConfirm();
    return Promise.resolve(ok);
  }
  return new Promise((resolve) => {
    dialog.returnValue = '';
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'ok'), { once: true });
    dialog.showModal();
  });
}

/** Demande si le fichier a bien été enregistré (le navigateur ne peut pas le vérifier seul). */
export const askSavedConfirmation = () => confirmAction(
  "Le fichier de sauvegarde a-t-il bien été enregistré (dans Fichiers ou iCloud Drive) ?",
  'Oui, enregistré',
  { primary: true, cancelLabel: 'Non' },
);

/** Affiche un simple message avec un bouton OK. */
export const alertMessage = (message) => confirmAction(message, 'OK', { alert: true });

// ---------- Notification ----------
let toastTimer;
/**
 * Affiche une notification en bas de l'écran.
 * Avec `action` ({ label, onClick }), un bouton (ex. « Annuler ») est ajouté
 * et la notification reste affichée plus longtemps.
 */
export function toast(message, { action = null, duration = action ? 6000 : 2200 } = {}) {
  const el = document.getElementById('toast');
  el.textContent = message;
  if (action) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'toast-action';
    btn.textContent = action.label;
    btn.addEventListener('click', () => {
      el.hidden = true;
      clearTimeout(toastTimer);
      action.onClick();
    }, { once: true });
    el.append(btn);
  }
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, duration);
}

/** Lit les champs d'un formulaire sous forme d'objet { name: valeur }. */
export const formValues = (form) => Object.fromEntries(new FormData(form).entries());

/** Marque les champs en erreur. `errors` = { name: message }. Retourne true si aucune erreur. */
export function showErrors(form, errors) {
  form.querySelectorAll('.field').forEach((f) => {
    f.classList.remove('invalid');
    f.querySelector('.error')?.remove();
  });
  Object.entries(errors).forEach(([name, msg]) => {
    const input = form.elements[name];
    const field = input?.closest('.field');
    if (!field) return;
    field.classList.add('invalid');
    // Texte simple échappé, ou gabarit html`` (déjà sûr) pour un message avec lien.
    field.insertAdjacentHTML('beforeend', `<span class="error">${typeof msg === 'string' ? esc(msg) : msg}</span>`);
  });
  const first = Object.keys(errors)[0];
  if (first) form.elements[first]?.focus();
  return !first;
}
