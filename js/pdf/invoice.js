// Facture PDF d'un entretien : mise en page + partage / téléchargement.
import { PdfPage, A4, wrapText } from './pdfWriter.js';
import { formatAmount, formatDate, formatMileage, todayISO } from '../ui.js';

const BLUE = [31, 78, 121];
const GREY = [95, 107, 122];
const LIGHT = [242, 244, 247];

/** Numéro de facture stable et unique : F-<année de l'entretien>-<n° de l'entretien>. */
export const invoiceNumber = (m) => `F-${m.date.slice(0, 4)}-${String(m.id).padStart(4, '0')}`;

/** Construit la facture et renvoie un fichier PDF. */
export function buildInvoice(vehicle, m) {
  const number = invoiceNumber(m);
  const page = new PdfPage();
  const left = 50;
  const right = A4.width - 50;

  // En-tête
  page.rect(0, 0, A4.width, 110, BLUE);
  page.text('FACTURE', left, 62, { size: 28, bold: true, color: [255, 255, 255] });
  page.text(`N° ${number}`, right, 52, { size: 12, bold: true, color: [255, 255, 255], align: 'right' });
  page.text(`Émise le ${formatDate(todayISO())}`, right, 72, { size: 11, color: [255, 255, 255], align: 'right' });

  // Client et véhicule
  let y = 160;
  page.text('CLIENT', left, y, { size: 10, bold: true, color: GREY });
  page.text('VÉHICULE', 320, y, { size: 10, bold: true, color: GREY });
  y += 20;
  page.text(vehicle.owner, left, y, { size: 13, bold: true });
  page.text(vehicle.model, 320, y, { size: 13, bold: true });
  y += 18;
  page.text(`Immatriculation : ${vehicle.plate}`, 320, y, { size: 11 });
  y += 16;
  if (m.mileage != null) page.text(`Kilométrage : ${formatMileage(m.mileage)}`, 320, y, { size: 11 });

  // Détail de l'intervention
  y = 270;
  page.text("Date de l'intervention :", left, y, { size: 11, color: GREY });
  page.text(formatDate(m.date), left + 125, y, { size: 11, bold: true });

  y += 30;
  page.rect(left, y, right - left, 26, LIGHT);
  page.text('Entretien réalisé', left + 12, y + 17, { size: 10, bold: true, color: GREY });
  page.text('Montant', right - 12, y + 17, { size: 10, bold: true, color: GREY, align: 'right' });

  y += 46;
  const lines = wrapText(m.description, 11, 330);
  lines.forEach((line, i) => page.text(line, left + 12, y + i * 16, { size: 11 }));
  page.text(formatAmount(m.amountCents), right - 12, y, { size: 11, bold: true, align: 'right' });
  y += lines.length * 16 + 10;
  page.line(left, y, right, y);

  // Total
  y += 30;
  page.text('TOTAL', right - 140, y, { size: 13, bold: true, color: BLUE });
  page.text(formatAmount(m.amountCents), right - 12, y, { size: 13, bold: true, color: BLUE, align: 'right' });

  // Pied de page
  page.line(left, A4.height - 60, right, A4.height - 60, { color: [225, 225, 225] });
  page.text('Merci de votre confiance.', A4.width / 2 - 60, A4.height - 40, { size: 10, color: GREY });

  const safePlate = vehicle.plate.replace(/[^A-Z0-9]+/gi, '');
  const filename = `Facture-${number}-${safePlate}.pdf`;
  return new File([page.toBlob({ title: `Facture ${number}` })], filename, { type: 'application/pdf' });
}

/**
 * Propose la facture à l'utilisateur :
 * - sur iPhone : feuille de partage (Enregistrer dans Fichiers, Mail, Messages, AirDrop, Imprimer…)
 * - sinon : téléchargement du fichier.
 */
export async function shareInvoice(file) {
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name });
      return;
    } catch (err) {
      if (err.name === 'AbortError') return; // l'utilisateur a fermé la feuille de partage
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
