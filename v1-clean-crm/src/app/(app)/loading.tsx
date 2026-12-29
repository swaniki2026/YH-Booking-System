export default function Loading() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-8 w-56" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-24 rounded-card" />)}
      </div>
      <div className="skeleton h-36 rounded-card" />
      <div className="skeleton h-64 rounded-card" />
    </div>
  );
}
