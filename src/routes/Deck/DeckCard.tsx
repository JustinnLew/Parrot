import { X } from "lucide-react";
import { compactTime, useClock } from "@/helpers/time";
import { Deck } from "@/services/decks/types";
import { memo } from "react";

function DeckCard({
  deck,
  onOpen,
  onDelete,
  selected = false,
}: {
  deck: Deck;
  onOpen?: () => void;
  onDelete?: (id: number) => void;
  selected?: boolean;
}) {
  const timeStamp = useClock((now) => compactTime(deck.created_at, now));

  return (
    <div
      className={`overflow-hidden rounded-2xl border-2 backdrop-blur-sm hover:border-white/40 cursor-pointer hover:scale-101 ${
        selected ? "border-highlight" : "border-white/10"
      }`}
      onClick={onOpen}
    >
      <div className="flex flex-col gap-1 bg-cyan-400/10 px-4 py-3">
        <div className="flex items-start justify-between gap-1">
          <span className="line-clamp-2">{deck.title}</span>
          {onDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(deck.id)
              }}
              aria-label="Delete deck"
              title="Delete"
              className="shrink-0 rounded-md p-1 text-cyan-200/40 transition-colors hover:bg-rose-400/15 hover:text-rose-300 focus-visible:outline-2 focus-visible:outline-rose-300/60"
            >
              <X size={14} strokeWidth={1.75} />
            </button>
          )}
        </div>

        {deck.description && (
          <p className="line-clamp-3 text-xs leading-relaxed text-cyan-100/80">
            {deck.description}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-white/10 bg-white/4 px-4 py-2 text-[11px] text-cyan-200/50">
        <time
          dateTime={timeStamp}
          title={timeStamp}
        >
          {timeStamp}
        </time>
      </div>
    </div>
  );
}

export default memo(DeckCard)