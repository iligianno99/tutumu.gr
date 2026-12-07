// Greek car plates: 3 letters and 4 digits, e.g. ΙΚΧ 1234. Only the 14 Greek letters that
// look like Latin ones are used on plates, so Latin input (IKX) is turned into Greek (ΙΚΧ).
export const PLATE_LETTERS = "ΑΒΕΖΗΙΚΜΝΟΡΤΥΧ";
export const PLATE_PATTERN = `[${PLATE_LETTERS}]{3} [0-9]{4}`;
export const PLATE_ERROR = "Η πινακίδα γράφεται με 3 γράμματα και 4 αριθμούς, π.χ. ΙΚΧ 1234.";
const LATIN: Record<string, string> = { A: "Α", B: "Β", E: "Ε", Z: "Ζ", H: "Η", I: "Ι", K: "Κ", M: "Μ", N: "Ν", O: "Ο", P: "Ρ", T: "Τ", Y: "Υ", X: "Χ" };

// What the field shows while typing: keeps only valid letters, then digits, and adds the space.
export function maskPlate(raw: string) {
  const s = raw.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
  let letters = "", digits = "";
  for (const ch of s) {
    const g = LATIN[ch] ?? ch;
    if (letters.length < 3 && !digits && PLATE_LETTERS.includes(g)) letters += g;
    else if (letters.length === 3 && /[0-9]/.test(g) && digits.length < 4) digits += g;
  }
  return letters.length === 3 && digits ? `${letters} ${digits}` : letters;
}
export const isPlate = (p: string) => new RegExp(`^${PLATE_PATTERN}$`).test(p);
