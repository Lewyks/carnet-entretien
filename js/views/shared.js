// Éléments d'interface communs aux pages d'accueil (onglets, recherche, carte véhicule).
import { html } from '../ui.js';

const SEARCH_KEY = 'vehicleSearch';
export const getSearch = () => sessionStorage.getItem(SEARCH_KEY) || '';
export const setSearch = (q) => sessionStorage.setItem(SEARCH_KEY, q);

// Pour ajouter un onglet : ajouter une entrée ici et déclarer la route dans app.js.
const TABS = [
  { id: 'vehicles', label: 'Véhicules', href: '#/' },
  { id: 'owners', label: 'Propriétaires', href: '#/proprietaires' },
];

const HOME_KEY = 'homeTab';
/** Adresse du dernier onglet d'accueil consulté (pour le bouton « Retour »). */
export const homeUrl = () => sessionStorage.getItem(HOME_KEY) || '#/';

export function tabs(active) {
  sessionStorage.setItem(HOME_KEY, TABS.find((t) => t.id === active).href);
  return html`
  <nav class="tabs" aria-label="Affichage">
    ${TABS.map((t) => html`
      <a class="tab ${t.id === active ? 'active' : ''}" href="${t.href}"
        ${t.id === active ? html`aria-current="page"` : ''}>${t.label}</a>`)}
  </nav>`;
}

export const searchBox = (query) => html`
  <input class="search" type="search" id="search" value="${query}"
    placeholder="Rechercher (nom, modèle, plaque)" autocomplete="off" autocorrect="off"
    aria-label="Rechercher un véhicule">`;

/** Carte d'un véhicule : modèle en titre, propriétaire en dessous
 *  (`showOwner` = false quand le nom est déjà affiché au-dessus, onglet Propriétaires). */
export const vehicleCard = (v, { showOwner = true } = {}) => html`
  <li><a class="card" href="#/vehicule/${v.id}">
    <div class="card-row">
      <span class="card-title">${v.model}</span>
      <span class="plate">${v.plate}</span>
    </div>
    ${showOwner ? html`<div class="card-sub">${v.owner}</div>` : ''}
  </a></li>`;

export const addVehicleButton = () => html`<a class="btn btn-primary fab" href="#/vehicule/nouveau">+ Véhicule</a>`;

export const EMPTY_GARAGE = html`<li class="empty">Aucun véhicule pour le moment.<br>Touchez « + Véhicule » pour commencer.</li>`;
