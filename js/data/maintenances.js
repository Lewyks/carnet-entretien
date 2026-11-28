// Opérations sur les entretiens.
import { STORES, tx, get, getAll, put, remove } from './db.js';

/**
 * @typedef {Object} Maintenance
 * @property {number} [id]
 * @property {number} vehicleId
 * @property {string} date         Format AAAA-MM-JJ
 * @property {string} description  Entretien effectué (texte libre)
 * @property {number|null} mileage  Kilométrage au moment de l'entretien (facultatif)
 * @property {number} amountCents  Montant en centimes d'euro (évite les erreurs d'arrondi)
 * @property {boolean} [paid]      Payé (absent = non payé)
 * @property {number} createdAt
 * @property {number} updatedAt
 */

/** Entretiens d'un véhicule, du plus récent au plus ancien. */
export async function listMaintenances(vehicleId) {
  const list = await tx(STORES.maintenances, 'readonly', (s, p) =>
    p(s[STORES.maintenances].index('vehicleId').getAll(vehicleId)));
  return list.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

/** Tous les entretiens, tous véhicules confondus, du plus récent au plus ancien. */
export async function listAllMaintenances() {
  const list = await getAll(STORES.maintenances);
  return list.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

export function getMaintenance(id) {
  return get(STORES.maintenances, id);
}

/** Crée ou met à jour un entretien. Retourne son id. */
export async function saveMaintenance({ id, vehicleId, date, description, mileage = null, amountCents }) {
  const now = Date.now();
  const existing = id ? await getMaintenance(id) : null;
  const item = {
    ...(existing || { createdAt: now }),
    vehicleId,
    date,
    description: description.trim(),
    mileage,
    amountCents,
    updatedAt: now,
  };
  if (id) item.id = id;
  return put(STORES.maintenances, item);
}

/** Plus grand kilométrage déjà relevé pour ce véhicule (ou null). */
export async function lastMileage(vehicleId, excludeId = null) {
  const list = await listMaintenances(vehicleId);
  const values = list.filter((m) => m.id !== excludeId && m.mileage != null).map((m) => m.mileage);
  return values.length ? Math.max(...values) : null;
}

/** Marque un entretien comme payé ou non payé. */
export async function setPaid(id, paid) {
  const item = await getMaintenance(id);
  if (!item) return;
  item.paid = Boolean(paid);
  item.updatedAt = Date.now();
  await put(STORES.maintenances, item);
}

export function deleteMaintenance(id) {
  return remove(STORES.maintenances, id);
}
