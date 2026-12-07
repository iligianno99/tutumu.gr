// Greek first name in the vocative, for greetings: Γιώργος → Γιώργο, Κώστας → Κώστα, Δημήτρης → Δημήτρη.
// Names that do not follow these endings (Μαρία, Νίκη, Alex…) stay as they are.
export function vocative(name: string) {
  const n = name.trim();
  if (/[οό]ς$/.test(n)) return n.slice(0, -1);   // Γιώργος → Γιώργο, Νίκος → Νίκο
  if (/[αά]ς$/.test(n)) return n.slice(0, -1);   // Κώστας → Κώστα
  if (/[ηή]ς$/.test(n)) return n.slice(0, -1);   // Δημήτρης → Δημήτρη
  return n;
}
