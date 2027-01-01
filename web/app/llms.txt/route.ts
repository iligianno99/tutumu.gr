import { createClient } from "@/lib/supabase/server";
import { BIZ_TYPES, validArea } from "@/lib/biz";
import { SITE, SOCIAL } from "@/lib/site";
import { liveGuides } from "@/lib/guides";
import { BIZ_FAQ, HOME_FAQ } from "@/lib/faq";

// /llms.txt (llmstxt.org): a plain Markdown map of the public site for AI search (ChatGPT, Perplexity, Claude, Gemini).
// Built from the same lists as the sitemap, so new guides, types and approved businesses appear on their own.
export const revalidate = 3600;

const faq = (items: [string, string][]) => items.map(([q, a]) => `### ${q}\n${a}`).join("\n\n");

export async function GET() {
  const supabase = await createClient();
  const { data } = await supabase.from("businesses").select("name, slug, types, area").eq("status", "active").order("name");
  const biz = data ?? [];
  const body = `# Tutumu

> Tutumu (tutumu.gr) είναι ελληνική εφαρμογή για οδηγούς και επιχειρήσεις αυτοκινήτου. Οι οδηγοί παίρνουν υπενθυμίσεις για ΚΤΕΟ, ασφάλεια, τέλη κυκλοφορίας και service, κρατούν ψηφιακό βιβλίο service, βρίσκουν συνεργεία με τιμές και επιβεβαιωμένες κριτικές και κλείνουν ραντεβού online. Δωρεάν για οδηγούς και για επιχειρήσεις.

- Γλώσσα: Ελληνικά. Περιοχή: Ελλάδα.
- Εγγραφή οδηγού: ${SITE}/eggrafi (δωρεάν, χωρίς κάρτα).
- Εγγραφή επιχείρησης: ${SITE}/eggrafi/epixeirisi (δωρεάν σελίδα στον κατάλογο).
${Object.entries(SOCIAL).map(([k, v]) => `- ${k}: ${v}`).join("\n")}
- Κριτικές γράφουν μόνο οδηγοί που έκαναν πραγματικά εργασία στην επιχείρηση.

## Κύριες σελίδες

- [Αρχική για οδηγούς](${SITE}/): υπενθυμίσεις, βιβλίο service, κατάλογος, ραντεβού.
- [Για επιχειρήσεις](${SITE}/gia-epixeiriseis): δωρεάν σελίδα, ραντεβού online, πελάτες, κριτικές, προσφορές.
- [Κατάλογος επιχειρήσεων](${SITE}/epixeiriseis): αναζήτηση ανά είδος, περιοχή και μάρκα.
- [Χρήσιμα για οδηγούς](${SITE}/chrisima): οδηγοί για προθεσμίες, κόστη και συντήρηση.

## Οδηγοί

${liveGuides().map((g) => `- [${g.title}](${SITE}/chrisima/${g.slug}): ${g.desc} (ενημέρωση ${g.updated})`).join("\n")}

## Κατάλογος ανά είδος

${BIZ_TYPES.map((t) => `- [${t.plural}](${SITE}/epixeiriseis/${t.slug})`).join("\n")}
${biz.length ? `\n## Επιχειρήσεις στον κατάλογο\n\n${biz.map((b) => `- [${b.name}](${SITE}/epixeiriseis/${b.slug}): ${b.types.join(", ")}${b.area && validArea(b.area) ? `, ${b.area}` : ""}`).join("\n")}\n` : ""}
## Συχνές ερωτήσεις οδηγών

${faq(HOME_FAQ)}

## Συχνές ερωτήσεις επιχειρήσεων

${faq(BIZ_FAQ)}
`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
