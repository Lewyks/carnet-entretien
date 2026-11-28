// Rappel de sauvegarde : au lancement de l'app, si la dernière sauvegarde date de plus
// de 7 jours, une fenêtre propose d'exporter tout de suite.
// (Une web app ne peut pas enregistrer un fichier dans l'app Fichiers sans action de l'utilisateur :
//  une sauvegarde 100 % automatique n'est pas possible sur iPhone.)
import { exportBackup, getCounts, markExported, lastExportDate } from './data/backup.js';
import { shareFile } from './share.js';
import { confirmAction, askSavedConfirmation, toast } from './ui.js';

const REMIND_EVERY_DAYS = 7;
const SNOOZE_DAYS = 1; // « Plus tard » : on redemande le lendemain
const FIRST_USE_KEY = 'firstUseAt';
const SNOOZE_KEY = 'backupReminderSnoozedUntil';
const DAY = 24 * 60 * 60 * 1000;

function shouldRemind(now = Date.now()) {
  if (!localStorage.getItem(FIRST_USE_KEY)) localStorage.setItem(FIRST_USE_KEY, new Date(now).toISOString());
  const snoozedUntil = Number(localStorage.getItem(SNOOZE_KEY) || 0);
  if (now < snoozedUntil) return false;
  const since = lastExportDate() || localStorage.getItem(FIRST_USE_KEY);
  return now - new Date(since).getTime() >= REMIND_EVERY_DAYS * DAY;
}

export async function checkBackupReminder() {
  if (!shouldRemind()) return;
  const counts = await getCounts();
  if (!counts.vehicles) return; // rien à sauvegarder

  const file = await exportBackup(); // préparé avant l'affichage, pour un partage immédiat
  const last = lastExportDate();
  const days = last ? Math.floor((Date.now() - new Date(last).getTime()) / DAY) : null;
  const message = last
    ? `Votre dernière sauvegarde date de ${days} jours. Enregistrez une nouvelle sauvegarde dans l'app Fichiers (iCloud Drive) pour ne pas perdre vos données.`
    : "Vous n'avez encore jamais sauvegardé vos données. Enregistrez une sauvegarde dans l'app Fichiers (iCloud Drive) pour ne pas les perdre.";

  let shared = null;
  const ok = await confirmAction(message, 'Sauvegarder', {
    primary: true,
    cancelLabel: 'Plus tard',
    onConfirm: () => { shared = shareFile(file); },
  });

  if (ok && shared && await shared && await askSavedConfirmation()) {
    markExported();
    localStorage.removeItem(SNOOZE_KEY);
    toast('Sauvegarde exportée');
  } else {
    localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * DAY));
  }
}
