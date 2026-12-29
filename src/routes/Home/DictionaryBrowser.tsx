import { useState } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import DictionarySelect from "./DictionarySelect";
import EntryGrid from "./EntryGrid";
import { EntrySummary, useDictionaries, useSections } from "@/services/dictionaries/api";

export type Selection = { entry: EntrySummary; sourceLang: string; targetLang: string };

export default function DictionaryBrowser({
  onSelect,
}: {
  onSelect: (selection: Selection) => void;
}) {
  const [dictionaryId, setDictionaryId] = useState<number | null>(null);
  const dictionaries = useDictionaries();
  const sections = useSections(dictionaryId);

  if (dictionaries.isPending) {
    return <p role="status" className="text-xs text-white/40">Loading dictionaries…</p>;
  }
  if (dictionaries.isError) {
    return <p role="alert" className="text-xs text-red-200">Couldn’t load dictionaries.</p>;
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

      {dictionaryId !== null && sections.isPending && (
        <p role="status" className="text-xs text-white/40">Loading sections…</p>
      )}
      {sections.isError && (
        <p role="alert" className="text-xs text-red-200">Couldn’t load sections.</p>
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
                {/* Mounted only while open, so words load on first click. */}
                <EntryGrid
                  sectionId={s.id}
                  onSelect={(entry) =>
                    dictionary &&
                    onSelect({
                      entry,
                      sourceLang: dictionary.sourceLang,
                      targetLang: dictionary.targetLang,
                    })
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