// Point d'entrée : déclare les pages et démarre l'application.
import { addRoute, startRouter } from './router.js';
import { requestPersistentStorage } from './data/db.js';
import { checkBackupReminder } from './backupReminder.js';
import { vehicleList } from './views/vehicleList.js';
import { ownerList } from './views/ownerList.js';
import { summary } from './views/summary.js';
import { unpaid } from './views/unpaid.js';
import { settings } from './views/settings.js';
import { vehicleDetail } from './views/vehicleDetail.js';
import { vehicleForm } from './views/vehicleForm.js';
import { maintenanceForm } from './views/maintenanceForm.js';

// Pour ajouter une page : créer un fichier dans js/views/ et le déclarer ici.
// L'ordre compte : les routes fixes (« nouveau ») avant les routes à paramètre.
addRoute('/', vehicleList);
addRoute('/proprietaires', ownerList);
addRoute('/bilan', summary);
addRoute('/impayes', unpaid);
addRoute('/parametres', settings);
addRoute('/vehicule/nouveau', vehicleForm);
addRoute('/vehicule/:id', vehicleDetail);
addRoute('/vehicule/:id/modifier', vehicleForm);
addRoute('/vehicule/:id/entretien/nouveau', maintenanceForm);
addRoute('/vehicule/:id/entretien/:mid/modifier', maintenanceForm);

startRouter();
requestPersistentStorage();
checkBackupReminder();

// Service worker : permet le fonctionnement hors ligne.
if ('serviceWorker' in navigator) {
  // Nouvelle version installée : on recharge une fois pour l'afficher tout de suite
  // (sinon il fallait fermer et rouvrir l'app). Pas de rechargement au tout premier lancement.
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('Service worker :', err));
  });
}
