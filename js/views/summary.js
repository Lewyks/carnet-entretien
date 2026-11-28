// Bilan des dépenses : total des entretiens regroupés par mois ou par année.
import { listAllMaintenances } from '../data/maintenances.js';
import { listVehicles } from '../data/vehicles.js';
import { html, setHeader, formatAmount, formatDate, paidBadge } from '../ui.js';
import { homeUrl } from './shared.js';

const MODE_KEY = 'summaryMode';
const MODES = [
  { id: 'month', label: 'Par mois' },
  { id: 'year', label: 'Par année' },
];

const monthFmt = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });
const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Clé et libellé de la période d'un entretien. */
function periodOf(date, mode) {
  const [y, m] = date.split('-').map(Number);
  if (mode === 'year') return { key: String(y), label: String(y) };
  return { key: date.slice(0, 7), label: capitalize(monthFmt.format(new Date(y, m - 1, 1))) };
}

/** Regroupe les entretiens par période, de la plus récente à la plus ancienne. */
export function groupByPeriod(items, mode) {
  const groups = new Map();
  for (const m of items) {
    const { key, label } = periodOf(m.date, mode);
    if (!groups.has(key)) groups.set(key, { key, label, total: 0, items: [] });
    const g = groups.get(key);
    g.total += m.amountCents || 0;
    g.items.push(m);
  }
  return [...groups.values()].sort((a, b) => b.key.localeCompare(a.key));
}

const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

export async function summary(container) {
  setHeader({ title: 'Bilan des dépenses', back: homeUrl(), garage: false });
  const [items, vehicles] = await Promise.all([listAllMaintenances(), listVehicles()]);
  const vehicleById = new Map(vehicles.map((v) => [v.id, v]));
  const total = items.reduce((sum, m) => sum + (m.amountCents || 0), 0);
  const unpaid = items.filter((m) => !m.paid).reduce((sum, m) => sum + (m.amountCents || 0), 0);

  if (!items.length) {
    container.innerHTML = '<p class="empty">Aucun entretien enregistré pour le moment.</p>';
    return;
  }

  const render = (mode) => {
    sessionStorage.setItem(MODE_KEY, mode);
    const groups = groupByPeriod(items, mode);
    container.innerHTML = html`
      <section class="card summary-total">
        <div class="label">Total des entretiens</div>
        <div class="value">${formatAmount(total)}</div>
        <div class="card-sub">${plural(items.length, 'entretien')}</div>
        ${unpaid ? html`<div class="unpaid-total">
          <span>dont ${formatAmount(unpaid)} non payés</span>
          <a class="btn btn-danger btn-tiny" href="#/impayes">Voir</a>
        </div>` : ''}
      </section>

      <nav class="tabs" aria-label="Regroupement" style="margin-top:16px">
        ${MODES.map((md) => html`
          <button type="button" class="tab ${md.id === mode ? 'active' : ''}" data-mode="${md.id}"
            aria-pressed="${md.id === mode}">${md.label}</button>`)}
      </nav>

      <ul class="list">
        ${groups.map((g) => html`
          <li><details class="card period">
            <summary>
              <div class="card-row">
                <span class="card-title">${g.label}</span>
                <span class="amount">${formatAmount(g.total)}</span>
              </div>
              <div class="card-sub">${plural(g.items.length, 'entretien')}</div>
            </summary>
            <ul class="period-items">
              ${g.items.map((m) => {
                const v = vehicleById.get(m.vehicleId);
                return html`<li><a href="#/vehicule/${m.vehicleId}">
                  <span>
                    <div>${v ? v.owner : 'Véhicule supprimé'}</div>
                    <div class="sub">${formatDate(m.date)}${v ? ` · ${v.model}` : ''}</div>
                  </span>
                  <span class="item-right">
                    ${paidBadge(m.paid)}
                    <span class="amount">${formatAmount(m.amountCents)}</span>
                  </span>
                </a></li>`;
              })}
            </ul>
          </details></li>`)}
      </ul>
    `;
    container.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => render(btn.dataset.mode));
    });
  };

  render(sessionStorage.getItem(MODE_KEY) || 'month');
}
