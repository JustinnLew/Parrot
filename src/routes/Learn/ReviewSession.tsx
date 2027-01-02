import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";
import { ArrowBigRight, HomeIcon } from "lucide-react";
import { ToolBar, ToolButton } from "../../components/ToolBar";
import CardDisplay, { type DisplayCard } from "../Deck/CardDisplay";
import type { Card } from "@/services/cards/types";
import { dictionaryQueries, dictSetSkip, dictTrack, QueueEntry, useEntry } from "@/services/dictionaries/api";
import ReviewCard from "../Card/ReviewCard";
import { cardsQuery } from "@/services/cards/useCardList";

/** A dictionary word, or a plain card that already exists. */
export type SessionItem = QueueEntry | { cardId: number; status: string };

/** Steps through a queue. A single word is a queue of one. */
export default function ReviewSession({
  items,
  onClose,
}: {
  items: SessionItem[];
  onClose: () => void;
}) {
  // Copied once, so refetches after each rating can't reshuffle the session.
  const [queue] = useState(items);
  const [index, setIndex] = useState(0);
  const item = queue[index];
  const onNext = index + 1 < queue.length ? () => setIndex(index + 1) : undefined;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Step
        key={"id" in item ? `entry-${item.id}` : `card-${item.cardId}`}
        item={item}
        onNext={onNext}
        onClose={onClose}
      />
    </div>
  );
}

type StepProps = { item: QueueEntry; onNext?: () => void; onClose: () => void };

function Step({ item, onNext, onClose }: Omit<StepProps, "item"> & { item: SessionItem }) {
  // Only a dictionary word can be without a card. Decided by the queue snapshot,
  // so adding a word never opens its card.
  if (item.cardId !== null) {
    return <CardReview cardId={item.cardId} onNext={onNext} onClose={onClose} />;
  }
  return "id" in item ? <InitialReview item={item} onNext={onNext} onClose={onClose} /> : null;
}

function SessionBar({ onNext, onClose }: { onNext?: () => void; onClose: () => void }) {
  return (
    <ToolBar className="flex justify-between pb-2 pt-1">
      <ToolButton icon={HomeIcon} label="Return" onClick={onClose} />
      {onNext && <ToolButton icon={ArrowBigRight} label="Skip" onClick={onNext} />}
    </ToolBar>
  );
}

function CardReview({
  cardId,
  onNext,
  onClose,
}: {
  cardId: number;
  onNext?: () => void;
  onClose: () => void;
}) {
  const { data: card, isError } = useQuery({
    queryKey: ["card-detail", cardId],
    queryFn: () => invoke<Card>("card_get", { cardId }),
    gcTime: 0, // always load the latest version of the card
  });

  // ReviewCard advances with nextCard after a rating, or returns home on the last card.
  if (card) return <ReviewCard card={card} nextCard={onNext} returnHome={onClose} />;

  return (
    <div className="px-4">
      <SessionBar onNext={onNext} onClose={onClose} />
      {isError ? (
        <p role="alert" className="text-sm text-red-200">Couldn't load this card.</p>
      ) : (
        <p role="status" className="text-sm text-white/40">Loading card…</p>
      )}
    </div>
  );
}

function InitialReview({
  item,
  onNext,
  onClose,
}: StepProps) {
  const { id: entryId, sourceLang, targetLang } = item;
  const ignored = item.status === "skip";
  const { data: entry, isError } = useEntry(entryId);
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const track = async () => {
    setSaving(true);
    setFailed(false);
    try {
      await dictTrack(entryId);
      queryClient.invalidateQueries({ queryKey: dictionaryQueries.all() });
      queryClient.invalidateQueries({ queryKey: cardsQuery.all() });
      (onNext ?? onClose)();
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };

  // "I already know this" moves on; restoring an ignored word returns to the list.
  const toggleIgnored = async () => {
    setSaving(true);
    setFailed(false);
    try {
      await dictSetSkip(entryId, !ignored);
      queryClient.invalidateQueries({ queryKey: dictionaryQueries.all() });
      (onNext ?? onClose)();
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };

  // Mirrors card_data in dictionaries.rs, so the preview matches the saved card.
  const preview: DisplayCard | undefined = entry && {
    id: -entry.id,
    kind: "translation",
    source_text: entry.label,
    source_lang: sourceLang,
    target_lang: targetLang,
    translations: (entry.data.translations ?? []) as string[],
    note: entry.data.reading as string | null,
  };

  return (
    <div className="relative flex min-h-0 w-full flex-1 flex-col px-4">
      <SessionBar onNext={onNext} onClose={onClose} />

      <section className="m-4 flex-1">
        {preview ? (
          <CardDisplay card={preview} variant="review" />
        ) : (
          <p role={isError ? "alert" : "status"} className="text-center text-sm text-white/40">
            {isError ? "Couldn't load this word." : "Loading word…"}
          </p>
        )}
      </section>

      <section className="mb-6 mt-3 flex w-full flex-col gap-3">
        {failed && (
          <p role="alert" className="mb-2 text-center text-sm text-red-200">
            Couldn't save that. Try again.
          </p>
        )}
        <button
          type="button"
          disabled={!entry || saving}
          onClick={track}
          className="w-full cursor-pointer rounded-xl border border-sky-400/40 bg-sky-500/15 py-3 tracking-wide text-sky-200
            backdrop-blur-md transition-all duration-150 hover:border-sky-400/70 hover:bg-sky-500/30
            hover:shadow-[0_0_20px_-4px_rgba(56,189,248,0.5)] active:scale-95
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40
            disabled:cursor-default disabled:opacity-50"
        >
          {saving ? "Saving…" : "Add to review"}
        </button>
        <button
          type="button"
          disabled={!entry || saving}
          onClick={toggleIgnored}
          className="w-full cursor-pointer rounded-xl border border-white/10 py-2 text-sm text-white/60
            hover:bg-white/6 focus-visible:outline-2 focus-visible:outline-cyan-300/60 disabled:opacity-50"
        >
          {ignored ? "Restore to Learn" : "I already know this"}
        </button>
      </section>
    </div>
  );
}