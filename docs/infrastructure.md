# Tutumu: infrastructure for the real app

We start from zero: no data is carried over from the FlutterFlow/Firebase version. The prototype in `index.html` defines the screens and the data model. This document says how to build it for real.

## Stack

| Layer | Choice |
|---|---|
| App and API | Next.js (App Router, TypeScript) on Vercel |
| Database | Supabase Postgres, EU region (Frankfurt) |
| Auth | Supabase Auth: email, Google, Apple |
| Files | Supabase Storage: car photos, receipts, business galleries |
| Access rules | Row Level Security on every table |
| Scheduled jobs | Supabase `pg_cron` + Edge Function for daily reminders |
| Email | Brevo (domain tutumu.gr, sender hello@tutumu.gr) |
| UI | Tailwind + shadcn/ui |
| Languages | next-intl, Greek first, English later |
| Mobile | PWA first, Expo later on the same Supabase |

Server-rendered business pages at `/epixeiriseis/[slug]` (metadata, sitemap, LocalBusiness JSON-LD) solve the SEO problem the FlutterFlow site had.

## Environments

| | Supabase project | Vercel |
|---|---|---|
| Development | `tutumu-dev` | Preview deployment for every branch |
| Production | `tutumu-prod` | `main` → tutumu.gr |

Vercel environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (both scoped per environment) and `SUPABASE_SERVICE_ROLE_KEY` (server only, never in client code).

### Deploying `web/` (the Next.js app)
The Vercel project `tutumu.gr` serves the real app at https://tutumu.gr (since 09/12/2026; DNS at ip.gr: A `@` → 216.198.79.1, `www` CNAME → cname.vercel-dns.com, www redirects to the apex; `NEXT_PUBLIC_SITE_URL=https://tutumu.gr` in Production; tutumugr.vercel.app still works but canonical URLs point to tutumu.gr): its **Root Directory is `web`** (Project Settings → Build and Deployment). `web/vercel.json` sets the framework to Next.js, because the project was created as a static site and its preset stayed "Other" (which served only `public/` and broke the middleware). The prototype is copied in at build time and served at `/prototype`.
- `web/.env.production` holds the public Supabase URL and anon key of the dev project, so no Vercel variables are needed. Vercel environment variables override it (use them for the production project later). Optional: `NEXT_PUBLIC_SITE_URL`, the public address used in email links.
- Supabase → Authentication → URL Configuration: Redirect URLs already allow `https://*.vercel.app/**` and `http://localhost:3000/**`. Set the Site URL when the domain moves.

Local: `cd web && cp .env.example .env.local` (fill in the two values), `npm install`, `npm run dev`.

### Email (reminders and notifications)
The database writes every notification to `notifications`; the daily job `send_reminders()` (06:00 UTC) adds reminders 30 and 7 days before each due date and on the day. Every 10 minutes `send_email_notifications()` and `send_invite_emails()` send new emails through Brevo (`brevo_send()`, via pg_net) and mark them sent. The domain tutumu.gr is authenticated in Brevo (brevo-code, DKIM `brevo1`/`brevo2._domainkey`, DMARC, one SPF with `include:spf.brevo.com`; DNS at ip.gr). Vault secrets:
```sql
select vault.create_secret('xkeysib-…', 'brevo_api_key');                 -- set
select vault.create_secret('hello@tutumu.gr', 'email_from');              -- optional, default hello@tutumu.gr (must be an active Brevo sender)
select vault.create_secret('Tutumu', 'email_from_name');                  -- optional, default Tutumu
select vault.create_secret('https://tutumu.gr', 'site_url');               -- optional
```
Only notifications from the last 2 days (and from 09/12/2026, when Brevo was switched on) are sent, so old ones stay in-app only. The web app sends its own emails (admin messages) through `lib/mail.ts` with the same Brevo account.

Domain: keep tutumu.gr on the FlutterFlow site until the new app is ready, then point DNS to Vercel.

## Data model (from the prototype)

- `profiles`: id → `auth.users`, role (`owner` | `business` | `admin`), name, phone
- `cars`: owner, brand, model, year, plate, colour, fuel, oil, tyres, tyre pressure front/back, insurance number, VIN, km
- `photos`: owner (car, activity or business), storage path, position (first = main), created_at; files in Supabase Storage
- `car_due_dates`: car, type (`kteo`, `insurance`, `service`, `oil`, `tyres`, `battery`, `wipers`, `emissions`), due date
- `businesses`: owner, slug, name, description, area, address, lat/lng, phone, mobile, viber/whatsapp flags, email, website, facebook, instagram, logo, cover, colour, status (`pending` | `active` | `rejected`), counters for views and contact clicks (call, viber, whatsapp, email, map, web)
- `business_types`, `business_brands`: join tables
- `business_hours`: days, open, close, capacity; `business_closed_dates`
- `services`: business, name, kind (activity type it records), duration, price from, at customer's address
- `bookings`: car, owner, business, service, date, time, status (`requested` | `approved` | `completed` | `cancelled` | `no_show`), note, address
- `activities` (service book): car, business (nullable), booking (nullable), type, title, date, km, cost, owner comment, business comment, important, reviewed
- `reviews`: business, owner, activity (unique), quality, service, value (1–5), comment
- `promotions`: business, title, description, brands[], valid until
- `notifications`: user, channel, subject, body, read, sent_at

### Rules in the database
- **Booking completed → activity created** and the owner gets a review request (trigger, or a server action in one transaction).
- **Activity saved → next due date moved forward** using the interval per type (KTEO 24 months, service and oil 12, tyres 36, battery 48, wipers and emissions 12).
- **Review only for a completed activity of your own**, once per activity.
- **Slot check on booking insert:** overlapping requested or approved bookings must stay under the business's capacity.

### RLS in plain words
- Owners read and write only their own cars, due dates, activities, bookings and reviews.
- A business never sees a customer's due dates (KTEO, insurance, service…).
- A business sees bookings for its own services, the cars and owners on those bookings, activities it performed, and activities marked `important` on cars it serves.
- Active businesses, their services, hours, promotions and reviews are public.
- Admins can see everything and change business status.

## Claude Code setup
1. Add a `CLAUDE.md` for the Next.js app: stack, folder layout, commands, and the rules above (migrations only in `supabase/migrations`, RLS on every table, generated types, all UI text through i18n).
2. Connect the Supabase MCP to the dev project and the Vercel CLI.
3. One task per branch. Claude writes the migration, the RLS, the server actions, the UI and a Playwright test; you check the Vercel preview, then merge.

## Build order
1. **Foundation:** Next.js scaffold, Supabase projects, auth, profiles, layout, i18n. *Done: `web/` with sign-up (driver and business in one step), login, logout, password reset, role-based home pages, admin approval of businesses. i18n still to do.*
2. **Owner:** cars, due dates, service book, daily reminder job. *Done: gamified add-car wizard and car profile score, due dates (incl. road tax), service book with photos, notifications page and bell. Email sending waits for a Resend key and a verified domain.*
3. **Business:** registration and admin approval, profile, services, hours, public SEO pages, directory with filters.
4. **Transaction loop:** booking with live slots, approve and complete, activity in the service book, reviews, promotions.
5. **Business tools:** customer list and email campaigns, stats.
6. **Later:** Stripe subscriptions, paid SMS/Viber, AI mechanic (car manuals in pgvector + Claude API), myDATA, Expo app, GPS tracker.

Costs at launch: Supabase Pro and Vercel Pro (Hobby is non-commercial). Check current pricing before committing.


## Analytics
Το site στέλνει επισκέψεις σελίδων στο **Vercel Web Analytics** (`@vercel/analytics`, χωρίς cookies). Για να εμφανιστούν, ο ιδιοκτήτης ενεργοποιεί μία φορά το Analytics στο Vercel project (καρτέλα Analytics → Enable). Βασικό μέτρο: επισκέπτες αρχικής → `/eggrafi` → `/garage`.
