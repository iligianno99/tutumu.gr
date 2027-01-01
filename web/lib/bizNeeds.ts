import type { IconName } from "@/components/Icon";

/** «Οι ανάγκες σου» (owner 01/01/2027): needs-only questions for businesses, open text, all optional. Keys stay fixed (stored answers use them). */
export const NEEDS_Q: { k: string; q: string; hint: string; icon: IconName }[] = [
  { k: "q1", q: "Τι είναι το πιο δύσκολο κομμάτι στη δουλειά σου αυτή την περίοδο;", hint: "Ό,τι σε δυσκολεύει, μικρό ή μεγάλο.", icon: "alert" },
  { k: "q2", q: "Τι σου τρώει χρόνο χωρίς να σου φέρνει λεφτά;", hint: "Τηλέφωνα, χαρτιά, αναμονές, ό,τιδήποτε.", icon: "clock" },
  { k: "q3", q: "Τι σε αγχώνει περισσότερο για την επιχείρησή σου;", hint: "", icon: "flame" },
  { k: "q4", q: "Πώς βρίσκεις νέους πελάτες και πώς κρατάς τους παλιούς;", hint: "", icon: "users" },
  { k: "q5", q: "Τι έχεις δοκιμάσει για να λύσεις κάποιο από αυτά;", hint: "Και γιατί το κράτησες ή το παράτησες.", icon: "redo" },
  { k: "q6", q: "Τι θα ήθελες να έχεις και δεν έχεις;", hint: "", icon: "spark" },
  { k: "q7", q: "Αν άλλαζες ένα πράγμα αύριο, ποιο θα ήταν;", hint: "", icon: "flag" },
];

export type BizNeedsRow = { business_id: string; name: string; slug: string; area: string | null; lead_id: string | null; answers: Record<string, string>; answered_at: string };
