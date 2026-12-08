export function PageLoader({ label = "Loading…" }: { label?: string }) {
  return <main className="app-loader" aria-live="polite" aria-busy="true"><span className="loader-spinner" /><p>{label}</p></main>;
}
