// Plaques d'immatriculation françaises : reconnaissance et mise en forme.
//
// Deux formats acceptés, saisis avec ou sans espaces/tirets, en minuscules ou majuscules :
//   - SIV (depuis 2009) : 2 lettres, 3 chiffres, 2 lettres        -> "AB-123-CD"
//   - FNI (ancien)      : 1 à 4 chiffres, 1 à 3 lettres, département -> "123 ABC 75"
//     Département : 01 à 95, 2A / 2B (Corse) ou 971 à 976 (outre-mer).

const SIV = /^([A-Z]{2})(\d{3})([A-Z]{2})$/;
const FNI = /^(\d{1,4})([A-Z]{1,3})(\d{2,3}|2A|2B)$/;

function isDepartment(code) {
  if (code === '2A' || code === '2B') return true;
  const n = Number(code);
  if (code.length === 2) return n >= 1 && n <= 95;
  return n >= 971 && n <= 976;
}

/** Retire espaces, tirets et points, et met en majuscules. */
export const compactPlate = (input) => String(input || '').toUpperCase().replace(/[\s\-. ]/g, '');

/**
 * Analyse une saisie de plaque.
 * @returns {{ format: 'SIV'|'FNI', plate: string } | null}  null si le format n'est pas reconnu.
 */
export function parsePlate(input) {
  const c = compactPlate(input);
  let m = c.match(SIV);
  if (m) return { format: 'SIV', plate: `${m[1]}-${m[2]}-${m[3]}` };
  m = c.match(FNI);
  if (m && isDepartment(m[3])) return { format: 'FNI', plate: `${m[1]} ${m[2]} ${m[3]}` };
  return null;
}

/** Plaque mise en forme, ou null si le format n'est pas reconnu. */
export const formatPlate = (input) => parsePlate(input)?.plate ?? null;
