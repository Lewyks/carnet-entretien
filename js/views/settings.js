// Paramètres : sauvegarde (export) et restauration (import) des données.
import {
  exportBackup, readBackup, restoreBackup, getCounts, markExported, lastExportDate, compareWithCurrent,
} from '../data/backup.js';
import { shareFile } from '../share.js';
import { html, setHeader, confirmAction, alertMessage, askSavedConfirmation, toast } from '../ui.js';
import { homeUrl } from './shared.js';

const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;
const dateTimeFmt = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' });

export async function settings(container) {
  setHeader({ title: 'Paramètres', back: homeUrl(), settings: false });

  const render = async () => {
    const counts = await getCounts();
    // Fichier préparé à l'avance : le partage iPhone doit démarrer immédiatement après le toucher.
    const backupFile = await exportBackup();
    const last = lastExportDate();
    // Version installée = nom du cache hors ligne (ex. « carnet-entretien-v12 »).
    const cacheNames = 'caches' in window ? await caches.keys() : [];
    const version = cacheNames.find((k) => k.startsWith('carnet-entretien-'))?.replace('carnet-entretien-', '') || '—';

    container.innerHTML = html`
      <h2 class="section-title"><span>Sauvegarde</span></h2>
      <section class="card">
        <p class="settings-text">
          Vos données (${plural(counts.vehicles, 'véhicule')}, ${plural(counts.maintenances, 'entretien')})
          sont enregistrées uniquement dans cette app. Exportez régulièrement une sauvegarde
          dans l'app Fichiers ou sur iCloud Drive pour ne rien perdre.
        </p>
        <p class="card-sub">
          ${last ? `Dernière sauvegarde : ${dateTimeFmt.format(new Date(last))}` : 'Aucune sauvegarde effectuée pour le moment.'}
        </p>
        <button type="button" class="btn btn-primary btn-block" id="export">Exporter une sauvegarde</button>
        <button type="button" class="btn btn-secondary btn-block" id="verify">Vérifier une sauvegarde</button>
        <input type="file" id="verify-file" accept=".json,application/json" hidden>
        <p class="card-sub settings-hint">« Vérifier » : choisissez le fichier dans l'app Fichiers pour contrôler
          qu'il existe bien et qu'il contient toutes vos données actuelles.</p>
      </section>

      <h2 class="section-title"><span>Restauration</span></h2>
      <section class="card">
        <p class="settings-text">
          Remet les données à partir d'un fichier de sauvegarde (par exemple sur un nouvel iPhone).
          <strong>Les données actuelles seront remplacées.</strong>
        </p>
        <button type="button" class="btn btn-secondary btn-block" id="import">Importer une sauvegarde</button>
        <input type="file" id="import-file" accept=".json,application/json" hidden>
      </section>

      <p class="app-version">Version de l'app : ${version}</p>
    `;

    container.querySelector('#export').addEventListener('click', async () => {
      const shared = await shareFile(backupFile);
      // iOS ne dit pas si le fichier a vraiment été enregistré : on le demande.
      if (shared && await askSavedConfirmation()) {
        markExported();
        toast('Sauvegarde exportée');
        render();
      } else {
        toast('Sauvegarde non enregistrée');
      }
    });

    const verifyInput = container.querySelector('#verify-file');
    container.querySelector('#verify').addEventListener('click', () => verifyInput.click());
    verifyInput.addEventListener('change', async () => {
      const file = verifyInput.files[0];
      verifyInput.value = '';
      if (!file) return;
      let backup;
      try {
        backup = await readBackup(file);
      } catch (err) {
        await alertMessage(`❌ ${err.message}`);
        return;
      }
      const when = backup.exportedAt ? dateTimeFmt.format(new Date(backup.exportedAt)) : 'date inconnue';
      const content = `${plural(backup.vehicles.length, 'véhicule')}, ${plural(backup.maintenances.length, 'entretien')}`;
      const diff = await compareWithCurrent(backup);
      if (diff.upToDate) {
        if (backup.exportedAt) markExported(backup.exportedAt);
        await alertMessage(`✅ Sauvegarde valide et à jour (${when}, ${content}). Elle contient toutes vos données actuelles.`);
        render();
      } else {
        const changes = [
          diff.missing && `${diff.missing} ajout${diff.missing > 1 ? 's' : ''}`,
          diff.changed && `${diff.changed} modification${diff.changed > 1 ? 's' : ''}`,
          diff.extra && `${diff.extra} suppression${diff.extra > 1 ? 's' : ''}`,
        ].filter(Boolean).join(', ');
        await alertMessage(`⚠️ Sauvegarde valide (${when}, ${content}), mais elle n'est plus à jour : ${changes} depuis. Exportez une nouvelle sauvegarde.`);
      }
    });

    const fileInput = container.querySelector('#import-file');
    container.querySelector('#import').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files[0];
      fileInput.value = '';
      if (!file) return;
      let backup;
      try {
        backup = await readBackup(file);
      } catch (err) {
        await alertMessage(err.message);
        return;
      }
      const when = backup.exportedAt ? ` du ${dateTimeFmt.format(new Date(backup.exportedAt))}` : '';
      const ok = await confirmAction(
        `Remplacer les données actuelles (${plural(counts.vehicles, 'véhicule')}, ${plural(counts.maintenances, 'entretien')}) `
        + `par la sauvegarde${when} (${plural(backup.vehicles.length, 'véhicule')}, ${plural(backup.maintenances.length, 'entretien')}) ? `
        + 'Les données actuelles seront définitivement remplacées.',
        'Remplacer',
      );
      if (!ok) return;
      await restoreBackup(backup);
      toast('Sauvegarde restaurée');
      render();
    });
  };

  await render();
}
