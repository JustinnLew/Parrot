import { useState } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

import DictionarySelect from "./DictionarySelect";
import EntryGrid from "./EntryGrid";
import { QueueEntry, useDictionaries, useDueEntries, useRecommended, useSections } from "@/services/dictionaries/api";

const studyButton =
  "cursor-pointer rounded-xl border border-cyan-400/40 bg-cyan-500/15 py-2 text-sm text-cyan-100 " +
  "transition-colors hover:bg-cyan-500/30 focus-visible:outline-2 focus-visible:outline-cyan-300/60 " +
  "disabled:cursor-default disabled:opacity-40 disabled:hover:bg-cyan-500/15";

export default function DictionaryBrowser({
  onStart,
}: {
  onStart: (queue: QueueEntry[]) => void;
}) {
  const [dictionaryId, setDictionaryId] = useState<number | null>(null);
  const dictionaries = useDictionaries();
  const sections = useSections(dictionaryId);
  const { data: due = [] } = useDueEntries(dictionaryId);
  const { data: recommended = [] } = useRecommended(dictionaryId);

  if (dictionaries.isPending) {
    return <p role="status" className="text-xs text-white/40">Loading dictionaries…</p>;
  }
  if (dictionaries.isError) {
    return <p role="alert" className="text-xs text-red-200">Couldn't load dictionaries.</p>;
  }
  if (dictionaries.data.length === 0) {
    return <p className="text-xs text-white/40">No dictionaries installed.</p>;
  }

  const dictionary = dictionaries.data.find((d) => d.id === dictionaryId);

  return (
    <section className="flex shrink-0 flex-col gap-2">
      <DictionarySelect
        dictionaries={dictionaries.data}
        value={dictionaryId}
        onChange={setDictionaryId}
      />

      {dictionaryId !== null && (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className={studyButton}
            disabled={due.length === 0}
            onClick={() => onStart(due)}
          >
            Review ({due.length})
          </button>
          <button
            type="button"
            className={studyButton}
            disabled={recommended.length === 0}
            onClick={() => onStart(recommended)}
          >
            Learn ({recommended.length})
          </button>
        </div>
      )}

      {dictionaryId !== null && sections.isPending && (
        <p role="status" className="text-xs text-white/40">Loading sections…</p>
      )}
      {sections.isError && (
        <p role="alert" className="text-xs text-red-200">Couldn't load sections.</p>
      )}

      {sections.data && (
        // Keyed so switching dictionary closes any open section.
        <Accordion key={dictionaryId} className="flex flex-col gap-2">
          {sections.data.map((s) => (
            <AccordionItem
              key={s.id}
              value={String(s.id)}
              className="rounded-xl border border-white/10 bg-white/3 px-3 last:border-b"
            >
              <AccordionTrigger className="cursor-pointer py-3 text-sm text-cyan-100 hover:no-underline">
                {s.title}
              </AccordionTrigger>
              <AccordionContent>
                <EntryGrid
                  sectionId={s.id}
                  onSelect={(entry) =>
                    dictionary &&
                    onStart([
                      {
                        ...entry,
                        sourceLang: dictionary.sourceLang,
                        targetLang: dictionary.targetLang,
                      },
                    ])
                  }
                />
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}
    </section>
  );
}