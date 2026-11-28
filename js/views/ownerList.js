// Onglet « Propriétaires » : véhicules regroupés par propriétaire, par ordre alphabétique.
import { listVehicles, filterVehicles, groupByOwner } from '../data/vehicles.js';
import { html, setHeader } from '../ui.js';
import {
  tabs, searchBox, vehicleCard, addVehicleButton, getSearch, setSearch, EMPTY_GARAGE,
} from './shared.js';

export async function ownerList(container) {
  setHeader({ title: 'Propriétaires' });
  const vehicles = await listVehicles();
  const query = getSearch();

  container.innerHTML = html`
    ${tabs('owners')}
    ${vehicles.length ? searchBox(query) : ''}
    <div id="owner-groups"></div>
    ${addVehicleButton()}
  `;

  const groupsEl = container.querySelector('#owner-groups');
  const render = (q) => {
    if (!vehicles.length) {
      groupsEl.innerHTML = html`<ul class="list">${EMPTY_GARAGE}</ul>`;
      return;
    }
    const groups = groupByOwner(filterVehicles(vehicles, q));
    groupsEl.innerHTML = groups.length
      ? html`${groups.map((g) => html`
          <section class="owner-group">
            <h2 class="section-title">
              <span>${g.owner}</span>
              <span>${g.vehicles.length} véhicule${g.vehicles.length > 1 ? 's' : ''}</span>
            </h2>
            <ul class="list">${g.vehicles.map((v) => vehicleCard(v, { showOwner: false }))}</ul>
          </section>`)}`
      : '<p class="empty">Aucun résultat.</p>';
  };

  render(query);
  container.querySelector('#search')?.addEventListener('input', (e) => {
    setSearch(e.target.value);
    render(e.target.value);
  });
}
