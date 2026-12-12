export default function GlobalLoading() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4">
        <div className="h-5 w-48 rounded-md bg-[var(--muted)]" />
        <div className="mt-3 h-10 w-full rounded-xl bg-[var(--muted)]" />
        <div className="mt-3 flex flex-wrap gap-2">
          <div className="h-7 w-20 rounded-lg bg-[var(--muted)]" />
          <div className="h-7 w-24 rounded-lg bg-[var(--muted)]" />
          <div className="h-7 w-20 rounded-lg bg-[var(--muted)]" />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-4 space-y-2.5"
          >
            <div className="flex gap-2">
              <div className="h-5 w-16 rounded-full bg-[var(--muted)]" />
              <div className="h-5 w-20 rounded-full bg-[var(--muted)]" />
            </div>
            <div className="h-4 w-5/6 rounded bg-[var(--muted)]" />
            <div className="h-3 w-2/3 rounded bg-[var(--muted)]" />
          </div>
        ))}
      </div>
    </div>
  );
}
