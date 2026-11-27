// Page d'accueil : liste des véhicules + recherche.
import { listVehicles, filterVehicles } from '../data/vehicles.js';
import { html, setHeader } from '../ui.js';

const SEARCH_KEY = 'vehicleSearch';

export async function vehicleList(container) {
  setHeader({ title: 'Véhicules' });
  const vehicles = await listVehicles();
  const query = sessionStorage.getItem(SEARCH_KEY) || '';

  container.innerHTML = html`
    ${vehicles.length ? html`
      <input class="search" type="search" id="search" value="${query}"
        placeholder="Rechercher (nom, modèle, plaque)" autocomplete="off" autocorrect="off"
        aria-label="Rechercher un véhicule">` : ''}
    <ul class="list" id="vehicle-list"></ul>
    <a class="btn btn-primary fab" href="#/vehicule/nouveau">+ Véhicule</a>
  `;

  const listEl = container.querySelector('#vehicle-list');
  const renderList = (q) => {
    if (!vehicles.length) {
      listEl.innerHTML = '<li class="empty">Aucun véhicule pour le moment.<br>Touchez « + Véhicule » pour commencer.</li>';
      return;
    }
    const found = filterVehicles(vehicles, q);
    listEl.innerHTML = found.length
      ? found.map((v) => html`
          <li><a class="card" href="#/vehicule/${v.id}">
            <div class="card-row">
              <span class="card-title">${v.owner}</span>
              <span class="plate">${v.plate}</span>
            </div>
            <div class="card-sub">${v.model}</div>
          </a></li>`).join('')
      : '<li class="empty">Aucun résultat.</li>';
  };

  renderList(query);
  container.querySelector('#search')?.addEventListener('input', (e) => {
    sessionStorage.setItem(SEARCH_KEY, e.target.value);
    renderList(e.target.value);
  });
}
