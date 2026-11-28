// Générateur PDF minimal, sans dépendance, qui fonctionne hors ligne.
// Gère : texte (Helvetica normal / gras, accents français et €), lignes, rectangles.
// Une page A4. Coordonnées en points (1 pt = 1/72 pouce), origine en HAUT à gauche.

export const A4 = { width: 595.28, height: 841.89 };

// Correspondance Unicode -> WinAnsi (Windows-1252) pour les caractères hors Latin-1.
const WIN_ANSI = {
  '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94,
  '•': 0x95, '–': 0x96, '—': 0x97, 'œ': 0x9c, 'Œ': 0x8c, 'Ÿ': 0x9f,
};

function toWinAnsi(text) {
  let out = '';
  for (const ch of String(text).normalize('NFC')) {
    if (ch === ' ' || ch === ' ') { out += ' '; continue; } // espaces insécables
    const code = ch.charCodeAt(0);
    if (WIN_ANSI[ch]) out += String.fromCharCode(WIN_ANSI[ch]);
    else if (code >= 32 && code <= 255 && !(code >= 127 && code < 160)) out += ch;
    else out += '?';
  }
  return out.replace(/[\\()]/g, (c) => '\\' + c);
}

// Largeurs Helvetica (unités pour 1000) des caractères utiles à l'alignement à droite.
// Valeur par défaut prudente pour les autres caractères.
const WIDTHS = {
  regular: { ' ': 278, ',': 278, '.': 278, ':': 278, '-': 333, '€': 556, '/': 278, default: 556 },
  bold: { ' ': 278, ',': 278, '.': 278, ':': 333, '-': 333, '€': 556, '/': 278, default: 611 },
};
const DIGIT = 556;
const UPPER = { regular: 667, bold: 722 };
const LOWER = { regular: 500, bold: 556 };

export function textWidth(text, size, bold = false) {
  const w = WIDTHS[bold ? 'bold' : 'regular'];
  let units = 0;
  for (const ch of String(text).replace(/[  ]/g, ' ')) {
    if (/\d/.test(ch)) units += DIGIT;
    else if (w[ch] !== undefined) units += w[ch];
    else if (/[A-ZÀ-Ý]/.test(ch)) units += UPPER[bold ? 'bold' : 'regular'];
    else if (/[a-zß-ÿ]/.test(ch)) units += LOWER[bold ? 'bold' : 'regular'];
    else units += w.default;
  }
  return (units / 1000) * size;
}

/** Coupe un texte en lignes ne dépassant pas `maxWidth` points (respecte les retours à la ligne). */
export function wrapText(text, size, maxWidth, bold = false) {
  const lines = [];
  for (const paragraph of String(text).split(/\r?\n/)) {
    let line = '';
    for (const word of paragraph.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (textWidth(candidate, size, bold) <= maxWidth || !line) line = candidate;
      else { lines.push(line); line = word; }
    }
    lines.push(line);
  }
  return lines;
}

const rgb = ([r, g, b]) => `${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)}`;

export class PdfPage {
  constructor() { this.ops = []; }

  /** Écrit un texte. `align` : 'left' | 'right' (x = bord droit). */
  text(str, x, y, { size = 11, bold = false, color = [0, 0, 0], align = 'left' } = {}) {
    const left = align === 'right' ? x - textWidth(str, size, bold) : x;
    this.ops.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${rgb(color)} rg ${left.toFixed(2)} ${(A4.height - y).toFixed(2)} Td (${toWinAnsi(str)}) Tj ET`);
    return this;
  }

  rect(x, y, w, h, color) {
    this.ops.push(`${rgb(color)} rg ${x.toFixed(2)} ${(A4.height - y - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
    return this;
  }

  line(x1, y1, x2, y2, { color = [200, 200, 200], width = 1 } = {}) {
    this.ops.push(`${rgb(color)} RG ${width} w ${x1.toFixed(2)} ${(A4.height - y1).toFixed(2)} m ${x2.toFixed(2)} ${(A4.height - y2).toFixed(2)} l S`);
    return this;
  }

  /** Construit le fichier PDF et le renvoie sous forme de Blob. */
  toBlob({ title = '' } = {}) {
    const content = this.ops.join('\n');
    const objects = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.width} ${A4.height}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>`,
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
      `<< /Title (${toWinAnsi(title)}) /Producer (Carnet d'entretien) >>`,
    ];
    let pdf = '%PDF-1.4\n%âãÏÓ\n';
    const offsets = [];
    objects.forEach((obj, i) => {
      offsets.push(pdf.length);
      pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`;
    });
    const xref = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    pdf += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${objects.length} 0 R >>\nstartxref\n${xref}\n%%EOF`;

    // Chaque caractère vaut un octet (WinAnsi) : conversion directe.
    const bytes = new Uint8Array(pdf.length);
    for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 0xff;
    return new Blob([bytes], { type: 'application/pdf' });
  }
}
