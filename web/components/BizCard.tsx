import Link from "next/link";
import Icon from "@/components/Icon";
import Stars from "@/components/Stars";
import { bizImg, hoursText, openNow, typeByName, type Business } from "@/lib/biz";

export type CardBiz = Pick<Business, "id" | "slug" | "name" | "types" | "brands" | "description" | "area" | "address" | "lat" | "lng" | "logo_path" | "cover_path" | "color" | "open_days" | "open_time" | "close_time" | "week_hours"> & { rating?: number; review_count?: number } & { closed_dates?: string[]; services?: number };

// A business in the directory: cover, logo, name, type, area, hours.
export default function BizCard({ b }: { b: CardBiz }) {
  const open = openNow({ ...b, closed_dates: b.closed_dates ?? [] });
  return (
    <Link href={`/epixeiriseis/${b.slug}`} className="bcard">
      <div className="bcard-pic" style={{ background: b.color }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- public storage URL */}
        {b.cover_path ? <img src={bizImg(b.cover_path)} alt="" loading="lazy" /> : <Icon n={(typeByName(b.types[0])?.icon ?? "store") as "store"} s={40} />}
        {b.logo_path && (
          // eslint-disable-next-line @next/next/no-img-element -- public storage URL
          <img className="bcard-logo" src={bizImg(b.logo_path)} alt="" loading="lazy" />
        )}
      </div>
      <div className="bcard-b">
        <h3>{b.name}</h3>
        <p className="meta">{b.types.join(" · ")}</p>
        {(b.review_count ?? 0) > 0 ? <Stars value={Number(b.rating)} count={b.review_count} s={14} /> : <p className="bcard-m meta">Χωρίς κριτικές ακόμα</p>}
        <p className="bcard-m"><Icon n="pin" s={14} /><span>{b.area || b.address}</span></p>
        <p className="bcard-m"><span className={open ? "dot-open" : "dot-closed"} /><span>{open ? "Ανοιχτά τώρα" : "Κλειστά τώρα"} · {hoursText(b)}</span></p>
        {b.brands.length > 0 && <p className="bcard-m meta">{b.brands.slice(0, 3).join(", ")}{b.brands.length > 3 ? ` +${b.brands.length - 3}` : ""}</p>}
      </div>
    </Link>
  );
}
