// Opérations sur les véhicules.
import { STORES, tx, getAll, get, put } from './db.js';
import { formatPlate, compactPlate } from './plates.js';

/**
 * @typedef {Object} Vehicle
 * @property {number} [id]
 * @property {string} owner   Nom du propriétaire
 * @property {string} model   Modèle du véhicule
 * @property {string} plate   Plaque d'immatriculation
 * @property {string} [details] Détails libres sur le véhicule
 * @property {number} createdAt
 * @property {number} updatedAt
 */

/** Met la plaque au format officiel ; à défaut (ancienne saisie), simple mise en majuscules. */
export function normalizePlate(plate) {
  return formatPlate(plate) ?? plate.toUpperCase().replace(/\s+/g, ' ').trim();
}

export async function listVehicles() {
  const all = await getAll(STORES.vehicles);
  return all.sort((a, b) =>
    a.owner.localeCompare(b.owner, 'fr', { sensitivity: 'base' }) ||
    a.model.localeCompare(b.model, 'fr', { sensitivity: 'base' }));
}

/** Véhicule (autre que `excludeId`) ayant déjà cette plaque, ou null. Espaces et tirets ignorés. */
export async function findVehicleByPlate(plate, excludeId = null) {
  const key = compactPlate(plate);
  const all = await getAll(STORES.vehicles);
  return all.find((v) => v.id !== excludeId && compactPlate(v.plate) === key) || null;
}

/**
 * Nom d'un propriétaire déjà enregistré correspondant à `owner`
 * (sans tenir compte des majuscules, accents et espaces), ou null s'il est nouveau.
 */
export async function findExistingOwner(owner, excludeId = null) {
  const key = ownerKey(owner);
  const all = await getAll(STORES.vehicles);
  return all.find((v) => v.id !== excludeId && ownerKey(v.owner) === key)?.owner ?? null;
}

export function getVehicle(id) {
  return get(STORES.vehicles, id);
}

/** Crée ou met à jour un véhicule. Retourne son id. */
export async function saveVehicle({ id, owner, model, plate }) {
  const now = Date.now();
  const existing = id ? await getVehicle(id) : null;
  // Propriétaire déjà connu : on reprend exactement son nom pour ne pas créer de doublon.
  const ownerName = (await findExistingOwner(owner, id)) ?? owner.trim().replace(/\s+/g, ' ');
  const vehicle = {
    ...(existing || { createdAt: now }),
    owner: ownerName,
    model: model.trim(),
    plate: normalizePlate(plate),
    updatedAt: now,
  };
  if (id) vehicle.id = id;
  return put(STORES.vehicles, vehicle);
}

/** Enregistre le texte libre « Détails » d'un véhicule. */
export async function setVehicleDetails(id, details) {
  const vehicle = await getVehicle(id);
  if (!vehicle) return;
  vehicle.details = details;
  vehicle.updatedAt = Date.now();
  await put(STORES.vehicles, vehicle);
}

/** Supprime un véhicule ET tous ses entretiens, en une seule transaction. */
export function deleteVehicle(id) {
  return tx([STORES.vehicles, STORES.maintenances], 'readwrite', async (s, p) => {
    const keys = await p(s[STORES.maintenances].index('vehicleId').getAllKeys(id));
    keys.forEach((k) => s[STORES.maintenances].delete(k));
    s[STORES.vehicles].delete(id);
  });
}

// Recherche insensible à la casse, aux accents et aux espaces/tirets de la plaque.
function fold(str) {
  return (str || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
const compact = (str) => fold(str).replace(/[\s-]/g, '');

export function filterVehicles(vehicles, query) {
  const q = fold(query).trim();
  if (!q) return vehicles;
  const qc = compact(query);
  return vehicles.filter((v) =>
    fold(v.owner).includes(q) ||
    fold(v.model).includes(q) ||
    (qc && compact(v.plate).includes(qc)));
}

/** Clé de regroupement d'un propriétaire : "alexandre " et "Alexandre" sont la même personne. */
const ownerKey = (owner) => fold(owner).replace(/\s+/g, ' ').trim();

/**
 * Regroupe les véhicules par propriétaire, par ordre alphabétique.
 * @returns {{ owner: string, vehicles: Vehicle[] }[]}
 */
export function groupByOwner(vehicles) {
  const groups = new Map();
  for (const v of vehicles) {
    const key = ownerKey(v.owner);
    if (!groups.has(key)) groups.set(key, { owner: v.owner, vehicles: [] });
    groups.get(key).vehicles.push(v);
  }
  return [...groups.values()]
    .sort((a, b) => a.owner.localeCompare(b.owner, 'fr', { sensitivity: 'base' }))
    .map((g) => ({
      ...g,
      vehicles: g.vehicles.sort((a, b) => a.model.localeCompare(b.model, 'fr', { sensitivity: 'base' })),
    }));
}

/** Noms des propriétaires déjà enregistrés (pour la suggestion à la saisie). */
export async function listOwnerNames() {
  return groupByOwner(await listVehicles()).map((g) => g.owner);
}
