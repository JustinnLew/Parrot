import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";
import { HomeIcon } from "lucide-react";
import { ToolBar, ToolButton } from "../../components/ToolBar";
import CardDisplay, { type DisplayCard } from "../Deck/CardDisplay";
import type { Card } from "@/services/cards/types";
import { dictionaryQueries, dictTrack, EntrySummary, useEntry } from "@/services/dictionaries/api";
import ReviewCard from "../Card/ReviewCard";
import { cardsQuery } from "@/services/cards/useCardList";


export default function EntryReview({
  entry,
  sourceLang,
  targetLang,
  onClose,
}: {
  entry: EntrySummary;
  sourceLang: string;
  targetLang: string;
  onClose: () => void;
}) {
  const [cardId, setCardId] = useState(entry.cardId);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {cardId === null ? (
        <InitialReview
          entryId={entry.id}
          sourceLang={sourceLang}
          targetLang={targetLang}
          onTracked={setCardId}
          onClose={onClose}
        />
      ) : (
        <CardReview cardId={cardId} onClose={onClose} />
      )}
    </div>
  );
}

function ReturnBar({ onClose }: { onClose: () => void }) {
  return (
    <ToolBar className="flex justify-between pb-2 pt-1">
      <ToolButton icon={HomeIcon} label="Return" onClick={onClose} />
    </ToolBar>
  );
}

function CardReview({ cardId, onClose }: { cardId: number; onClose: () => void }) {
  const { data: card, isError } = useQuery({
    queryKey: ["card-detail", cardId],
    queryFn: () => invoke<Card>("card_get", { cardId }),
    gcTime: 0, // always load the latest version of the card
  });

  if (card) return <ReviewCard card={card} returnHome={onClose} />;

  return (
    <div className="px-4">
      <ReturnBar onClose={onClose} />
      {isError ? (
        <p role="alert" className="text-sm text-red-200">Couldn't load this card.</p>
      ) : (
        <p role="status" className="text-sm text-white/40">Loading card…</p>
      )}
    </div>
  );
}

function InitialReview({
  entryId,
  sourceLang,
  targetLang,
  onTracked,
  onClose,
}: {
  entryId: number;
  sourceLang: string;
  targetLang: string;
  onTracked: (cardId: number) => void;
  onClose: () => void;
}) {
  const { data: entry, isError } = useEntry(entryId);
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const track = async () => {
    setSaving(true);
    setFailed(false);
    try {
      const cardId = await dictTrack(entryId);
      queryClient.invalidateQueries({ queryKey: dictionaryQueries.all() });
      queryClient.invalidateQueries({ queryKey: cardsQuery.all() });
      onTracked(cardId);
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
      <ReturnBar onClose={onClose} />

      <section className="m-4 flex-1">
        {preview ? (
          <CardDisplay card={preview} variant="review" showRead={true} />
        ) : (
          <p role={isError ? "alert" : "status"} className="text-center text-sm text-white/40">
            {isError ? "Couldn’t load this word." : "Loading word…"}
          </p>
        )}
      </section>

      <section className="mb-6 mt-3 w-full">
        {failed && (
          <p role="alert" className="mb-2 text-center text-sm text-red-200">
            Couldn't add this word. Try again.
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
          {saving ? "Adding…" : "Add to review"}
        </button>
      </section>
    </div>
  );
}