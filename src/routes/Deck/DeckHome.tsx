import { ArrowLeft, ArrowRight, Layers } from "lucide-react"
import { ToolBar, ToolButton } from "../../components/ToolBar"
import ListedCard from "./CardDisplay"
import { Dispatch, SetStateAction, useState } from "react"
import { Deck, DeckState } from "@/services/decks/types"
import { Card } from "@/services/cards/types"
import { useDeckEditDescription, useDeckEditTitle } from "@/services/decks/mutations"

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
    const [description, setDescription] = useState<string>(deck.description || "");
    const editDescription = useDeckEditDescription();
    const count = isLoading ? deck.card_count : cards.length;

    const commitDescription = () => {
        const next = description.trim();
        if (next === (deck.description ?? "")) return;
        editDescription.mutate(
            { deckId: deck.id, description: next },
            { onError: () => setDescription(deck.description ?? "") },
        );
    };

    const [title, setTitle] = useState(deck.title);
    const editTitle = useDeckEditTitle();

    const commitTitle = () => {
        const next = title.trim();
        if (next === deck.title) {
            setTitle(deck.title);
            return;
        }
        if (next === "") {
            setTitle(deck.title);
            return;
        }
        editTitle.mutate(
            { deckId: deck.id, title: next },
            { onError: () => setTitle(deck.title) },
        );
    };

    return (
        <div className="flex flex-col px-4 gap-3 overflow-y-scroll scroll-glass ">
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

            <header className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 px-5 py-4 backdrop-blur-md">
                <div className="flex items-start justify-between gap-3">
                    <h1 className="min-w-0 flex-1">
                        <textarea
                            rows={1}
                            value={title}
                            aria-label="Deck title"
                            onChange={(e) => setTitle(e.target.value)}
                            onBlur={commitTitle}
                            onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                    e.preventDefault();
                                    e.currentTarget.blur();
                                }
                            }}
                            className="field-sizing-content w-full resize-none bg-transparent text-2xl font-bold
                                    tracking-tight text-white wrap-break-word
                                    focus-visible:outline-none"
                        />
                    </h1>
                    <span className="mt-1 flex shrink-0 items-center gap-1.5 rounded-full border border-cyan-300/30 bg-cyan-400/10 px-2.5 py-1 text-xs font-semibold tracking-wide text-cyan-100">
                        <Layers className="size-3.5" />
                        {count} {count === 1 ? "card" : "cards"}
                    </span>
                </div>

                <textarea
                    rows={1}
                    value={description}
                    placeholder="Add a description"
                    aria-label="Deck description"
                    onChange={(e) => setDescription(e.target.value)}
                    onBlur={commitDescription}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            e.currentTarget.blur();
                        }
                    }}
                    className="field-sizing-content w-full resize-none bg-transparent text-sm leading-relaxed
                            text-cyan-100/70 placeholder:text-cyan-100/30 wrap-break-word
                            focus-visible:outline-none focus-visible:text-cyan-50"
                />

                <div className="h-px bg-linear-to-r from-cyan-300/40 via-white/10 to-transparent" />
            </header>

            <section className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-4 backdrop-blur-md">
                <h2 className="px-1 font-semibold text-lg tracking-wide text-white">
                    Cards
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