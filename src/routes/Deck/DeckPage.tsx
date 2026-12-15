import { useEffect, useState } from "react"
import { invoke } from "@tauri-apps/api/core"
import DeckHome from "./DeckHome"
import ReviewCard from "../Card/ReviewCard";
import DeckDone from "./DeckDone";
import { Card } from "@/services/cards/types";
import { Deck, DeckState } from "@/services/decks/types";

export default function DeckPage({
    deck,
    onClose
}: {
    deck: Deck
    onClose: () => void
}) {
    const [state, setState] = useState<DeckState>("home");
    const [cards, setCards] = useState<Card[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string|null>(null);
    const [cardsIndex, setCardsIndex] = useState<number>(0);

    useEffect(() => {
        const getCards = async () => {
            setIsLoading(true);
            setError(null);
            await invoke<Card[]>("deck_cards_list", {
                deckId: deck.id
            })
            .then((c) => {setCards(c)})
            .catch((e) => setError(e));
            setIsLoading(false);
        }
        getCards();

    }, [deck.id])

    const nextCard = () => {
        if (cardsIndex === cards.length - 1) {
            setState("done");
            setCardsIndex(0);
        } else {
            setCardsIndex(cardsIndex + 1)
        }
    }

    const previousCard = () => {
        if (cardsIndex === 0) {
            setState("home");
            setCardsIndex(0);
        } else {
            setCardsIndex(cardsIndex - 1)
        }
    }

    switch (state) {
        case "home":
            return <DeckHome
            deck={deck} cards={cards}
            onClose={onClose} setState={setState}
            isLoading={isLoading} error={error}/>
        case "review":
            return <ReviewCard card={cards[cardsIndex]}
                nextCard={nextCard}
                returnHome={() => {
                    setState("home");
                    setCardsIndex(0);
                }}
                previousCard={previousCard}
            />
        case "done":
            return (
                <DeckDone
                    deck={deck}
                    cardCount={cards.length}
                    onHome={() => setState("home")}
                    onReviewAgain={() => setState("review")}
                />
            )
    }
}