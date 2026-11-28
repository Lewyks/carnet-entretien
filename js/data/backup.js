// Sauvegarde : export de toutes les données dans un fichier, et restauration.
// Le fichier est au format JSON, lisible et indépendant de l'app.
import { STORES, tx, getAll } from './db.js';

const APP_ID = 'carnet-entretien';
const FORMAT_VERSION = 1; // à incrémenter si la structure du fichier change
const LAST_EXPORT_KEY = 'lastExportAt';

export async function getCounts() {
  const [vehicles, maintenances] = await Promise.all([getAll(STORES.vehicles), getAll(STORES.maintenances)]);
  return { vehicles: vehicles.length, maintenances: maintenances.length };
}

/** Crée le fichier de sauvegarde (toutes les données). */
export async function exportBackup() {
  const [vehicles, maintenances] = await Promise.all([getAll(STORES.vehicles), getAll(STORES.maintenances)]);
  const now = new Date();
  const data = {
    app: APP_ID,
    format: FORMAT_VERSION,
    exportedAt: now.toISOString(),
    vehicles,
    maintenances,
  };
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return new File([JSON.stringify(data, null, 2)], `Sauvegarde-carnet-entretien-${stamp}.json`, {
    type: 'application/json',
  });
}

export const markExported = (date = new Date()) => localStorage.setItem(LAST_EXPORT_KEY, new Date(date).toISOString());
export const lastExportDate = () => localStorage.getItem(LAST_EXPORT_KEY);

const isText = (v) => typeof v === 'string';
const isId = (v) => Number.isInteger(v) && v > 0;

/**
 * Lit et vérifie un fichier de sauvegarde.
 * @returns {Promise<{ vehicles: object[], maintenances: object[], exportedAt: string }>}
 * @throws {Error} avec un message lisible si le fichier n'est pas valide.
 */
export async function readBackup(file) {
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error("Ce fichier n'est pas une sauvegarde valide.");
  }
  if (!data || data.app !== APP_ID || !Array.isArray(data.vehicles) || !Array.isArray(data.maintenances)) {
    throw new Error("Ce fichier n'est pas une sauvegarde du carnet d'entretien.");
  }
  if (data.format > FORMAT_VERSION) {
    throw new Error("Cette sauvegarde vient d'une version plus récente de l'app. Mettez l'app à jour.");
  }
  const vehicleIds = new Set();
  for (const v of data.vehicles) {
    if (!isId(v.id) || !isText(v.owner) || !isText(v.model) || !isText(v.plate)) {
      throw new Error('Sauvegarde abîmée : un véhicule est incomplet.');
    }
    vehicleIds.add(v.id);
  }
  for (const m of data.maintenances) {
    if (!isId(m.id) || !vehicleIds.has(m.vehicleId) || !isText(m.date) || !isText(m.description)
      || !Number.isFinite(m.amountCents)) {
      throw new Error('Sauvegarde abîmée : un entretien est incomplet.');
    }
  }
  return { vehicles: data.vehicles, maintenances: data.maintenances, exportedAt: data.exportedAt };
}

/**
 * Compare une sauvegarde aux données actuelles de l'app.
 * @returns {{ upToDate: boolean, missing: number, changed: number, extra: number }}
 *   missing = éléments présents dans l'app mais absents de la sauvegarde
 *   changed = éléments modifiés depuis la sauvegarde
 *   extra   = éléments de la sauvegarde supprimés depuis dans l'app
 */
export async function compareWithCurrent(backup) {
  const [vehicles, maintenances] = await Promise.all([getAll(STORES.vehicles), getAll(STORES.maintenances)]);
  let missing = 0;
  let changed = 0;
  let extra = 0;
  const check = (current, saved, kind) => {
    const savedById = new Map(saved.map((x) => [x.id, x]));
    for (const item of current) {
      const s = savedById.get(item.id);
      if (!s) missing++;
      else if (JSON.stringify({ ...s, kind }) !== JSON.stringify({ ...item, kind })) changed++;
      savedById.delete(item.id);
    }
    extra += savedById.size;
  };
  check(vehicles, backup.vehicles, 'v');
  check(maintenances, backup.maintenances, 'm');
  return { upToDate: !missing && !changed && !extra, missing, changed, extra };
}

/** Remplace TOUTES les données actuelles par celles de la sauvegarde (en une seule opération). */
export function restoreBackup({ vehicles, maintenances }) {
  return tx([STORES.vehicles, STORES.maintenances], 'readwrite', (s) => {
    s[STORES.vehicles].clear();
    s[STORES.maintenances].clear();
    vehicles.forEach((v) => s[STORES.vehicles].put(v));
    maintenances.forEach((m) => s[STORES.maintenances].put(m));
  });
}
