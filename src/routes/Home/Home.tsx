import { useState } from "react";
import ReviewSession from "./ReviewSession";
import QuickTranslate from "./QuickTranslate";
import { QueueEntry } from "@/services/dictionaries/api";

export default function Home({ visible }: { visible: boolean }) {
  const [queue, setQueue] = useState<QueueEntry[] | null>(null);

  return (
    <div
      className={`flex flex-col ${
        visible ? "relative min-h-0 flex-1" : "invisible absolute inset-0"
      }`}
    >
      {queue && <ReviewSession items={queue} onClose={() => setQueue(null)} />}

      <div
        className={`flex flex-col gap-4 overflow-y-scroll scroll-glass px-5 pb-2 pt-1 ${
          queue ? "invisible absolute inset-0" : "min-h-0 flex-1"
        }`}
      >
        <QuickTranslate />
      </div>
    </div>
  );
}