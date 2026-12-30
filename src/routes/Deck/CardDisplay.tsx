import { Dispatch, SetStateAction, useState, type ReactNode } from "react";
import { getReadingProvider } from "@/helpers/readings";
import { speak } from "@/helpers/tts/webSpeech";
import { Eye, EyeOff, Play } from "lucide-react";
import { Card } from "@/services/cards/types";

type Variant = "compact" | "review";

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** A card's content without scheduling fields, so unsaved cards can be previewed. */
export type DisplayCard = DistributiveOmit<
  Card,
  "created_at" | "due" | "reps" | "last_review" | "scheduled_days"
>;

const face =
  "absolute inset-0 flex flex-col overflow-hidden rounded-2xl border border-white/10 " +
  "px-3 py-2 text-center backface-hidden transition-colors group-hover:border-white/40";
const scroller = "scroll-glass flex min-h-0 flex-1 flex-col overflow-y-auto";
const iconButton =
  "cursor-pointer rounded-md p-1 text-cyan-200/60 transition-colors hover:bg-white/10 " +
  "hover:text-cyan-100 focus-visible:outline-2 focus-visible:outline-cyan-300/60";

function Side({
  text,
  lang,
  large,
  tone,
  children,
  showRead = false,
  active,
}: {
  text: string;
  lang: string;
  large: boolean;
  tone: string;
  children?: ReactNode;
  showRead?: boolean;
  active: boolean;
}) {
  const [showReadings, setShowReadings] = useState<boolean>(showRead);
  const provider = showReadings ? getReadingProvider(lang) : undefined;
  const reading = provider ? provider.annotate(text) : null;

  if (active && showRead) speak(text, lang, undefined, 500)

  return (
    <span className="my-auto flex flex-col gap-1">
      <div className={`absolute top-3 right-3 flex gap-3 ${large ? "" : "hidden"}`}>
        <button
          type="button"
          aria-label={showReadings ? "Hide readings" : "Show readings"}
          className={iconButton}
          onClick={(e) => { setShowReadings(!showReadings); e.stopPropagation(); }}
        >
          {showReadings ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
        </button>
        <button
          type="button"
          aria-label="Play pronunciation"
          className={iconButton}
          onClick={(e) => { speak(text, lang); e.stopPropagation(); }}
        >
          <Play className="size-4" />
        </button>
      </div>
      <span className={`leading-snug ${tone} ${large ? "text-2xl" : "text-sm"}`}>{text}</span>
      {reading && (
        <span className={`leading-snug text-cyan-200/70 ${large ? "text-sm" : "text-xs"}`}>
          {reading}
        </span>
      )}
      {children}
    </span>
  );
}

// Compact card that flips on click to reveal the answer.
function FlipCard({
  front,
  back,
  meta,
  flipped,
  setFlipped,
}: {
  front: ReactNode;
  back: ReactNode;
  meta?: ReactNode;
  flipped: boolean;
  setFlipped: Dispatch<SetStateAction<boolean>>
}) {

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={flipped}
      onClick={() => setFlipped((f) => !f)}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setFlipped((f) => !f);
        }
      }}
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
    </div>
  );
}

export default function CardDisplay({
  card,
  variant = "compact",
  showRead = false
}: {
  card: DisplayCard;
  variant?: Variant;
  showRead?: boolean;
}) {
  const review = variant === "review";
  const [flipped, setFlipped] = useState(false);
  switch (card.kind) {
    case "translation": {
      const [main, ...others] = card.translations;

      return (
        <FlipCard
          flipped={flipped}
          setFlipped={setFlipped}
          key={card.id}
          meta={`${card.source_lang} → ${card.target_lang}`}
          front={
            <Side
              text={card.source_text}
              lang={card.source_lang}
              large={review}
              tone="text-cyan-100/80"
              showRead={showRead}
              active={!flipped}
            />
          }
          back={
            <Side text={main} lang={card.target_lang} large={review} tone="text-white"
              showRead={showRead} active={false}>
              {/* The full detail is only shown where there is room for it. */}
              {review && card.note && (
                <span className="text-lg leading-snug text-cyan-200/80">{card.note}</span>
              )}
              {review && others.length > 0 && (
                <span className="mt-3 flex flex-col gap-1.5 border-t border-white/10 pt-3 text-sm text-white/70">
                  {others.map((t, i) => (
                    //eslint-disable-next-line @eslint-react/no-array-index-key
                    <span key={i}>{t}</span>
                  ))}
                </span>
              )}
            </Side>
          }
        />
      );
    }
    case "custom":
      return (
        <FlipCard
          flipped={flipped}
          setFlipped={setFlipped}
          key={card.id}
          front={
            <span className="my-auto">
              <span
                className={`leading-snug text-cyan-100/80 ${review ? "text-2xl" : "text-sm"}`}
              >
                {card.front}
              </span>
            </span>
          }
          back={
            <span className="my-auto">
              <span className={`leading-snug text-white ${review ? "text-2xl" : "text-sm"}`}>
                {card.back}
              </span>
            </span>
          }
        />
      );
    default: {
      const _exhaustive: never = card;
      return _exhaustive;
    }
  }
}