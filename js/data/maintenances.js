// Opérations sur les entretiens.
import { STORES, tx, get, put, remove } from './db.js';

/**
 * @typedef {Object} Maintenance
 * @property {number} [id]
 * @property {number} vehicleId
 * @property {string} date         Format AAAA-MM-JJ
 * @property {string} description  Entretien effectué (texte libre)
 * @property {number} amountCents  Montant en centimes d'euro (évite les erreurs d'arrondi)
 * @property {number} createdAt
 * @property {number} updatedAt
 */

/** Entretiens d'un véhicule, du plus récent au plus ancien. */
export async function listMaintenances(vehicleId) {
  const list = await tx(STORES.maintenances, 'readonly', (s, p) =>
    p(s[STORES.maintenances].index('vehicleId').getAll(vehicleId)));
  return list.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

export function getMaintenance(id) {
  return get(STORES.maintenances, id);
}

/** Crée ou met à jour un entretien. Retourne son id. */
export async function saveMaintenance({ id, vehicleId, date, description, amountCents }) {
  const now = Date.now();
  const existing = id ? await getMaintenance(id) : null;
  const item = {
    ...(existing || { createdAt: now }),
    vehicleId,
    date,
    description: description.trim(),
    amountCents,
    updatedAt: now,
  };
  if (id) item.id = id;
  return put(STORES.maintenances, item);
}

export function deleteMaintenance(id) {
  return remove(STORES.maintenances, id);
}
