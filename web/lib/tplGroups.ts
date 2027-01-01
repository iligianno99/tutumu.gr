import type { IconName } from "@/components/Icon";

/** Groups and send times of the automatic messages for the admin list «Μηνύματα → Κείμενα» (owner, 30/12/2026).
 *  `when` is a short chip; `timed` = sent by a daily job on a schedule, otherwise right away when something happens.
 *  Keep in step with the cron jobs (send_reminders, booking_reminders, nudge_no_car, send_welcome_series, send_biz_welcome…). */
export type TplGroup = { key: string; title: string; icon: IconName };

export const TPL_GROUPS: Record<string, TplGroup[]> = {
  driver: [
    { key: "nocar", title: "Νέος οδηγός χωρίς αυτοκίνητο", icon: "userplus" },
    { key: "welcome", title: "Νέος οδηγός με αυτοκίνητο", icon: "car" },
    { key: "dues", title: "Λήξεις και υπενθυμίσεις", icon: "bell" },
    { key: "booking", title: "Ραντεβού", icon: "cal" },
    { key: "jobs", title: "Βιβλίο service", icon: "book" },
    { key: "parking", title: "Πάρκινγκ", icon: "parking" },
  ],
  business: [
    { key: "welcome", title: "Καλωσόρισμα νέας επιχείρησης", icon: "userplus" },
    { key: "page", title: "Σελίδα και έγκριση", icon: "store" },
    { key: "booking", title: "Ραντεβού", icon: "cal" },
    { key: "customers", title: "Πελάτες και κριτικές", icon: "users" },
  ],
  customer: [
    { key: "invite", title: "Πρόσκληση", icon: "mail" },
    { key: "booking", title: "Ραντεβού", icon: "cal" },
  ],
  admin: [{ key: "signup", title: "Νέες εγγραφές", icon: "userplus" }],
};

const NOW = "Αμέσως";
export const TPL_WHEN: Record<string, { g: string; when: string; timed?: boolean }> = {
  no_car_1: { g: "nocar", when: "1 μέρα μετά την εγγραφή", timed: true },
  no_car_2: { g: "nocar", when: "4 μέρες μετά την εγγραφή", timed: true },
  welcome_dates: { g: "welcome", when: "2 μέρες μετά την εγγραφή", timed: true },
  welcome_job: { g: "welcome", when: "5 μέρες μετά την εγγραφή", timed: true },
  welcome_km: { g: "welcome", when: "9 μέρες μετά την εγγραφή", timed: true },
  welcome_more: { g: "welcome", when: "14 μέρες μετά την εγγραφή", timed: true },
  welcome_fuel: { g: "welcome", when: "21 μέρες μετά την εγγραφή", timed: true },
  due_reminder: { g: "dues", when: "30 και 7 μέρες πριν, και τη μέρα της λήξης", timed: true },
  service_km: { g: "dues", when: "1.000 km πριν το service", timed: true },
  booking_requested: { g: "booking", when: NOW },
  booking_by_business: { g: "booking", when: NOW },
  booking_approved: { g: "booking", when: NOW },
  booking_moved: { g: "booking", when: NOW },
  booking_cancelled: { g: "booking", when: NOW },
  booking_cancelled_self: { g: "booking", when: NOW },
  booking_tomorrow: { g: "booking", when: "1 μέρα πριν το ραντεβού (απόγευμα)", timed: true },
  booking_ready: { g: "booking", when: NOW },
  booking_no_show: { g: "booking", when: NOW },
  job_done: { g: "jobs", when: NOW },
  job_added: { g: "jobs", when: NOW },
  parking_ending: { g: "parking", when: "~15 λεπτά πριν λήξει η στάθμευση", timed: true },
  bizwelcome_page: { g: "welcome", when: "2 μέρες μετά την εγγραφή", timed: true },
  bizwelcome_organize: { g: "welcome", when: "5 μέρες μετά την εγγραφή", timed: true },
  bizwelcome_needs: { g: "welcome", when: "7 μέρες μετά την εγγραφή", timed: true },
  bizwelcome_back: { g: "welcome", when: "10 μέρες μετά την εγγραφή", timed: true },
  business_approved: { g: "page", when: NOW },
  business_rejected: { g: "page", when: NOW },
  booking_request_business: { g: "booking", when: NOW },
  booking_by_business_biz: { g: "booking", when: NOW },
  booking_moved_biz: { g: "booking", when: NOW },
  booking_cancelled_driver: { g: "booking", when: NOW },
  review_new: { g: "customers", when: NOW },
  invite_claimed: { g: "customers", when: NOW },
  job_rejected: { g: "customers", when: NOW },
  invite: { g: "invite", when: NOW },
  booking_tomorrow_guest: { g: "booking", when: "1 μέρα πριν το ραντεβού (απόγευμα)", timed: true },
  booking_ready_guest: { g: "booking", when: NOW },
  admin_new_driver: { g: "signup", when: NOW },
  admin_new_business: { g: "signup", when: NOW },
};
