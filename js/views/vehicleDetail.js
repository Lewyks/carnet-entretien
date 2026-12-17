// Fiche d'un véhicule : infos + historique des entretiens.
import { getVehicle, setVehicleDetails } from '../data/vehicles.js';
import { listMaintenances, setPaid } from '../data/maintenances.js';
import { html, setHeader, formatAmount, formatDate, formatMileage, paidToggle } from '../ui.js';
import { navigate } from '../router.js';
import { homeUrl } from './shared.js';
import { buildInvoice, shareInvoice } from '../pdf/invoice.js';
import { addDictation } from '../dictation.js';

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

    <h2 class="section-title"><span>Détails :</span><span class="details-status" id="details-status"></span></h2>
    <section class="card details-card">
      <textarea id="details" class="details-input" rows="1" placeholder="Ajouter des informations sur ce véhicule…"
        aria-label="Détails du véhicule">${vehicle.details || ''}</textarea>
    </section>

    <h2 class="section-title">
      <span>Entretiens (${items.length})</span>
      ${items.length ? `Total ${formatAmount(total)}` : ''}
    </h2>

    <ul class="list">
      ${items.length ? items.map((m) => html`
        <li class="card maintenance">
          <a class="maintenance-link" href="#/vehicule/${vehicleId}/entretien/${m.id}/modifier">
            <div class="card-row">
              <span class="card-title">${formatDate(m.date)}</span>
              <span class="amount">${formatAmount(m.amountCents)}</span>
            </div>
            ${m.mileage != null ? html`<div class="card-sub">${formatMileage(m.mileage)}</div>` : ''}
            <div class="desc">${m.description}</div>
          </a>
          <div class="maintenance-actions">
            ${paidToggle(m)}
            <button type="button" class="btn btn-small" data-invoice="${m.id}">Facture PDF</button>
          </div>
        </li>`) : html`<li class="empty">Aucun entretien enregistré.</li>`}
    </ul>

    <a class="btn btn-primary fab" href="#/vehicule/${vehicleId}/entretien/nouveau">+ Entretien</a>
  `;

  // Détails : la case grandit avec le texte, enregistrement automatique.
  const detailsEl = container.querySelector('#details');
  const statusEl = container.querySelector('#details-status');
  const autoGrow = () => {
    detailsEl.style.height = 'auto';
    detailsEl.style.height = `${detailsEl.scrollHeight}px`;
  };
  let saveTimer = null;
  let lastSaved = vehicle.details || '';
  const saveDetails = async () => {
    clearTimeout(saveTimer);
    const text = detailsEl.value;
    if (text === lastSaved) return;
    lastSaved = text;
    await setVehicleDetails(vehicleId, text);
    statusEl.textContent = 'Enregistré ✓';
    setTimeout(() => { statusEl.textContent = ''; }, 1500);
  };
  autoGrow();
  requestAnimationFrame(autoGrow); // après la mise en page (polices chargées)
  detailsEl.addEventListener('input', () => {
    autoGrow();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveDetails, 800);
  });
  detailsEl.addEventListener('blur', saveDetails);
  const stopDictation = addDictation(detailsEl);

  // Payé ? OUI / NON : enregistré immédiatement.
  container.querySelectorAll('[data-paid-for]').forEach((group) => {
    group.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-paid]');
      if (!btn) return;
      const paid = btn.dataset.paid === '1';
      const m = items.find((x) => x.id === Number(group.dataset.paidFor));
      if (Boolean(m.paid) === paid) return;
      m.paid = paid;
      group.querySelector('.paid-yes').classList.toggle('on', paid);
      group.querySelector('.paid-no').classList.toggle('on', !paid);
      group.querySelector('.paid-yes').setAttribute('aria-pressed', paid);
      group.querySelector('.paid-no').setAttribute('aria-pressed', !paid);
      await setPaid(m.id, paid);
    });
  });

  // Facture : générée instantanément (sans attente) pour que le partage iPhone soit autorisé.
  container.querySelectorAll('[data-invoice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = items.find((x) => x.id === Number(btn.dataset.invoice));
      shareInvoice(buildInvoice(vehicle, m));
    });
  });

  // En quittant la page : enregistrer ce qui n'a pas encore été sauvegardé.
  return () => { stopDictation(); saveDetails(); };
}
