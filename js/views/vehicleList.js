// Onglet « Véhicules » : liste de tous les véhicules + recherche.
import { listVehicles, filterVehicles } from '../data/vehicles.js';
import { html, setHeader } from '../ui.js';
import {
  tabs, searchBox, vehicleCard, addVehicleButton, getSearch, setSearch, EMPTY_GARAGE,
} from './shared.js';

export async function vehicleList(container) {
  setHeader({ title: 'Véhicules' });
  // Onglet consacré aux véhicules : tri par modèle, puis par plaque.
  const vehicles = (await listVehicles()).sort((a, b) =>
    a.model.localeCompare(b.model, 'fr', { sensitivity: 'base' }) || a.plate.localeCompare(b.plate));
  const query = getSearch();

  container.innerHTML = html`
    ${tabs('vehicles')}
    ${vehicles.length ? searchBox(query) : ''}
    <ul class="list" id="vehicle-list"></ul>
    ${addVehicleButton()}
  `;

  const listEl = container.querySelector('#vehicle-list');
  const renderList = (q) => {
    if (!vehicles.length) {
      listEl.innerHTML = EMPTY_GARAGE;
      return;
    }
    const found = filterVehicles(vehicles, q);
    listEl.innerHTML = found.length
      ? html`${found.map((v) => vehicleCard(v))}`
      : '<li class="empty">Aucun résultat.</li>';
  };

  renderList(query);
  container.querySelector('#search')?.addEventListener('input', (e) => {
    setSearch(e.target.value);
    renderList(e.target.value);
  });
}
