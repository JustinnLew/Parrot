import { useState } from "react";
import type { QueueEntry } from "@/services/dictionaries/api";
import ReviewSession from "../Home/ReviewSession";
import DictionaryBrowser from "../Home/DictionaryBrowser";

export default function Learn({ visible }: { visible: boolean }) {
  const [queue, setQueue] = useState<QueueEntry[] | null>(null);

  return (
    <div
      className={`flex flex-col ${
        visible ? "relative min-h-0 flex-1" : "invisible absolute inset-0"
      }`}
    >
      {queue && <ReviewSession items={queue} onClose={() => setQueue(null)} />}

      <div
        className={`flex flex-col px-5 pb-4 pt-1 ${
          queue ? "invisible absolute inset-0" : "min-h-0 flex-1"
        }`}
      >
        <DictionaryBrowser onStart={setQueue} />
      </div>
    </div>
  );
}