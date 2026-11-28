// Impayés : tous les entretiens non payés.
// Deux onglets :
//   - « Tous »            : liste complète, regroupée par propriétaire (version d'origine)
//   - « Par propriétaire » : un propriétaire par ligne ; on le touche pour dérouler ses impayés
import { listAllMaintenances, setPaid } from '../data/maintenances.js';
import { listVehicles, groupByOwner } from '../data/vehicles.js';
import { html, setHeader, formatAmount, formatDate, paidToggle, toast } from '../ui.js';

const MODE_KEY = 'unpaidMode';
const MODES = [
  { id: 'all', label: 'Tous' },
  { id: 'owners', label: 'Par propriétaire' },
];

const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;
const sum = (list) => list.reduce((s, m) => s + (m.amountCents || 0), 0);
const byDateDesc = (a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt;

/** Regroupe les impayés par propriétaire, les plus gros montants dus en premier. */
function groupUnpaidByOwner(items, vehicles) {
  return groupByOwner(vehicles.filter((v) => items.some((m) => m.vehicleId === v.id)))
    .map((g) => {
      const ids = new Set(g.vehicles.map((v) => v.id));
      const list = items.filter((m) => ids.has(m.vehicleId));
      return { owner: g.owner, items: list, total: sum(list) };
    })
    .sort((a, b) => b.total - a.total);
}

const unpaidItem = (m, v) => html`
  <li class="card unpaid-item">
    <a class="maintenance-link" href="#/vehicule/${m.vehicleId}">
      <div class="card-row">
        <span class="card-title">${formatDate(m.date)}</span>
        <span class="amount">${formatAmount(m.amountCents)}</span>
      </div>
      <div class="card-sub">${v.model} · ${v.plate}</div>
      <div class="desc">${m.description}</div>
    </a>
    <div class="maintenance-actions">${paidToggle(m)}</div>
  </li>`;

export async function unpaid(container) {
  setHeader({ title: 'Impayés', back: '#/bilan', garage: false });
  const [all, vehicles] = await Promise.all([listAllMaintenances(), listVehicles()]);
  const byVehicle = new Map(vehicles.map((v) => [v.id, v]));
  let items = all.filter((m) => !m.paid);
  let mode = sessionStorage.getItem(MODE_KEY) || 'all';
  const openOwners = new Set(); // propriétaires déroulés (conservés après un changement)

  const render = () => {
    if (!items.length) {
      container.innerHTML = '<p class="empty">Aucun impayé. Tout est réglé !</p>';
      return;
    }
    const owners = groupUnpaidByOwner(items, vehicles);

    const allView = () => html`${owners.map((o) => html`
      <section class="owner-group">
        <h2 class="section-title">
          <span>${o.owner}</span>
          <span class="owner-due">${formatAmount(o.total)}</span>
        </h2>
        <ul class="list">${o.items.map((m) => unpaidItem(m, byVehicle.get(m.vehicleId)))}</ul>
      </section>`)}`;

    const ownersView = () => html`<ul class="list">${owners.map((o) => html`
      <li><details class="card period owner-unpaid" data-owner="${o.owner}" ${openOwners.has(o.owner) ? html`open` : ''}>
        <summary>
          <div class="card-row">
            <span class="card-title">${o.owner}</span>
            <span class="amount owner-due-amount">${formatAmount(o.total)}</span>
          </div>
          <div class="card-sub">${plural(o.items.length, 'impayé')}</div>
        </summary>
        <ul class="list owner-unpaid-items">
          ${o.items.map((m) => unpaidItem(m, byVehicle.get(m.vehicleId)))}
        </ul>
      </details></li>`)}</ul>`;

    container.innerHTML = html`
      <section class="card summary-total">
        <div class="label">Total non payé</div>
        <div class="value" style="color: var(--danger)">${formatAmount(sum(items))}</div>
        <div class="card-sub">${plural(items.length, 'entretien')} · ${plural(owners.length, 'propriétaire')}</div>
      </section>

      <nav class="tabs" aria-label="Affichage" style="margin-top:16px">
        ${MODES.map((md) => html`
          <button type="button" class="tab ${md.id === mode ? 'active' : ''}" data-mode="${md.id}"
            aria-pressed="${md.id === mode}">${md.label}</button>`)}
      </nav>

      ${mode === 'owners' ? ownersView() : allView()}
    `;

    container.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        mode = btn.dataset.mode;
        sessionStorage.setItem(MODE_KEY, mode);
        render();
      });
    });

    container.querySelectorAll('details[data-owner]').forEach((d) => {
      d.addEventListener('toggle', () => {
        if (d.open) openOwners.add(d.dataset.owner);
        else openOwners.delete(d.dataset.owner);
      });
    });

    // Toucher OUI : l'entretien est marqué payé et retiré de la liste (avec « Annuler »).
    container.querySelectorAll('[data-paid-for]').forEach((group) => {
      group.addEventListener('click', async (e) => {
        if (e.target.closest('[data-paid]')?.dataset.paid !== '1') return;
        const id = Number(group.dataset.paidFor);
        const item = items.find((m) => m.id === id);
        await setPaid(id, true);
        item.paid = true;
        items = items.filter((m) => m.id !== id);
        render();
        toast('Marqué comme payé', {
          action: {
            label: 'Annuler',
            onClick: async () => {
              await setPaid(id, false);
              item.paid = false;
              items = [...items, item].sort(byDateDesc);
              if (location.hash === '#/impayes') render();
              toast('Remis en impayé');
            },
          },
        });
      });
    });
  };

  render();
}
