import { Deck } from "@/services/decks/types"
import { CheckCircle2, HomeIcon, RotateCcw } from "lucide-react"

export default function DeckDone({
    deck,
    cardCount,
    onHome,
    onReviewAgain,
}: {
    deck: Deck
    cardCount: number
    onHome: () => void
    onReviewAgain: () => void
}) {
    return (
        <div className="flex h-screen w-full flex-col items-center justify-center gap-6 px-4 text-center">
            <div className="relative">
                <div className="pointer-events-none absolute inset-0 rounded-full bg-emerald-400/30 blur-2xl" />
                <CheckCircle2 className="relative size-20 text-emerald-300" strokeWidth={1.5} />
            </div>

            <div className="flex flex-col gap-1">
                <h1 className="bg-linear-to-r from-white to-emerald-200 bg-clip-text text-3xl font-bold tracking-tight text-transparent">
                    Deck complete
                </h1>
                <p className="text-sm text-cyan-100/70">
                    You reviewed all {cardCount} {cardCount === 1 ? "card" : "cards"} in{" "}
                    <span className="font-semibold text-white">{deck.title}</span>.
                </p>
            </div>

            <div className="flex gap-3">
                <button
                    onClick={onReviewAgain}
                    className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-cyan-100 backdrop-blur-md transition-all hover:border-white/40 hover:bg-white/10 active:scale-95"
                >
                    <RotateCcw className="size-4" />
                    Review again
                </button>
                <button
                    onClick={onHome}
                    className="flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-4 py-2.5 text-sm font-medium text-emerald-100 backdrop-blur-md transition-all hover:bg-emerald-500/35 hover:border-emerald-400/70 active:scale-95"
                >
                    <HomeIcon className="size-4" />
                    Back to deck
                </button>
            </div>
        </div>
    )
}