import { useState } from "react";
import DictionaryBrowser, { type Selection } from "./DictionaryBrowser";
import EntryReview from "./EntryReview";
import QuickTranslate from "./QuickTranslate";

export default function Home({ visible }: { visible: boolean }) {
  const [selected, setSelected] = useState<Selection | null>(null);

  return (
    <div
      className={`flex flex-col ${
        visible ? "relative min-h-0 flex-1" : "invisible absolute inset-0"
      }`}
    >
      {selected && <EntryReview {...selected} onClose={() => {
        setSelected(null)
        speechSynthesis.cancel()
      }} />}

      <div
        className={`flex flex-col gap-4 overflow-y-scroll scroll-glass px-4 pb-2 pt-1 ${
          selected ? "invisible absolute inset-0" : "min-h-0 flex-1"
        }`}
      >
        <QuickTranslate />
        <DictionaryBrowser onSelect={setSelected} />
      </div>
    </div>
  );
}