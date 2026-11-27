// Accès bas niveau à IndexedDB.
// Toutes les données restent sur l'appareil : rien n'est envoyé sur internet.
//
// Pour faire évoluer le schéma (nouveau magasin, nouvel index…) :
//   1. incrémenter DB_VERSION
//   2. ajouter un bloc `if (oldVersion < N) { ... }` dans upgrade()
// Les blocs s'exécutent dans l'ordre, ce qui migre les anciennes bases sans perte.

const DB_NAME = 'carnet-entretien';
const DB_VERSION = 1;

export const STORES = {
  vehicles: 'vehicles',
  maintenances: 'maintenances',
};

function upgrade(db, oldVersion) {
  if (oldVersion < 1) {
    db.createObjectStore(STORES.vehicles, { keyPath: 'id', autoIncrement: true });
    const m = db.createObjectStore(STORES.maintenances, { keyPath: 'id', autoIncrement: true });
    m.createIndex('vehicleId', 'vehicleId', { unique: false });
  }
  // if (oldVersion < 2) { ... futures migrations (ex. magasin "attachments" pour les factures) }
}

let dbPromise = null;

export function openDB() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => upgrade(req.result, e.oldVersion);
      req.onsuccess = () => {
        const db = req.result;
        // Si une autre version de l'app met à jour la base, on se ferme proprement.
        db.onversionchange = () => { db.close(); location.reload(); };
        resolve(db);
      };
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('Base de données bloquée. Fermez les autres onglets.'));
    });
  }
  return dbPromise;
}

function promisify(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Exécute `fn(stores)` dans une transaction et attend sa fin complète.
 * `stores` est un objet { nomDuMagasin: IDBObjectStore }.
 */
export async function tx(storeNames, mode, fn) {
  const db = await openDB();
  const names = Array.isArray(storeNames) ? storeNames : [storeNames];
  const t = db.transaction(names, mode);
  const stores = Object.fromEntries(names.map((n) => [n, t.objectStore(n)]));
  const done = new Promise((resolve, reject) => {
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Transaction annulée'));
  });
  let result;
  try {
    result = await fn(stores, promisify);
  } catch (err) {
    try { t.abort(); } catch { /* déjà terminée */ }
    throw err;
  }
  await done;
  return result;
}

export const getAll = (store) => tx(store, 'readonly', (s) => promisify(s[store].getAll()));
export const get = (store, id) => tx(store, 'readonly', (s) => promisify(s[store].get(id)));
export const put = (store, value) => tx(store, 'readwrite', (s) => promisify(s[store].put(value)));
export const remove = (store, id) => tx(store, 'readwrite', (s) => promisify(s[store].delete(id)));

/** Demande au navigateur de ne pas effacer les données (stockage persistant). */
export async function requestPersistentStorage() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      return await navigator.storage.persist();
    }
  } catch { /* non bloquant */ }
  return false;
}
