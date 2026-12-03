import type { ReactNode } from "react";
import type { Card } from "./DeckHome";

// Shared two-panel layout (front | back), same look as TranslationCard.
function CardShell({
  front,
  back,
  meta,
}: {
  front: ReactNode;
  back: ReactNode;
  meta?: ReactNode;
}) {
  return (
    <article className="overflow-hidden rounded-2xl border border-white/10 backdrop-blur-sm">
      <div className="grid grid-cols-2 divide-x divide-white/10">
        <div className="flex flex-col gap-2 bg-white/4 px-4 py-3">
          <p className="text-sm leading-relaxed text-cyan-100/80">{front}</p>
          {meta && (
            <div className="mt-auto flex items-center gap-2 text-[11px] text-cyan-200/50">
              {meta}
            </div>
          )}
        </div>
        <div className="bg-cyan-400/10 px-4 py-3">{back}</div>
      </div>
    </article>
  );
}

export default function ListedCard({ card }: { card: Card }) {
  switch (card.kind) {
    case "translation": {
      const [main, ...alternatives] = card.translations;
      return (
        <CardShell
          front={card.source_text}
          meta={
            <>
              <span className="mr-auto font-semibold uppercase tracking-wide">
                {card.source_lang} → {card.target_lang}
              </span>
              {card.note && <span className="truncate">{card.note}</span>}
            </>
          }
          back={
            <>
              <p className="text-sm leading-relaxed text-white">{main}</p>
              {alternatives.length > 0 && (
                <p className="mt-1 text-xs leading-snug text-cyan-200/60">
                  {alternatives.join(" · ")}
                </p>
              )}
            </>
          }
        />
      );
    }
    case "custom":
      return (
        <CardShell
          front={card.front}
          back={<p className="text-sm leading-relaxed text-white">{card.back}</p>}
        />
      );
    default: {
      // compile error here if a new kind is added to CardData without a renderer
      const _exhaustive: never = card;
      return _exhaustive;
    }
  }
}