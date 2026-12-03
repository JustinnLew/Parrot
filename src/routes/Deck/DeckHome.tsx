import { ArrowLeft } from "lucide-react"
import { ToolBar, ToolButton } from "../ToolBar"
import { Deck } from "./Decks"
import { useEffect, useState } from "react"
import { invoke } from "@tauri-apps/api/core"
import ListedCard from "./ListedCard"

type CardData =
    | {
          kind: "translation";
          source_text: string;
          source_lang: string;
          target_lang: string;
          translations: string[];
          note: string | null;
      }
    | { kind: "custom"; front: string; back: string };

export type Card = {
    id: number;
    deck_id: number;
    position: number;
    created_at: number;
} & CardData;

export default function DeckHome({
    deck,
    onClose
}: {
    deck: Deck
    onClose: () => void
}) {
    const [cards, setCards] = useState<Card[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string|null>(null);

    useEffect(() => {
        const getCards = async () => {
            await invoke<Card[]>("deck_cards_list", {
                deckId: deck.id
            })
            .then((c) => {setCards(c)})
            .catch((e) => setError(e));
            setIsLoading(false);
        }
        setIsLoading(true);
        setError(null);
        getCards();

    }, [deck.id])

    useEffect(()=> {
        console.log(cards)
    }, [cards])

    return (
        <div className="flex flex-col">
            <ToolBar className="flex px-4 gap-2 pb-2 pt-1">
                <ToolButton
                    icon={ArrowLeft}
                    label="Back"
                    onClick={onClose}
                />
            </ToolBar>
            <div className="border-t border-white/20"/>
            {cards.map((card) => (
                <ListedCard key={card.id} card={card} />
            ))}
            {isLoading && (
                <p className="pt-8 text-center text-sm text-cyan-200/50">Loading…</p>
            )}
            {error && (
                <p className="pt-8 text-center text-sm text-rose-300/80">{error}</p>
            )}
            {!isLoading && !error && cards.length === 0 && (
                <p className="pt-8 text-center text-sm text-cyan-200/50">No cards yet...</p>
            )}
    </div>
    )
}