"use server";

import { requireRole } from "@/lib/auth";
import { allowedKinds, getBusy, getMyBusiness } from "@/lib/business";
import { JOB_KINDS } from "@/lib/cars";

/** Only what the «Νέα καταχώριση» popup needs, fetched when it opens (owner 31/12/2026). */
export async function newEntryData() {
  const me = await requireRole("business");
  const data = await getMyBusiness(me.id);
  if (!data || data.biz.status !== "active") return null;
  const [busy, allowed] = await Promise.all([getBusy(data.biz.id), allowedKinds(data.biz.types)]);
  const b = data.biz;
  return {
    hours: { open_days: b.open_days, open_time: b.open_time, close_time: b.close_time, week_hours: b.week_hours, closed_dates: b.closed_dates, capacity: b.capacity, booking_mode: b.booking_mode, booking_windows: b.booking_windows },
    services: data.services,
    kinds: JOB_KINDS.filter(([k]) => allowed.includes(k)),
    busy: busy.busy, now: busy.now,
  };
}
