// Paramètres : sauvegarde (export) et restauration (import) des données.
import {
  exportBackup, readBackup, restoreBackup, getCounts, markExported, lastExportDate,
} from '../data/backup.js';
import { shareFile } from '../share.js';
import { html, setHeader, confirmAction, alertMessage, toast } from '../ui.js';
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
    `;

    container.querySelector('#export').addEventListener('click', async () => {
      const shared = await shareFile(backupFile);
      if (shared) {
        markExported();
        toast('Sauvegarde exportée');
        render();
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
