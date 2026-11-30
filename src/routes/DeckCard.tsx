import { X } from "lucide-react";
import type { Deck } from "./Decks";
import { compactTime } from "@/helpers/time";

export default function DeckCard({
  deck,
  onOpen,
  onDelete,
  selected = false,
}: {
  deck: Deck;
  onOpen?: (id: number) => void;
  onDelete?: (id: number) => void;
  selected?: boolean;
}) {
  const date = new Date(deck.created_at * 1000);

  return (
    <article
      className={`overflow-hidden rounded-2xl border backdrop-blur-sm ${
        selected ? "border-purple-300/80" : "border-white/10"
      }`}
    >
      <div className="flex flex-col gap-1 bg-cyan-400/10 px-4 py-3">
        <div className="flex items-start justify-between gap-1">
          <button
            type="button"
            onClick={() => onOpen?.(deck.id)}
            className="min-w-0 rounded-md text-left text-sm font-medium leading-relaxed text-white transition-colors hover:text-cyan-100 focus-visible:outline-2 focus-visible:outline-cyan-300/60"
          >
            <span className="line-clamp-2">{deck.title}</span>
          </button>
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(deck.id)}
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
          dateTime={date.toISOString()}
          title={date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
        >
          {compactTime(deck.created_at)}
        </time>
      </div>
    </article>
  );
}