import { ArrowLeft, ArrowRight } from "lucide-react"
import { ToolBar, ToolButton } from "../ToolBar"
import { Deck } from "./Decks"
import ListedCard from "./CardDisplay"
import { Card, DeckState } from "./DeckPage"
import { Dispatch, SetStateAction } from "react"

export default function DeckHome({
    deck,
    onClose,
    cards,
    isLoading,
    error,
    setState,
}: {
    cards: Card[]
    deck: Deck
    onClose: () => void
    isLoading: boolean
    error: string | null,
    setState: Dispatch<SetStateAction<DeckState>>
}) {
    return (
        <div className="flex flex-col px-4 gap-2 overflow-y-scroll scroll-glass ">
            <ToolBar className="flex gap-2 pb-2 pt-1 justify-between">
                <ToolButton
                    icon={ArrowLeft}
                    label="Back"
                    onClick={onClose}
                />
                <ToolButton
                    icon={ArrowRight}
                    label="Review"
                    className="bg-emerald-300/30 hover:bg-emerald-400/80"
                    onClick={() => setState("review")}
                />
            </ToolBar>
            <div className="border-t border-white/20"/>

            <section className="flex flex-col px-1">
                <h1 className="font-bold text-2xl">{deck.title}</h1>
                <p>{deck.description}</p>
            </section>

                <section className="flex flex-col gap-2">
                    <h2 className="px-1 font-semibold text-lg tracking-wide text-white">
                        CARDS
                    </h2>
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] auto-rows-28 gap-2">
                        {cards.map((card) => (
                            <ListedCard key={card.id} card={card} />
                        ))}
                    </div>
                </section>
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