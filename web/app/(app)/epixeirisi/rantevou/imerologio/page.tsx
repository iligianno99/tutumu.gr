import type { Metadata } from "next";
import BackLink from "@/components/BackLink";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getMyBusiness } from "@/lib/business";
import { createClient } from "@/lib/supabase/server";
import { whenText } from "@/lib/bookings";
import { SITE } from "@/lib/site";
import Icon from "@/components/Icon";
import CopyLink from "@/components/CopyLink";
import Notice from "@/components/Notice";
import Pending from "@/components/Pending";
import { resetIcal } from "../../actions";
import "../../../garage.css";
import "../../biz.css";

export const metadata: Metadata = { title: "Σύνδεση με το ημερολόγιό σου", robots: { index: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const me = await requireRole("business");
  const [data, sp] = await Promise.all([getMyBusiness(me.id), searchParams]);
  if (!data) redirect("/epixeirisi");
  const supabase = await createClient();
  const [{ data: token }, { data: st }] = await Promise.all([supabase.rpc("my_ical_token", { p_reset: false }), supabase.rpc("my_ical_status")]);
  const url = `${SITE}/api/ical/${token}.ics`;
  const webcal = url.replace(/^https?:/, "webcal:");
  const google = `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`;
  const outlook = `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(url)}&name=${encodeURIComponent(`Tutumu · ${data.biz.name}`)}`;
  const last = (st as { last_fetch_at: string | null }[] | null)?.[0]?.last_fetch_at;

  return (
    <>
      <BackLink href="/epixeirisi/rantevou?katastasi=imerologio" label="Ραντεβού" />
      <h1>Σύνδεση με το ημερολόγιό σου</h1>
      <p className="lead">Τα ραντεβού του Tutumu εμφανίζονται μόνα τους στο ημερολόγιο του κινητού σου, στο Google Calendar, στο ημερολόγιο του iPhone ή στο Outlook. Το στήνεις μία φορά.</p>
      {sp.ok === "neo" && <p className="toast-msg">Έφτιαξες νέο σύνδεσμο. Ο παλιός δεν δουλεύει πια: πρόσθεσε τον νέο στο ημερολόγιό σου.</p>}
      <Notice error={sp.error} />

      <section className="c-sec">
        <h2><Icon n="link" s={20} /> 1. Ο σύνδεσμός σου</h2>
        <p className="meta">Είναι μόνο δικός σου. Όποιος τον έχει βλέπει τα ραντεβού σου (ώρες, πελάτες, τηλέφωνα), οπότε μην τον δημοσιεύεις.</p>
        <CopyLink url={url} label="Σύνδεσμος ημερολογίου" />
        <p className="meta">{last ? <><Icon n="check" s={15} /> Το ημερολόγιό σου τον διάβασε τελευταία φορά: {whenText(last)}</> : <><Icon n="info" s={15} /> Δεν έχει συνδεθεί ακόμα κάποιο ημερολόγιο.</>}</p>
      </section>

      <section className="c-sec">
        <h2><Icon n="cal" s={20} /> 2. Πρόσθεσέ τον στο ημερολόγιό σου</h2>
        <details className="ical-how" open>
          <summary><Icon n="google" s={18} /> Google Calendar (Android ή υπολογιστής)</summary>
          <p><a className="btn sm" href={google} target="_blank" rel="noopener"><Icon n="plus" s={16} /> Άνοιξε στο Google Calendar</a></p>
          <ol>
            <li>Πάτα το κουμπί και πάτα «Προσθήκη». Αν δεν ανοίξει, συνέχισε με τα επόμενα βήματα.</li>
            <li>Από υπολογιστή, άνοιξε το <b>calendar.google.com</b>.</li>
            <li>Αριστερά, στα «Άλλα ημερολόγια», πάτα <b>+</b> και μετά <b>«Από διεύθυνση URL»</b>.</li>
            <li>Κάνε επικόλληση τον σύνδεσμο από το βήμα 1 και πάτα <b>«Προσθήκη ημερολογίου»</b>.</li>
            <li>Στο κινητό εμφανίζεται μόνο του, στον ίδιο λογαριασμό Google. Αν δεν φαίνεται, άνοιξε το Google Calendar → Ρυθμίσεις → «Tutumu» → «Συγχρονισμός».</li>
          </ol>
        </details>
        <details className="ical-how">
          <summary><Icon n="phone" s={18} /> iPhone / iPad (Ημερολόγιο της Apple)</summary>
          <p><a className="btn sm" href={webcal}><Icon n="plus" s={16} /> Άνοιξε στο iPhone</a></p>
          <ol>
            <li>Από το iPhone πάτα το κουμπί και μετά <b>«Εγγραφή»</b> και <b>«Προσθήκη»</b>.</li>
            <li>Αλλιώς: Ρυθμίσεις → Ημερολόγιο → Λογαριασμοί → Προσθήκη λογαριασμού → Άλλο → <b>«Προσθήκη συνδρομητικού ημερολογίου»</b>.</li>
            <li>Κάνε επικόλληση τον σύνδεσμο από το βήμα 1 και πάτα «Επόμενο» και «Αποθήκευση».</li>
            <li>Για πιο συχνή ενημέρωση: Ρυθμίσεις → Ημερολόγιο → Λογαριασμοί → «Λήψη νέων δεδομένων» → «Κάθε 15 λεπτά» ή «Κάθε ώρα».</li>
          </ol>
        </details>
        <details className="ical-how">
          <summary><Icon n="mail" s={18} /> Outlook</summary>
          <p><a className="btn sm" href={outlook} target="_blank" rel="noopener"><Icon n="plus" s={16} /> Άνοιξε στο Outlook</a></p>
          <ol>
            <li>Πάτα το κουμπί και μετά «Εισαγωγή».</li>
            <li>Αλλιώς: Outlook → Ημερολόγιο → «Προσθήκη ημερολογίου» → <b>«Εγγραφή από το web»</b>, επικόλληση του συνδέσμου, «Εισαγωγή».</li>
          </ol>
        </details>
      </section>

      <section className="c-sec">
        <h2><Icon n="info" s={20} /> Πώς λειτουργεί</h2>
        <ul className="ical-list">
          <li><Icon n="redo" s={18} /><span><b>Ενημερώνεται μόνο του.</b> Νέο ραντεβού, αλλαγή ώρας ή ακύρωση περνάει στο ημερολόγιό σου στον επόμενο έλεγχο: το iPhone ελέγχει κάθε 15 λεπτά έως 1 ώρα, το Google κάθε λίγες ώρες (δεν το ρυθμίζουμε εμείς). Για ό,τι είναι επείγον, η ειδοποίηση του Tutumu έρχεται αμέσως.</span></li>
          <li><Icon n="cal" s={18} /><span><b>Τι βλέπεις:</b> υπηρεσία και πελάτη στον τίτλο. Στις λεπτομέρειες: όχημα, τηλέφωνο, διεύθυνση (για δουλειά στον χώρο του πελάτη) και σημείωση. Τα αιτήματα που δεν έχεις επιβεβαιώσει γράφουν «⏳ Αίτημα». Τα ακυρωμένα φεύγουν.</span></li>
          <li><Icon n="eye" s={18} /><span><b>Μόνο για ανάγνωση.</b> Επιβεβαίωση, αλλαγή ώρας και ακύρωση γίνονται στο Tutumu, για να ενημερωθεί και ο πελάτης. Ό,τι αλλάξεις μέσα στο Google ή στο iPhone δεν περνάει πίσω.</span></li>
          <li><Icon n="history" s={18} /><span><b>Ποια ραντεβού:</b> των τελευταίων 60 ημερών και όλα τα επόμενα για έναν χρόνο.</span></li>
          <li><Icon n="users" s={18} /><span><b>Και για τον συνεργάτη σου:</b> δώσε τον σύνδεσμο σε όποιον θέλεις να βλέπει το πρόγραμμα, να τον βάλει στο δικό του ημερολόγιο.</span></li>
        </ul>
      </section>

      <section className="c-sec">
        <h2><Icon n="shield" s={20} /> Χάθηκε ή τον έδωσες σε λάθος άτομο;</h2>
        <p className="meta">Φτιάξε νέο σύνδεσμο. Ο παλιός σταματά αμέσως να δείχνει ραντεβού και πρέπει να προσθέσεις τον νέο στα ημερολόγιά σου.</p>
        <form action={resetIcal}><Pending /><button className="btn sm no"><Icon n="redo" s={16} /> Νέος σύνδεσμος</button></form>
      </section>
    </>
  );
}
