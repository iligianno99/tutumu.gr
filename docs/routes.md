# Tutumu: page addresses (agreed)

Every screen has its own URL. Quick actions stay in a modal on the current page: book an appointment, add or edit a job, job photos, review, delete confirmation.
`[car]`, `[customer]`, `[user]` are random ids (never a plate or a name). `[business]` is a slug: name and area in Latin letters.
Only the public pages are indexed; everything behind login sends `noindex` and is left out of the sitemap.

## Public (indexed)
| URL | Page |
|---|---|
| `/` | Home |
| `/epixeiriseis` | Directory (filters as query: `?perioxi=chalandri&typos=elastika&marka=vw&q=ladia`, not indexed with a query) |
| `/epixeiriseis/[type]` e.g. `/epixeiriseis/elastika` | All businesses of a type |
| `/epixeiriseis/[type]/[area]` e.g. `/epixeiriseis/synergeio/marousi` | Type in an area; generated only where at least one active business exists |
| `/epixeiriseis/[business]` e.g. `/epixeiriseis/michaniki-lamprou-chalandri` | Business page |
| `/prosfores` | Promotions |
| `/eisodos`, `/eggrafi`, `/eggrafi/epixeirisi`, `/ksexasa-kodiko` | Login, sign-up (driver / business), reset password (not indexed) |
| `/oroi`, `/aporrito` | Terms, privacy |

Type slugs: `synergeio`, `detailing`, `ilektrologeio`, `elastika`, `plyntirio`, `fanopoieio`. Business slugs must never equal a type slug.
SEO on public pages: server-rendered, title + description per page, LocalBusiness JSON-LD on business pages, `sitemap.xml` built from active businesses and type/area pages, canonical URLs.

## Driver
`/garage`, `/garage/new`, `/garage/[car]`, `/garage/[car]/edit`, `/rantevou`, `/eidopoiiseis`, `/logariasmos`

## Business
`/epixeirisi`, `/epixeirisi/rantevou` (`?katastasi=nea`), `/epixeirisi/stoixeia`, `/epixeirisi/fotografies`, `/epixeirisi/ypiresies`, `/epixeirisi/orario`, `/epixeirisi/prosfores`, `/epixeirisi/pelates`, `/epixeirisi/pelates/[customer]`, `/epixeirisi/oximata/[car]`, `/epixeirisi/odigos`; shared `/eidopoiiseis`, `/logariasmos`

## Admin
`/diaxeirisi`, `/diaxeirisi/xristes` (`?rolos=odigos&q=`), `/diaxeirisi/xristes/[user]`, `/diaxeirisi/oximata` (`?lixi=nai&q=`), `/diaxeirisi/oximata/[car]`, `/diaxeirisi/epixeiriseis`
