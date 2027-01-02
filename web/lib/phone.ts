// Greek phone checks (owner 02/01/2027: a sign-up had its email typed in the mobile field).
// HTML patterns (spaces, dots and dashes allowed, optional +30/0030) and the same rules on the server.
export const MOBILE_PATTERN = String.raw`\s*(\+?30|0030)?[\s.\-]*6[\s.\-]*9([\s.\-]*\d){8}\s*`;
export const LANDLINE_PATTERN = String.raw`\s*(\+?30|0030)?[\s.\-]*2([\s.\-]*\d){9}\s*`;
export const MOBILE_ERR = "Γράψε ένα ελληνικό κινητό, 10 ψηφία που ξεκινούν από 69.";
export const LANDLINE_ERR = "Γράψε ένα ελληνικό σταθερό, 10 ψηφία που ξεκινούν από 2.";
const digits = (v: string) => { const d = v.replace(/\D/g, ""); return d.length === 12 && d.startsWith("30") ? d.slice(2) : d.length === 14 && d.startsWith("0030") ? d.slice(4) : d; };
export const isGrMobile = (v: string) => /^69\d{8}$/.test(digits(v));
export const isGrLandline = (v: string) => /^2\d{9}$/.test(digits(v));
