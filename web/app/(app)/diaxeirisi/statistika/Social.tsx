import Icon from "@/components/Icon";
import { fmtDate } from "@/lib/cars";
import { loadSocial, type SocialData, type SocialPost, type SocialErr } from "@/lib/metaSocial";

// «Social» (owner 01/01/2027): organic Facebook and Instagram posts from the Graph API (lib/metaSocial.ts) next to
// what each one brought to the site (visits and sign-ups of its utm_campaign in the chosen period).
type Camp = Record<string, { n: number; conv: number }>;

const num = (n: number | null) => (n == null ? "—" : new Intl.NumberFormat("el-GR", { notation: n >= 10000 ? "compact" : "standard" }).format(n));
const eng = (p: SocialPost) => p.likes + p.comments + p.shares + (p.saved ?? 0);
const avg = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
const athens = (iso: string) => new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Europe/Athens" });

function hint(e: SocialErr) {
  if (e.code === 190) return "Το token έληξε ή ακυρώθηκε: φτιάξε νέο (βήματα παρακάτω).";
  if (e.code === 10 || e.code === 200 || /permission/i.test(e.msg)) return "Λείπει δικαίωμα από το token: δες ποια χρειάζονται παρακάτω.";
  if (e.code === 100) return "Η Meta δεν δέχεται κάποιο μέτρο: δείχνουμε ό,τι δίνει.";
  return "";
}

function Setup({ has }: { has: "insights" | "page" | null }) {
  return (
    <details className="ads-tech" open={!has}>
      <summary><Icon n="wrench" s={16} /> Τεχνικές ρυθμίσεις <small>{has === "insights" ? "token: META_INSIGHTS_TOKEN" : has === "page" ? "token: META_PAGE_TOKEN" : "δεν έχει στηθεί"}</small></summary>
      <ol className="soc-steps">
        <li>Στο <b>business.facebook.com/settings</b> → Χρήστες → <b>Χρήστες συστήματος</b> → «Προσθήκη»: όνομα «Tutumu Insights», ρόλος Υπάλληλος.</li>
        <li>«Ανάθεση στοιχείων»: η <b>Σελίδα Tutumu.gr</b> (δικαίωμα Insights / Περιεχόμενο), ο λογαριασμός <b>Instagram tutumu.gr</b> και η <b>εφαρμογή tutumu.gr</b>.</li>
        <li>«Δημιουργία token»: εφαρμογή tutumu.gr, λήξη <b>Ποτέ</b>, δικαιώματα <code>pages_show_list</code>, <code>pages_read_engagement</code>, <code>read_insights</code>, <code>instagram_basic</code>, <code>instagram_manage_insights</code>, <code>business_management</code>.</li>
        <li>Στο Vercel → Settings → Environment Variables: νέα μεταβλητή <code>META_INSIGHTS_TOKEN</code> (Production) με το token, μετά <b>Redeploy</b>.</li>
      </ol>
      <p className="meta">Μόνο ανάγνωση: το site δεν δημοσιεύει και δεν αλλάζει τίποτα στη Meta. Τα νούμερα ανανεώνονται κάθε 30 λεπτά. Τα stories δεν φαίνονται: η Meta τα δίνει μόνο για 24 ώρες.</p>
    </details>
  );
}

export default async function Social({ camp }: { camp: Camp }) {
  return <SocialView d={await loadSocial()} camp={camp} />;
}

export function SocialView({ d, camp }: { d: SocialData; camp: Camp }) {
  const fb = d.posts.filter((p) => p.net === "fb"), ig = d.posts.filter((p) => p.net === "ig");
  const kinds = Object.values(d.posts.reduce<Record<string, { k: string; net: "fb" | "ig"; ps: SocialPost[] }>>((a, p) => {
    const f = p.kind === "Reel" ? "Reel" : "Post", key = `${p.net}:${f}`; (a[key] ??= { k: f, net: p.net, ps: [] }).ps.push(p); return a;
  }, {})).map((g) => ({ ...g, reach: avg(g.ps.map((p) => p.reach)), eng: avg(g.ps.map(eng)) })).sort((a, b) => (b.reach ?? -1) - (a.reach ?? -1));
  const list = (ps: SocialPost[]) => <ul className="soc-list">{ps.map((p) => {
            const c = p.campaign ? camp[p.campaign] : undefined;
            return (
              <li key={p.id}>
                {p.img ? <img src={p.img} alt="" loading="lazy" referrerPolicy="no-referrer" className="soc-img" /> : <span className="soc-img soc-noimg"><Icon n={p.net === "fb" ? "facebook" : "instagram"} s={22} /></span>}
                <div className="soc-b">
                  <div className="soc-t"><b className={`soc-pill soc-${p.net}`}><Icon n={p.net === "fb" ? "facebook" : "instagram"} s={14} /> {p.net === "fb" ? "Facebook" : "Instagram"} · {p.kind === "Reel" ? "Reel" : "Post"}</b> <span>{fmtDate(athens(p.at))}{p.kind !== "Reel" ? ` · ${p.kind}` : ""}</span>{p.url ? <a href={p.url} target="_blank" rel="noopener noreferrer"><Icon n="link" s={12} /> Άνοιγμα</a> : null}</div>
                  <p className="soc-x">{p.text.split("\n")[0].slice(0, 110) || "Χωρίς κείμενο"}</p>
                </div>
                <div className="ads-f soc-f">
                  <span><b>{num(p.views ?? p.reach)}</b><small><Icon n="eye" s={12} /> προβολές</small></span>
                  <span><b>{num(eng(p))}</b><small><Icon n="star" s={12} /> αντιδράσεις</small></span>
                  <span><b>{p.net === "fb" ? num(p.clicks) : num(p.saved)}</b><small><Icon n={p.net === "fb" ? "arrow" : "book"} s={12} /> {p.net === "fb" ? "κλικ" : "αποθηκεύσεις"}</small></span>
                  <span><b>{c ? num(c.n) : "—"}</b><small><Icon n="globe" s={12} /> επισκέψεις</small></span>
                  <span><b>{c ? num(c.conv) : "—"}</b><small><Icon n="userplus" s={12} /> εγγραφές</small></span>
                </div>
                {p.campaign ? <small className="soc-c">utm_campaign: {p.campaign}</small> : null}
              </li>);
          })}</ul>;
  const best = [...d.posts].filter((p) => p.reach != null).sort((a, b) => (b.reach ?? 0) - (a.reach ?? 0))[0];

  return (
    <section className="panel soc">
      <h2>Social</h2>
      <p className="meta">Οι τελευταίες 20 αναρτήσεις της Σελίδας Facebook και του Instagram, με προσέγγιση και αντιδράσεις από τη Meta, και δίπλα τι έφερε η καθεμία στο site (επισκέψεις και εγγραφές της καμπάνιας του link της, στην περίοδο που διάλεξες).</p>
      {!d.token ? <Setup has={null} /> : (<>
        {d.errors.length ? <ul className="soc-err">{d.errors.map((e) => <li key={e.part}><Icon n="alert" s={16} /><span><b>{e.part}:</b> {hint(e) || e.msg}<small>{e.msg}</small></span></li>)}</ul> : null}
        {d.page ? (<>
          <div className="ads-sum soc-sum">
            <div><b>{num(d.page.followers)}</b><small><Icon n="facebook" s={14} /> ακόλουθοι Facebook</small></div>
            <div><b>{d.ig ? num(d.ig.followers) : "—"}</b><small><Icon n="instagram" s={14} /> ακόλουθοι Instagram</small></div>
            <div><b>{num(avg(fb.map((p) => p.reach)))}</b><small><Icon n="eye" s={14} /> μέση προσέγγιση Facebook</small></div>
            <div><b>{num(avg(ig.map((p) => p.reach)))}</b><small><Icon n="eye" s={14} /> μέση προσέγγιση Instagram</small></div>
          </div>
          {best ? <p className="meta soc-best"><Icon n="trophy" s={16} /><span>Καλύτερη ανάρτηση: <b>{best.text.split("\n")[0].slice(0, 70) || best.kind}</b> ({best.net === "fb" ? "Facebook" : "Instagram"}, προσέγγιση {num(best.reach)}).</span></p> : null}
          {kinds.length ? (<>
            <h3 className="soc-h"><Icon n="chart" s={16} /> Ποιο μέσο πάει καλύτερα</h3>
            <ul className="soc-kinds">{kinds.map((k) => (
              <li key={`${k.net}${k.k}`}>
                <b className={`soc-pill soc-${k.net}`}><Icon n={k.net === "fb" ? "facebook" : "instagram"} s={14} /> {k.net === "fb" ? "Facebook" : "Instagram"} · {k.k}</b>
                <small className="soc-kc"><Icon n="note" s={12} /> {k.ps.length} {k.ps.length === 1 ? "ανάρτηση" : "αναρτήσεις"}</small>
                <div className="soc-kv"><span><b>{num(k.reach)}</b><small><Icon n="eye" s={12} /> μέση προσέγγιση</small></span><span><b>{num(k.eng)}</b><small><Icon n="star" s={12} /> μέσες αντιδράσεις</small></span></div>
              </li>))}
            </ul>
          </>) : null}
          <h3 className="soc-h"><Icon n="list" s={16} /> Αναρτήσεις</h3>
          {d.posts.length ? <>{list(d.posts.slice(0, 3))}{d.posts.length > 3 ? <details className="ads-tech soc-more"><summary><Icon n="chevron" s={16} /> Όλες οι αναρτήσεις <small>άλλες {d.posts.length - 3}</small></summary>{list(d.posts.slice(3))}</details> : null}</> : <p className="meta">Δεν βρέθηκαν αναρτήσεις.</p>}
        </>) : null}
        <Setup has={d.token} />
      </>)}
    </section>
  );
}
