// Fiche d'un véhicule : infos + historique des entretiens.
import { getVehicle } from '../data/vehicles.js';
import { listMaintenances } from '../data/maintenances.js';
import { html, setHeader, formatAmount, formatDate, formatMileage } from '../ui.js';
import { navigate } from '../router.js';
import { homeUrl } from './shared.js';

export async function vehicleDetail(container, { id }) {
  const vehicleId = Number(id);
  const vehicle = await getVehicle(vehicleId);
  if (!vehicle) return navigate('/', { replace: true });

  setHeader({ title: vehicle.owner, back: homeUrl() });
  const items = await listMaintenances(vehicleId);
  const total = items.reduce((sum, m) => sum + (m.amountCents || 0), 0);

  container.innerHTML = html`
    <section class="card vehicle-header">
      <div class="card-title">${vehicle.model}</div>
      <div class="meta">
        <div><span class="plate">${vehicle.plate}</span></div>
        <div class="card-sub">Propriétaire : ${vehicle.owner}</div>
      </div>
      <div class="actions">
        <a class="btn btn-secondary" href="#/vehicule/${vehicleId}/modifier">Modifier le véhicule</a>
      </div>
    </section>

    <h2 class="section-title">
      <span>Entretiens (${items.length})</span>
      ${items.length ? `Total ${formatAmount(total)}` : ''}
    </h2>

    <ul class="list">
      ${items.length ? items.map((m) => html`
        <li><a class="card" href="#/vehicule/${vehicleId}/entretien/${m.id}/modifier">
          <div class="card-row">
            <span class="card-title">${formatDate(m.date)}</span>
            <span class="amount">${formatAmount(m.amountCents)}</span>
          </div>
          ${m.mileage != null ? html`<div class="card-sub">${formatMileage(m.mileage)}</div>` : ''}
          <div class="desc">${m.description}</div>
        </a></li>`) : html`<li class="empty">Aucun entretien enregistré.</li>`}
    </ul>

    <a class="btn btn-primary fab" href="#/vehicule/${vehicleId}/entretien/nouveau">+ Entretien</a>
  `;
}
