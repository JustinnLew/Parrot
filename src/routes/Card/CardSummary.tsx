import { useState } from "react";
import { Card } from "../../services/cards/types";

type Tone = "new" | "soon" | "overdue" | "later";

const DAY = 86_400;

function formatSpan(seconds: number): string {
  const s = Math.abs(seconds);
  if (s < 3_600) return `${Math.max(1, Math.round(s / 60))}m`;
  if (s < DAY) return `${Math.round(s / 3_600)}h`;
  return `${Math.round(s / DAY)}d`;
}

function dueStatus(card: Card, now: number): { label: string; tone: Tone } {
  if (card.reps === 0) return { label: "New", tone: "new" };
  const diff = card.due - now;
  if (diff <= -DAY) return { label: `Overdue ${formatSpan(diff)}`, tone: "overdue" };
  if (diff <= 0) return { label: "Due now", tone: "soon" };
  if (diff < DAY) return { label: "Due today", tone: "soon" };
  return { label: `Due in ${formatSpan(diff)}`, tone: "later" };
}

function lastReviewLabel(card: Card, now: number): string {
  if (card.reps === 0 || !card.last_review) return "Not reviewed yet";
  const diff = now - card.last_review;
  return diff < 60 ? "Reviewed just now" : `Reviewed ${formatSpan(diff)} ago`;
}

const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const fullDate = (unixSeconds: number) => dateFmt.format(new Date(unixSeconds * 1000));

const dot: Record<Tone, string> = {
  new: "bg-green-400",
  soon: "bg-yellow-300",
  overdue: "bg-red-500",
  later: "bg-white/25",
};

const dueText: Record<Tone, string> = {
  new: "text-green-300",
  soon: "text-yellow-200",
  overdue: "text-red-300",
  later: "text-white/50",
};

export default function CardSummary({
  card,
  onSelect,
}: {
  card: Card;
  onSelect: (card: Card) => void;
}) {
  const [now] = useState(() => Math.floor(Date.now() / 1000));
  const status = dueStatus(card, now);

  const kind =
    card.kind === "translation" ? `${card.source_lang} → ${card.target_lang}` : "Custom";
  const front = card.kind === "translation" ? card.source_text : card.front;

  const className =
    "group block w-full rounded-xl border border-white/10 bg-white/6 px-3 py-2 text-left " +
    "transition-colors hover:border-white/30";

  return (
    <button
      type="button"
      onClick={() => onSelect(card)}
      className={`${className} cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-300/60`}
    >
      <>
      <span className="flex items-center gap-3">
        <span className={`size-2 shrink-0 rounded-full ${dot[status.tone]}`} aria-hidden />
        <span className="line-clamp-2 min-w-0 flex-1 text-sm leading-snug text-white">
          {front}
        </span>
        <span className="shrink-0 text-xs text-cyan-200/40">{kind}</span>
      </span>

      <span className="mt-2 flex items-center justify-between gap-3 border-t border-white/10 pt-1.5 text-xs">
        <time
          dateTime={new Date(card.due * 1000).toISOString()}
          title={`Due ${fullDate(card.due)}`}
          className={`font-medium ${dueText[status.tone]}`}
        >
          {status.label}
        </time>
        <span
          title={card.last_review ? `Last reviewed ${fullDate(card.last_review)}` : undefined}
          className="text-white/40"
        >
          {lastReviewLabel(card, now)}
        </span>
      </span>
    </>
    </button>
  );
}