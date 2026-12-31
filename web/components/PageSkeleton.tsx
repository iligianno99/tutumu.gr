// Shown at once while a signed-in page loads (loading.tsx of the heavy sections): a title, a row of tiles and two cards.
export default function PageSkeleton() {
  return (
    <div className="skel" aria-busy="true" aria-label="Φόρτωση">
      <i className="sk-t" />
      <div className="sk-row"><i /><i /><i /><i /></div>
      <i className="sk-card" />
      <i className="sk-card short" />
    </div>
  );
}
