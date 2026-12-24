# Tutumu: page addresses (agreed)

Every screen has its own URL. Quick actions stay in a modal on the current page: book an appointment, add or edit a job, job photos, review, delete confirmation.
`[car]`, `[customer]`, `[user]` are random ids (never a plate or a name). `[business]` is a slug: name and area in Latin letters.
Only the public pages are indexed; everything behind login sends `noindex` and is left out of the sitemap.

## Public (indexed)
| URL | Page |
|---|---|
| `/` | Home |
| `/chrisima` | Public guides for drivers («Χρήσιμα»; list in `web/lib/guides.ts`) |
| `/chrisima/[guide]` e.g. `/chrisima/teli-kykloforias-2027` | One guide (road tax 2027: calculator, deadline, payment, penalties, FAQ) |
| `/epixeiriseis` | Directory (filters as query: `?perioxi=chalandri&typos=elastika&marka=vw&q=ladia`, not indexed with a query) |
| `/epixeiriseis/[type]` e.g. `/epixeiriseis/elastika` | All businesses of a type |
| `/epixeiriseis/[type]/[area]` e.g. `/epixeiriseis/synergeio/marousi` | Type in an area; generated only where at least one active business exists |
| `/epixeiriseis/[business]` e.g. `/epixeiriseis/michaniki-lamprou-chalandri` | Business page |
| `/prosfores` | Promotions |
| `/eisodos`, `/eggrafi`, `/eggrafi/epixeirisi`, `/ksexasa-kodiko` | Login, sign-up (driver / business), reset password (not indexed). Signed-in users are sent to their home page |
| `/prosklisi/[token]` | Invitation from a business: accept with a driver account (`/eggrafi?prosklisi=<token>` prefills sign-up and accepts after it). The car, bookings and jobs move into the garage (matched by plate if the car is there already) |
| `/selida/[token]` | «Έτοιμη σελίδα» of a sales lead: preview of its Tutumu page from `leads.profile`, with «Ενεργοποίηση» → `/eggrafi/epixeirisi?lead=<token>`. Private by token: noindex, blocked in robots |
| `/neos-kodikos` | Set a new password after the reset link (signed in) |
| `/auth/callback`, `/auth/confirm` | Technical: email links (confirmation, password reset) land here and redirect onward |
| `/oroi`, `/aporrito` | Terms, privacy |
| `/gia-epixeiriseis` | For businesses: what they get (built: benefits, 3 steps, FAQ; plans and prices later). Linked from the «Έχεις επιχείρηση;» button in the visitor header and drawer |
| `/plus` | Tutumu Plus for drivers |
| `/epalithefsi/[code]` | Verify a vehicle history report from its QR (not indexed) |

Type slugs: `synergeio`, `detailing`, `ilektrologeio`, `elastika`, `plyntirio`, `fanopoieio`. Business slugs must never equal a type slug.
Built: `/epixeiriseis` (search, type, area, brand), `/epixeiriseis/[type]`, `/epixeiriseis/[type]/[area]`, `/epixeiriseis/[business]` (only active businesses; the owner sees a preview while pending; reviews; `?rantevou=1` opens the booking modal, `&y=<service>` picks a service), `sitemap.xml`, `robots.txt`, `llms.txt` (map of the public site for AI search).
SEO on public pages: server-rendered, title + description per page, LocalBusiness JSON-LD on business pages, `sitemap.xml` built from active businesses and type/area pages, canonical URLs.

## Driver
`/garage`, `/garage/new`, `/garage/[car]`, `/garage/[car]/edit`, `/garage/[car]/stoixeia`, `/rantevou`, `/eidopoiiseis`, `/logariasmos`

Built: `/garage` (cars with score and next due dates), `/garage/new` (step-by-step wizard with points; `?car=…&step=…` fills in what an existing car is missing), `/garage/[car]` (score and missions, due dates, service book; `?nea=1` opens the add-job modal), `/garage/[car]/edit` («Βασικά στοιχεία»: brand, model, plate, year, km, fuel, colour), `/garage/[car]/stoixeia` (engine cc and hp, oil, tyres and pressures, VIN; «Επιπλέον στοιχεία», `updateSpecs`; shown as icon tiles on the car page), `/eidopoiiseis`, `/rantevou` (upcoming and past bookings, cancel, «Πρόσθεσε στο ημερολόγιο» downloads `/api/ics/<booking>.ics`; jobs to review; `?kritiki=<job>` opens the review modal).

Later: `/garage/[car]/istoriko` (history report PDF for a sale), `/aitimata` (my quote requests and answers). `/logariasmos` also holds marketing consent and the Plus subscription.

## Business
`/epixeirisi`, `/epixeirisi/rantevou` (`?katastasi=nea|epomena|imerologio|istoriko`; calendar: `&vw=day|n|week|month&n=2..6&d=YYYY-MM-DD`, `&nea=1&ora=YYYY-MM-DDTHH:MM` opens a new entry at that slot), `/epixeirisi/stoixeia`, `/epixeirisi/fotografies`, `/epixeirisi/ypiresies`, `/epixeirisi/orario`, `/epixeirisi/kritikes`, `/epixeirisi/prosfores`, `/epixeirisi/pelates`, `/epixeirisi/pelates/[customer]`, `/epixeirisi/oximata/[car]`, `/epixeirisi/odigos`; shared `/eidopoiiseis`, `/logariasmos`

Built: `/epixeirisi` (status, completeness checklist, views and clicks), `/epixeirisi/stoixeia`, `/epixeirisi/fotografies` (cover, logo, up to 12 photos), `/epixeirisi/ypiresies` (`?nea=1`, `?edit=…` modal), `/epixeirisi/orario` (hours per day, up to 3 ranges a day, e.g. 09:00–14:00 and 17:00–21:00; closed dates and how drivers book: `slots` exact time with capacity, `windows` time windows the business defines with cars per window, `none` no online bookings), `/epixeirisi/rantevou` (`?katastasi=nea|epomena|imerologio|istoriko`; «Ημερολόγιο» is a Google-Calendar-like view (day, 2–6 days, week, month) with quick actions and drag & drop to move a booking; approve, decline, no-show; `?oloklirosi=<booking>` completes it and writes a full job (kind, description, date, km, cost, what was done, important) to the driver's service book), `/epixeirisi/systaseis` (referrals: links and QR for drivers and businesses, counts), `/epixeirisi/rantevou/imerologio` (calendar sync: secret iCal link `/api/ical/<token>.ics` with step-by-step instructions for Google, iPhone and Outlook, «Νέος σύνδεσμος»), `/epixeirisi/kritikes` (reviews with replies), `/epixeirisi/prosfores` (offers: title, details, all brands or chosen ones, valid until (max 6 months); up to 10 live; shown on the public page `#prosfores` and in the garage of drivers with a matching car). `?nea=1` on `/epixeirisi/rantevou` opens «Νέα καταχώριση»: find a driver by exact email or mobile (60 searches a day, first name and cars only) or «Φτιάξε νέο πελάτη» straight away, pick one of their cars (a business adds a car only for a customer it creates itself, by invitation), record a booking (approved at once) or a finished job; someone without an account gets an invitation. `/epixeirisi/pelates` (customer CRM: drivers served and open invitations, with totals, filters `?f=epomeno|neoi|anenergoi|den-irthan|prosklisi`, `?marka=`, `?sort=ergasies|tziros|rantevou|onoma`, `?q=`; table on desktop, cards on mobile), `/epixeirisi/pelates/[customer]` (a driver's uuid or `i-<invite id>`: cars, bookings, history incl. important jobs by others, invitation share buttons; `?oxima=<car>` shows one car, `&ergasia=<job>#job-<job>` highlights a job; the bookings history links here).

Later: `/epixeirisi/kampanies`, `/epixeirisi/kampanies/nea`, `/epixeirisi/kampanies/[id]` (targeted messages to drivers by brand; the business sees only counts), `/epixeirisi/monades` (credit balance, purchase, history), `/epixeirisi/syndromi` (plan and featured listing), `/epixeirisi/parastatika`, `/epixeirisi/parastatika/[id]`, `/epixeirisi/parastatika/syndesi` (receipts and invoices sent to myDATA), `/epixeirisi/aitimata` (quote requests from drivers)

## Admin
`/diaxeirisi`, `/diaxeirisi/xristes` (`?rolos=odigos&q=`), `/diaxeirisi/xristes/[user]`, `/diaxeirisi/oximata` (`?lixi=nai&q=`), `/diaxeirisi/oximata/[car]`, `/diaxeirisi/epixeiriseis`

Built: `/diaxeirisi`, `/diaxeirisi/epixeiriseis` (`?k=pending|active|rejected`: approve, reject, withdraw; the owner gets a notification), `/diaxeirisi/statistika` (`?p=1|7|30|90` or `?apo=&eos=`, plus `&m=v|pv|s|b` for the chart metric; «Από πού ήρθαν»: channels, sources, landing pages and utm campaigns from `admin_channels()`; «Πότε ξεκινούν τα έσοδα» (revenue thresholds, `lib/revenue.ts` + `admin_revenue_readiness()`); live funnels, validation goals and weekly cohorts from `admin_stats(p_from, p_to)`; activity chart per hour for one day, per day up to 92 days, else per week, from `admin_series()`), `/diaxeirisi/chrisima` (menu «Χρήσιμα»: scheduled guides with their date and days left, published guides with views, visitors, entries, sign-ups and channels from `admin_guide_stats()`; `?p=7|90|all`, default 30 days), `/diaxeirisi/xristes` (`?q=&rolos=owner|business|admin&test=1`, from `admin_users()`; test accounts hidden by default), `/diaxeirisi/xristes/[id]` (profile, driver facts, «Αυτοκίνητα» with photo, score and next dates, «Νέο μήνυμα»: in-app notification and/or email, with message history), `/diaxeirisi/xristes/[id]/[car]` (read-only car page for the admin: dates, specs, service book with photos), `/diaxeirisi/xristes/mazika` (same filters as the list: `syn|neos|rnt` for all, `aut|kteo|asf|erg` for drivers, `sel|wra|onl|foto|ypi` for businesses, each `=nai|oxi`; `onb|plir=0-24|25-49|50-74|75-99|100|lt100`; `meres=7|30|90`; selected users as repeated `u=<id>`: bulk message, daily email allowance, past sends), `/diaxeirisi/leads` (menu «CRM»; views `?v=` none = Pipeline (`&pipe=renewal|upsell`; Sales displays `&vw=` none = Kanban, `lista` (`&gr=perioxi|typos`), `xartis` map; shared filters `&q=&per=<area key>&typ=<type>&stadio=new|attempt|contacted|signed|active|paying|lost|open|nonext&pl=any|<platform>&th=cold|normal|hot`; old `?v=lista|perioxes` open the list/map), `simera` Σήμερα, `ygeia` Υγεία, `anafores` (`&p=30|90`), `senaria` (playbooks; also on each lead at `#senaria`, filled with its details)), `/diaxeirisi/minimata` (automatic message texts; `?v=apostoles`: sent in the last 7 days, `&d=30` for 30, and what the daily jobs send in the next 7), `/diaxeirisi/minimata/[key]` (template editor), `/diaxeirisi/entypa/fylladio` (A5 flyer for businesses with QR, print or PDF), `/diaxeirisi/leads/neo`, `/diaxeirisi/leads/eisagogi` (Excel/CSV import), `/diaxeirisi/leads/[id]` (`?edit=1`, `?xathike=1`, `?plironei=1`). Business sign-up from a lead: `/eggrafi/epixeirisi?lead=<token>`. Unsubscribe from bulk emails: `/apegrafi/[token]` (public, noindex; one-click POST at `/api/apegrafi/[token]`).

Later: `/diaxeirisi/kampanies` (approve campaigns), `/diaxeirisi/pliromes` (payments, credits, subscriptions), `/diaxeirisi/provoles` (featured businesses)

Short link for print: `/f` → `/gia-epixeiriseis?utm_source=flyer&utm_medium=print&utm_campaign=biz-flyer` (QR on the flyer for businesses).
