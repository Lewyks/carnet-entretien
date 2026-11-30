// Formulaire d'ajout / modification d'un véhicule.
import {
  getVehicle, saveVehicle, deleteVehicle, listOwnerNames, findVehicleByPlate, findExistingOwner,
} from '../data/vehicles.js';
import { formatPlate } from '../data/plates.js';
import { html, setHeader, formValues, showErrors, confirmAction, toast } from '../ui.js';
import { navigate } from '../router.js';
import { homeUrl } from './shared.js';

export async function vehicleForm(container, { id }) {
  const vehicleId = id ? Number(id) : null;
  const vehicle = vehicleId ? await getVehicle(vehicleId) : { owner: '', model: '', plate: '' };
  if (!vehicle) return navigate('/', { replace: true });

  const ownerNames = await listOwnerNames();
  const backUrl = vehicleId ? `#/vehicule/${vehicleId}` : homeUrl();
  setHeader({ title: vehicleId ? 'Modifier le véhicule' : 'Nouveau véhicule', back: backUrl });

  container.innerHTML = html`
    <form class="form" novalidate>
      <div class="field">
        <label for="owner">Nom du propriétaire</label>
        <input id="owner" name="owner" value="${vehicle.owner}" autocomplete="off" autocapitalize="words"
          list="owner-names">
        <datalist id="owner-names">${ownerNames.map((n) => html`<option value="${n}"></option>`)}</datalist>
      </div>
      <div class="field">
        <label for="model">Modèle du véhicule</label>
        <input id="model" name="model" value="${vehicle.model}" autocomplete="off" placeholder="ex. Peugeot 208">
      </div>
      <div class="field">
        <label for="plate">Plaque d'immatriculation</label>
        <input id="plate" name="plate" value="${vehicle.plate}" autocomplete="off"
          autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="14"
          placeholder="ex. AB123CD ou 123ABC75">
        <span class="hint">Formats : AB-123-CD ou 123 ABC 75. Espaces et tirets ajoutés automatiquement.</span>
      </div>
      <button type="submit" class="btn btn-primary btn-block">Enregistrer</button>
      <a class="btn btn-secondary btn-block" href="${backUrl}">Annuler</a>
      ${vehicleId ? html`<button type="button" class="btn btn-link" id="delete">Supprimer ce véhicule</button>` : ''}
    </form>
  `;

  const form = container.querySelector('form');
  if (!vehicleId) form.elements.owner.focus();

  // Plaque : majuscules pendant la saisie, mise en forme automatique en quittant le champ.
  const plateInput = form.elements.plate;
  plateInput.addEventListener('input', () => {
    const { selectionStart, selectionEnd } = plateInput;
    plateInput.value = plateInput.value.toUpperCase();
    plateInput.setSelectionRange(selectionStart, selectionEnd);
  });
  plateInput.addEventListener('blur', () => {
    const formatted = formatPlate(plateInput.value);
    if (formatted) plateInput.value = formatted;
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const values = formValues(form);
    const errors = {};
    if (!values.owner.trim()) errors.owner = 'Indiquez le nom du propriétaire.';
    if (!values.model.trim()) errors.model = 'Indiquez le modèle.';
    const plate = formatPlate(values.plate);
    if (!values.plate.trim()) errors.plate = 'Indiquez la plaque.';
    else if (!plate) errors.plate = 'Plaque non reconnue. Exemples : AB-123-CD ou 123 ABC 75.';
    else {
      // Plaque déjà enregistrée sur un autre véhicule : création bloquée.
      const twin = await findVehicleByPlate(plate, vehicleId);
      if (twin) {
        errors.plate = html`
          <span class="duplicate">
            <span>Cette plaque est déjà enregistrée :<br>
              <strong>${twin.owner}</strong> · ${twin.model} · <span class="plate">${twin.plate}</span></span>
            <a class="btn btn-danger btn-tiny" href="#/vehicule/${twin.id}">Voir</a>
          </span>`;
      }
    }
    if (!showErrors(form, errors)) return;
    values.plate = plate;
    form.elements.plate.value = plate;

    const existingOwner = await findExistingOwner(values.owner, vehicleId);
    const savedId = await saveVehicle({ id: vehicleId, ...values });
    if (!vehicleId && existingOwner) toast(`Véhicule ajouté au propriétaire ${existingOwner}`);
    else toast(vehicleId ? 'Véhicule modifié' : 'Véhicule ajouté');
    navigate(`/vehicule/${savedId}`, { replace: true });
  });

  container.querySelector('#delete')?.addEventListener('click', async () => {
    const ok = await confirmAction(
      `Supprimer le véhicule ${vehicle.plate} (${vehicle.owner}) et tout son historique d'entretiens ? Cette action est définitive.`);
    if (!ok) return;
    await deleteVehicle(vehicleId);
    toast('Véhicule supprimé');
    navigate(homeUrl().slice(1), { replace: true });
  });
}
