import { useState } from "react";
import {
  useDictionaries,
  useDueEntries,
  useRecommended,
  useSections,
  type QueueEntry,
} from "@/services/dictionaries/api";
import DictionarySelect from "./DictionarySelect";
import EntryGrid from "./EntryGrid";

const LEGEND = [
  ["New", "bg-green-400"],
  ["Due soon", "bg-yellow-300"],
  ["Overdue", "bg-red-500"],
];

const button =
  "min-h-11 cursor-pointer rounded-xl border text-sm text-cyan-50 transition-colors " +
  "focus-visible:outline-2 focus-visible:outline-cyan-300/60 disabled:cursor-default disabled:opacity-40";

export default function DictionaryBrowser({
  onStart,
}: {
  onStart: (queue: QueueEntry[]) => void;
}) {
  const [Dictionary, setDictionary] = useState<number | null>(null);
  const [Section, setSection] = useState<number | null>(null);

  const dictionaries = useDictionaries();
  const dictionary =
    dictionaries.data?.find((d) => d.id === Dictionary) ?? dictionaries.data?.[0];
  const sections = useSections(dictionary?.id ?? null);
  const section = sections.data?.find((s) => s.id === Section) ?? sections.data?.[0];

  const { data: due = [] } = useDueEntries(dictionary?.id ?? null);
  const { data: recommended = [] } = useRecommended(dictionary?.id ?? null);
  const overdue = due.filter((e) => e.status === "overdue").length;

  if (dictionaries.isPending) {
    return <p role="status" className="text-xs text-white/40">Loading dictionaries…</p>;
  }
  if (!dictionary) {
    return (
      <p role={dictionaries.isError ? "alert" : undefined} className="text-xs text-white/40">
        {dictionaries.isError ? "Couldn't load dictionaries." : "No dictionaries installed."}
      </p>
    );
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-3">
      <header className="flex items-center justify-between mb-2">
        <h1 className="text-2xl font-semibold text-white">Dictionaries</h1>
        <DictionarySelect
          dictionaries={dictionaries.data ?? []}
          value={dictionary.id}
          onChange={setDictionary}
        />
      </header>

      {sections.isError && (
        <p role="alert" className="text-xs text-red-200">Couldn't load sections.</p>
      )}

      <div className="flex shrink-0 flex-wrap gap-2">
        {sections.data?.map((s) => {
          const selected = s.id === section?.id;
          const percent = s.total ? (s.tracked / s.total) * 100 : 0;
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={selected}
              aria-label={`${s.title}, ${s.tracked} of ${s.total} done`}
              onClick={() => setSection(s.id)}
              className={`${button} text-xs flex flex-col justify-center gap-1.5 whitespace-nowrap px-4 ${
                selected ? "border-cyan-400/60 bg-cyan-400/20" : "border-white/10 bg-white/4 hover:bg-white/8"
              }`}
            >
              {s.title}
              <span className="block h-0.5 w-full overflow-hidden rounded-full bg-white/10">
                <span className="block h-full bg-cyan-400" style={{ width: `${percent}%` }} />
              </span>
            </button>
          );
        })}
      </div>

      {section && (
        <>
          <p className="text-xs text-white/50">
            {section.tracked} of {section.total} covered
          </p>
          <div key={section.id} className="min-h-16 flex-1">
            <EntryGrid
              sectionId={section.id}
              onSelect={(entry) =>
                onStart([
                  { ...entry, sourceLang: dictionary.sourceLang, targetLang: dictionary.targetLang },
                ])
              }
            />
          </div>
        </>
      )}

      <ul className="flex gap-4 text-xs text-white/50">
        {LEGEND.map(([label, colour]) => (
          <li key={label} className="flex items-center gap-1.5">
            <span className={`size-2 rounded-full ${colour}`} aria-hidden />
            {label}
          </li>
        ))}
      </ul>

      <div className="mt-auto grid shrink-0 grid-cols-[2fr_1fr] gap-2">
        <button
          type="button"
          className={`${button} border-cyan-400/60 bg-cyan-400/20 hover:bg-cyan-400/30`}
          disabled={due.length === 0}
          onClick={() => onStart(due)}
        >
          Review ({due.length})
          {overdue > 0 && <span className="text-red-300"> · {overdue} overdue</span>}
        </button>
        <button
          type="button"
          className={`${button} border-white/10 bg-white/4 hover:bg-white/8`}
          disabled={recommended.length === 0}
          onClick={() => onStart(recommended)}
        >
          Learn ({recommended.length})
        </button>
      </div>
    </section>
  );
}