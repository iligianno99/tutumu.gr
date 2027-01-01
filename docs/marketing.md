# Content and social media

Goal: more sign-ups at https://tutumu.gr/eggrafi. Every piece of content links to the site with UTM tags. Sign-ups per
channel, source and campaign show on `/diaxeirisi/statistika` → «Από πού ήρθαν».

## Rules (set by the owner)
- **The Instagram bio link is always `https://tutumu.gr`.** Never change it and never suggest changing it, not even for a campaign. Instagram content says «link in bio» and the home page leads to the week's guide.

## Weekly cadence
- **Monday** (was Wednesday until 01/2027): one new guide, written ahead and scheduled by `published` (page built with `app/chrisima/shell.tsx`) on the site under `/chrisima/<slug>`:
  1. Add an entry to `web/lib/guides.ts`: slug, title, desc, icon, category (Προθεσμίες / Κόστη / Συντήρηση), dates, minutes.
  2. Make the cover with `node web/scripts/guide-cover.cjs <slug> "<title>" "<pill>" "<subtitle>"`. It writes `web/public/chrisima/<slug>.jpg` (1200x630); the same image is the share image.
  3. Add the page under `web/app/chrisima/<slug>/page.tsx`. Use `GuideHead`, `Toc`, `EndCta`, `Related` from `app/chrisima/parts.tsx` and `GuideSticky`; add FAQPage and Article JSON-LD and give each h2 an id.
  The index, the sitemap and «Διάβασε επίσης» pick the guide up from `guides.ts`.
- **Until the next Wednesday:** Facebook/Instagram posts on the same topic:
  - 2 Facebook posts (Thursday and Sunday, 19:30): image, text and link.
  - 1 Instagram carousel (Friday, 19:30): 6 slides at 1080×1350, «link in bio».
  - 2 stories on FB and IG (Saturday 11:00 countdown or info; Tuesday 19:30 sign-up push): 1080×1920.
- **Thursday:** one car comparison («Συγκρίσεις», `/chrisima/<a>-vs-<b>`), prepared ahead and published automatically at 00:00 Athens time:
  1. Add the entry to `web/lib/guides.ts` (category Συγκρίσεις, `published` = the Thursday) and the data to `web/lib/comparisons.ts` (cars, sections, verdict, FAQ, `social` texts, `campaign`). The page `app/chrisima/[slug]` draws it; until its date it is a 404 for everyone except an admin (banner «Προγραμματισμένη»). Index, sitemap, llms.txt and «Διάβασε επίσης» use `liveGuides()`.
  2. Cover with `scripts/guide-cover.cjs`, story with `node web/scripts/story-image.cjs` (1080×1920 in `public/chrisima/social/<slug>-story.jpg`).
  3. Friday: story on FB + IG at 11:00 (link sticker, `utm_medium=story`) and a Facebook post at 19:30 (image + link, `utm_medium=social`), `utm_campaign` = the comparison's `campaign`. Prices are «ενδεικτικές» with the month (`PRICES_AS_OF`); check them before each one goes live.
- All of the week's pieces go to the owner once for approval, then they are scheduled in Meta Business Suite.
- The TikTok bio link (owner 01/01/2027) is `https://tutumu.gr/?utm_source=tiktok&utm_medium=social&utm_campaign=bio` (channel Social / tiktok, campaign `bio`). TikTok shows the Website field only on a Business account (or from 1,000 followers); until then write «tutumu.gr» in the bio text.
- The Instagram bio link is `https://tutumu.gr` and never changes (no utm: bio visits show as Social / instagram when the app sends the referrer, otherwise as Απευθείας). «Link in bio» posts lead there; the home page shows the newest guide (card under the KTEO box, the newest of `liveGuides()`).

## Reels (Μύθος ή αλήθεια)
- Short vertical videos (15–20 s, 1080×1920 MP4, no sound: the owner adds music from Instagram's library). Text over the brand background; each answer is checked against sources first.
- Made in the session (HTML scenes rendered frame by frame with Playwright, joined with ffmpeg). Saved to Google Drive in **Tutumu/Videos**, with a `<name> – λεζάντα.txt` next to it: caption, hashtags and the message for Claude in Chrome. The owner drags the video into Meta Business Suite → Reel; Claude in Chrome sets the caption and the schedule.

## UTM convention
- `utm_source` = `facebook` | `instagram` | `email` (emails we send ourselves, e.g. Brevo campaigns, with `utm_medium=email`; never `brevo`)
- `utm_medium` = `social` (feed post) | `carousel` | `story` | `group` (Facebook groups) | `dm` (personal messages to businesses on Instagram/Messenger, e.g. `/gia-epixeiriseis?utm_source=instagram&utm_medium=dm&utm_campaign=biz-dm`) | `dm` from the CRM too: the lead's ready page `/selida/<token>` gets `utm_source=viber|whatsapp|sms|instagram|facebook|tiktok&utm_medium=dm&utm_campaign=biz-call` (sent after a call: phone buttons, copies) or `biz-dm` (cold social message), email `utm_source=email&utm_medium=email`, added by `pageLink()`/`pitch()` in lib/leads.ts; Viber and WhatsApp count as Social (source viber/whatsapp), SMS is its own channel «SMS» | `print` (flyers, channel «Έντυπα / QR»; the business flyer's QR is the short link `tutumu.gr/f`)
- `utm_campaign` = one name per guide (e.g. `teli2027`, `kteo`)
- Paid ads (from February 2027): Meta ads use the «URL parameters» field of the ad: `utm_source={{site_source_name}}&utm_medium=paid_social&utm_campaign=<ads-topic-month, e.g. ads-kteo-feb>&utm_content={{ad.name}}` (channel «Διαφήμιση social»); Google Ads `utm_medium=cpc` (gclid also works). Meta adds `fbclid` by itself: the app keeps it 7 days without cookies and, once the account is confirmed, reports one CompleteRegistration to the Meta Conversions API (`lib/metaCapi.ts`; needs `META_PIXEL_ID` and `META_CAPI_TOKEN` in Vercel). Type each campaign's spend in Στατιστικά → «Διαφημίσεις» (same campaign name as utm_campaign) to see cost per sign-up. No Meta Pixel and no cookie banner (owner 01/01/2027). The event carries `content_category` driver or business: in Events Manager make two custom conversions on CompleteRegistration («Εγγραφή οδηγού»: content_category = driver, «Εγγραφή επιχείρησης»: = business) and pick the one that matches the campaign (business ads: `utm_campaign=ads-biz-<month>`, landing /gia-epixeiriseis). Dataset «Tutumu Site» 1742922227388032 in the owner's portfolio, linked to the ad account.
- Listings on other sites (directories, classifieds): `utm_source=<site, e.g. vrisko>&utm_medium=referral&utm_campaign=listing` → channel «Παραπομπές»; paid ads there use `utm_medium=display` (banner) or `cpc` (pay per click) with `utm_campaign=<ad name>`.

## Ready texts (the owner's final wording: use as is)
All ready messages live in `web/lib/outreach.ts` and are copied with the right UTM link from admin → Μηνύματα → «Έτοιμα κείμενα». Add new ones there. The business intro has a version per business type (`BIZ_PITCH`), so a detailing studio never gets the garage text; its campaign ends with the type (`biz-dm-detailing`).
### Facebook groups
```
👋 Γεια! Είμαι ο Ηλίας και έφτιαξα το Tutumu 🚗
Είναι μια δωρεάν εφαρμογή που σου θυμίζει πότε λήγει το ΚΤΕΟ, η ασφάλεια, τα τέλη και πότε θέλει service το αυτοκίνητο.
Κρατάς και όλες τις εργασίες του αυτοκινήτου σε ένα σημείο, στο κινητό σου.
Ανοίγει από τον browser, δεν κατεβάζεις τίποτα.
👉 https://tutumu.gr/?utm_source=facebook&utm_medium=group&utm_campaign=fb-omades
Είναι ακόμα στην αρχή, οπότε αν το δοκιμάσετε, θα χαρώ πολύ να μου πείτε τη γνώμη σας 🙏
```

## Visual style
Indigo `#170A96`, yellow `#FFCC0D`, dark background `#0C0A1F`, radial gradient indigo → dark; bold system-ui type;
tutumu logo top left; yellow pill for deadlines and tags.

## Log
| Week | Guide | Campaign |
|---|---|---|
| 09/12/2026 | Τέλη κυκλοφορίας 2027 | `teli2027` |
| 13/12/2026 | Ταξίδι για τις γιορτές | `taxidi-giortes` |
| 23/12/2026 | Φαρμακείο αυτοκινήτου 2027 | `farmakeio` |
| 11/01/2027 | Λάστιχα τον χειμώνα | `lastixa` |
| 18/01/2027 | ΚΤΕΟ | `kteo` |
| 25/01/2027 | Ανανέωση ασφάλειας | `asfaleia` |
| 01/02/2027 | Κόστος service | `service` |
| 08/02/2027 | Κάρτα καυσαερίων | `kek` |
| 15/02/2027 | E-pass Αττικής Οδού | `epass` |
| 22/02/2027 | Λάδι κινητήρα | `ladi` |
| 01/03/2027 | Υγρό υαλοκαθαριστήρων | `ygro` |
| 08/03/2027 | Gadgets αυτοκινήτου | `gadgets` |
| 15/03/2027 | Μπαταρία τον χειμώνα | `mpataria` |
| 22/03/2027 | Τροχαίο και φιλική δήλωση | `troxaio` |
| 29/03/2027 | Μεταβίβαση αυτοκινήτου | `metavivasi` |
| 05/04/2027 | Αγορά μεταχειρισμένου | `metaxeirismeno` |
| 12/04/2027 | Κλιματισμός αυτοκινήτου | `klimatismos` |
| 19/04/2027 | Φόρτιση ηλεκτρικού στο σπίτι | `fortisi` |
