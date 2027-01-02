import { EntryStatus, EntrySummary, useEntries } from "@/services/dictionaries/api";

const GRID =
  "grid h-full grid-flow-col auto-cols-[5rem] grid-rows-[repeat(auto-fill,3.5rem)] " +
  "content-start justify-start gap-2 overflow-x-auto p-0.5 pb-2 scroll-glass";

const STATUS: Record<EntryStatus, { border: string; text: string }> = {
  none:    { border: "border-white/10", text: "" },
  skip:    { border: "border-white/10 opacity-40", text: "skipped" },
  new:     { border: "border-green-400", text: "new" },
  soon:    { border: "border-yellow-300", text: "due soon" },
  overdue: { border: "border-red-500", text: "overdue" },
  later:   { border: "border-white/25", text: "due later" },
};

export default function EntryGrid({
  sectionId,
  onSelect,
}: {
  sectionId: number;
  onSelect: (entry: EntrySummary) => void;
}) {
  const { data: entries, isPending, isError, refetch } = useEntries(sectionId);

    console.log(entries)
  if (isPending) {
    return (
      <div role="status" className={GRID}>
        <span className="sr-only">Loading words…</span>
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i} className="h-14 animate-pulse rounded-lg bg-white/5 motion-reduce:animate-none" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div role="alert" className="flex items-center gap-3 text-xs text-red-200">
        Couldn't load these words.
        <button type="button" onClick={() => refetch()} className="cursor-pointer underline">
          Try again
        </button>
      </div>
    );
  }

  if (entries.length === 0) {
    return <p className="text-xs text-white/40">This section has no words.</p>;
  }

  return (
    <div className={GRID} onWheel={(e) => { e.currentTarget.scrollLeft += e.deltaY; }}>
      {entries.map((entry) => {
        const status = STATUS[entry.status];
        return (
          <button
            key={entry.id}
            type="button"
            title={entry.label}
            aria-label={status.text ? `${entry.label}, ${status.text}` : entry.label}
            onClick={() => onSelect(entry)}
            className={`h-14 cursor-pointer truncate rounded-lg border bg-white/3 px-1 text-md text-cyan-50
              transition-colors [content-visibility:auto] hover:bg-white/8
              focus-visible:outline-2 focus-visible:outline-cyan-300/60 ${status.border}`}
          >
            {entry.label}
          </button>
        );
      })}
    </div>
  );
}