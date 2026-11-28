// Impayés : tous les entretiens non payés, regroupés par propriétaire.
import { listAllMaintenances, setPaid } from '../data/maintenances.js';
import { listVehicles, groupByOwner } from '../data/vehicles.js';
import { html, setHeader, formatAmount, formatDate, paidToggle, toast } from '../ui.js';

const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;
const sum = (list) => list.reduce((s, m) => s + (m.amountCents || 0), 0);

export async function unpaid(container) {
  setHeader({ title: 'Impayés', back: '#/bilan', garage: false });
  const [all, vehicles] = await Promise.all([listAllMaintenances(), listVehicles()]);
  let items = all.filter((m) => !m.paid);

  const render = () => {
    if (!items.length) {
      container.innerHTML = '<p class="empty">Aucun impayé. Tout est réglé !</p>';
      return;
    }
    // Regroupement par propriétaire (mêmes règles que l'onglet « Propriétaires »).
    const byVehicle = new Map(vehicles.map((v) => [v.id, v]));
    const owners = groupByOwner(vehicles.filter((v) => items.some((m) => m.vehicleId === v.id)))
      .map((g) => {
        const ids = new Set(g.vehicles.map((v) => v.id));
        const list = items.filter((m) => ids.has(m.vehicleId)); // déjà du plus récent au plus ancien
        return { owner: g.owner, items: list, total: sum(list) };
      })
      .sort((a, b) => b.total - a.total); // les plus gros montants dus en premier

    container.innerHTML = html`
      <section class="card summary-total">
        <div class="label">Total non payé</div>
        <div class="value" style="color: var(--danger)">${formatAmount(sum(items))}</div>
        <div class="card-sub">${plural(items.length, 'entretien')} · ${plural(owners.length, 'propriétaire')}</div>
      </section>

      ${owners.map((o) => html`
        <section class="owner-group">
          <h2 class="section-title">
            <span>${o.owner}</span>
            <span class="owner-due">${formatAmount(o.total)}</span>
          </h2>
          <ul class="list">
            ${o.items.map((m) => {
              const v = byVehicle.get(m.vehicleId);
              return html`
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
            })}
          </ul>
        </section>`)}
    `;

    // Toucher OUI : l'entretien est marqué payé et retiré de la liste.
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
              // Remet l'entretien à sa place (du plus récent au plus ancien).
              items = [...items, item].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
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
