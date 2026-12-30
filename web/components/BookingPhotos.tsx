import Icon from "@/components/Icon";
import type { BookingPhoto } from "@/lib/bookingPhotos";

// Thumbnails of a booking's photos (tap opens the full photo). With `remove` (the driver, open booking) each gets a delete button.
export default function BookingPhotos({ photos, bookingId, remove }: { photos?: BookingPhoto[]; bookingId?: string; remove?: (form: FormData) => Promise<void> }) {
  if (!photos?.length) return null;
  return (
    <div className="bp-row" aria-label="Φωτογραφίες του οδηγού">
      {photos.map((p) => (
        <span key={p.id} className="bp-ph">
          <a href={p.url} target="_blank" rel="noopener">
            {/* eslint-disable-next-line @next/next/no-img-element -- signed URL from private storage */}
            <img src={p.url} alt="Φωτογραφία" loading="lazy" />
          </a>
          {remove && bookingId && (
            <form action={remove}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="booking" value={bookingId} />
              <button className="bp-x" aria-label="Αφαίρεση φωτογραφίας"><Icon n="trash" s={14} /></button></form>
          )}
        </span>
      ))}
    </div>
  );
}
