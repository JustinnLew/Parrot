import { useState, type ReactNode } from "react";
import { Card } from "./DeckPage";

// The face is only a clipped shell; scrolling happens in an inner element.
const face =
  "absolute inset-0 flex flex-col overflow-hidden rounded-2xl border border-white/10 " +
  "px-3 py-2 text-center backface-hidden transition-colors group-hover:border-white/40";

// Scrolls when the content is taller than the card. `min-h-0` lets it shrink inside
// the flex column; the child's `my-auto` centres short content without clipping tall content.
const scroller = "scroll-glass flex min-h-0 flex-1 flex-col overflow-y-auto";

// Compact card that flips on click to reveal the answer.
function FlipCard({
  front,
  back,
  meta,
}: {
  front: ReactNode;
  back: ReactNode;
  meta?: ReactNode;
}) {
  const [flipped, setFlipped] = useState(false);

  return (
    <button
      type="button"
      onClick={() => setFlipped((f) => !f)}
      title={flipped ? "Show front" : "Show answer"}
      className="group h-full w-full cursor-pointer rounded-2xl perspective-midrange focus-visible:outline-2 focus-visible:outline-cyan-300/60"
    >
      <span
        className={`relative block size-full transition-transform duration-300 transform-3d motion-reduce:duration-0 ${
          flipped ? "rotate-y-180" : ""
        }`}
      >
        {/* front */}
        <span aria-hidden={flipped} className={`${face} bg-white/6`}>
          <span className={scroller}>
            <span className="my-auto text-sm leading-snug text-cyan-100/80">{front}</span>
          </span>
          {meta && (
            <span className="shrink-0 pt-1 text-[10px] font-semibold uppercase tracking-wide text-cyan-200/40">
              {meta}
            </span>
          )}
        </span>

        {/* back */}
        <span aria-hidden={!flipped} className={`${face} rotate-y-180 bg-cyan-400/10`}>
          <span className={scroller}>
            <span className="my-auto flex flex-col gap-1">{back}</span>
          </span>
        </span>
      </span>
    </button>
  );
}

export default function CardDisplay({ card }: { card: Card }) {
  switch (card.kind) {
    case "translation": {
      const [main, ...alternatives] = card.translations;
      return (
        <FlipCard
          front={card.source_text}
          meta={`${card.source_lang} → ${card.target_lang}`}
          back={
            <>
              <span className="text-sm leading-snug text-white">{main}</span>
              {alternatives.length > 0 && (
                <span className="text-[11px] leading-snug text-cyan-200/60">
                  {alternatives.join(" · ")}
                </span>
              )}
            </>
          }
        />
      );
    }
    case "custom":
      return (
        <FlipCard
          front={card.front}
          back={<span className="text-sm leading-snug text-white">{card.back}</span>}
        />
      );
    default: {
      // compile error here if a new kind is added to CardData without a renderer
      const _exhaustive: never = card;
      return _exhaustive;
    }
  }
}