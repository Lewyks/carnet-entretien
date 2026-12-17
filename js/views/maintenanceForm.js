// Formulaire d'ajout / modification d'un entretien.
import { getVehicle } from '../data/vehicles.js';
import { getMaintenance, saveMaintenance, deleteMaintenance, lastMileage } from '../data/maintenances.js';
import {
  html, setHeader, formValues, showErrors, confirmAction, toast,
  todayISO, parseAmount, amountToInput, formatDate, parseMileage, formatMileage,
} from '../ui.js';
import { navigate } from '../router.js';
import { addDictation } from '../dictation.js';

export async function maintenanceForm(container, { id, mid }) {
  const vehicleId = Number(id);
  const maintenanceId = mid ? Number(mid) : null;
  const vehicle = await getVehicle(vehicleId);
  if (!vehicle) return navigate('/', { replace: true });

  const item = maintenanceId
    ? await getMaintenance(maintenanceId)
    : { date: todayISO(), description: '', mileage: null, amountCents: null };
  if (!item || (maintenanceId && item.vehicleId !== vehicleId)) {
    return navigate(`/vehicule/${vehicleId}`, { replace: true });
  }

  const previousMileage = await lastMileage(vehicleId, maintenanceId);
  const backUrl = `#/vehicule/${vehicleId}`;
  setHeader({ title: maintenanceId ? "Modifier l'entretien" : 'Nouvel entretien', back: backUrl });

  container.innerHTML = html`
    <p class="card-sub">${vehicle.model} · <span class="plate">${vehicle.plate}</span></p>
    <form class="form" novalidate>
      <div class="field">
        <label for="date">Date</label>
        <input id="date" name="date" type="date" value="${item.date}">
      </div>
      <div class="field">
        <label for="mileage">Kilométrage</label>
        <input id="mileage" name="mileage" inputmode="numeric" autocomplete="off" placeholder="ex. 123 456"
          value="${item.mileage == null ? '' : item.mileage}">
        ${previousMileage != null ? html`<span class="hint">Dernier relevé : ${formatMileage(previousMileage)}</span>` : ''}
      </div>
      <div class="field">
        <label for="description">Entretien effectué</label>
        <textarea id="description" name="description" placeholder="ex. Vidange + filtre à huile">${item.description}</textarea>
      </div>
      <div class="field">
        <label for="amount">Montant (€)</label>
        <input id="amount" name="amount" inputmode="decimal" autocomplete="off" placeholder="ex. 89,90"
          value="${item.amountCents == null ? '' : amountToInput(item.amountCents)}">
      </div>
      <button type="submit" class="btn btn-primary btn-block">Enregistrer</button>
      <a class="btn btn-secondary btn-block" href="${backUrl}">Annuler</a>
      ${maintenanceId ? html`<button type="button" class="btn btn-link" id="delete">Supprimer cet entretien</button>` : ''}
    </form>
  `;

  const form = container.querySelector('form');
  const stopDictation = addDictation(form.querySelector('#description'));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const values = formValues(form);
    const amountCents = parseAmount(values.amount);
    const mileage = parseMileage(values.mileage);
    const errors = {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(values.date)) errors.date = 'Indiquez la date.';
    if (Number.isNaN(mileage)) errors.mileage = 'Kilométrage invalide (ex. 123 456).';
    if (!values.description.trim()) errors.description = "Décrivez l'entretien effectué.";
    if (amountCents === null) errors.amount = 'Montant invalide (ex. 89,90).';
    if (!showErrors(form, errors)) return;

    await saveMaintenance({
      id: maintenanceId, vehicleId, date: values.date, description: values.description, mileage, amountCents,
    });
    toast(maintenanceId ? 'Entretien modifié' : 'Entretien ajouté');
    navigate(`/vehicule/${vehicleId}`, { replace: true });
  });

  container.querySelector('#delete')?.addEventListener('click', async () => {
    const ok = await confirmAction(
      `Supprimer l'entretien du ${formatDate(item.date)} ? Cette action est définitive.`);
    if (!ok) return;
    await deleteMaintenance(maintenanceId);
    toast('Entretien supprimé');
    navigate(`/vehicule/${vehicleId}`, { replace: true });
  });

  return stopDictation; // en quittant la page : couper le micro
}
