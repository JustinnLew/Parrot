import { useState } from "react"
import DeckHome from "./DeckHome"
import ReviewCard from "../Card/ReviewCard";
import DeckDone from "./DeckDone";
import { Deck, DeckState } from "@/services/decks/types";
import { useDeckCards } from "@/services/decks/useDeckList";

export default function DeckPage({
    deck,
    onClose
}: {
    deck: Deck
    onClose: () => void
}) {
    const [state, setState] = useState<DeckState>("home");
    const [cardsIndex, setCardsIndex] = useState<number>(0);

    const { data, isPending, error } = useDeckCards(deck.id);
    const cards = data ?? [];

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
            isLoading={isPending} error={error?.message || null}/>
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