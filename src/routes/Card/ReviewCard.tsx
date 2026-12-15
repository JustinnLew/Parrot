import { ArrowBigLeft, ArrowBigRight, HomeIcon } from "lucide-react";
import { ToolBar, ToolButton } from "../../components/ToolBar";
import CardDisplay from "../Deck/CardDisplay";
import { Card } from "@/services/cards/types";
import { useSubmitRating } from "@/services/cards/mutations";

const RATINGS = [
{
        label: "Again",
        style: "bg-red-500/15 border-red-400/40 text-red-200 hover:bg-red-500/30 hover:border-red-400/70 hover:shadow-[0_0_20px_-4px_rgba(248,113,113,0.5)]",
    },
    {
        label: "Hard",
        style: "bg-orange-500/15 border-orange-400/40 text-orange-200 hover:bg-orange-500/30 hover:border-orange-400/70 hover:shadow-[0_0_20px_-4px_rgba(251,146,60,0.5)]",
    },
    {
        label: "Good",
        style: "bg-emerald-500/15 border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/30 hover:border-emerald-400/70 hover:shadow-[0_0_20px_-4px_rgba(52,211,153,0.5)]",
    },
    {
        label: "Easy",
        style: "bg-sky-500/15 border-sky-400/40 text-sky-200 hover:bg-sky-500/30 hover:border-sky-400/70 hover:shadow-[0_0_20px_-4px_rgba(56,189,248,0.5)]",
    },
]

export default function ReviewCard({
    card,
    nextCard,
    returnHome,
    previousCard,
}: {
    card: Card
    nextCard?: () => void
    returnHome?: () => void
    previousCard?: () => void
}) {
    const submit = useSubmitRating();

    const rate = (rating: string) => {
        submit.mutate(
            { cardId: card.id, rating },
            { onSuccess: () => (nextCard ?? returnHome)?.() },
        );
    };

    return (
        <div className="relative h-screen w-full px-4 flex flex-col">
            <ToolBar className="flex justify-between pb-2 pt-1">
                {previousCard &&
                    <ToolButton
                    icon={ArrowBigLeft}
                    label={"Previous Card"}
                    onClick={previousCard}
                    />
                }
                {returnHome &&
                    <ToolButton
                    icon={HomeIcon}
                    label={"Return"}
                    onClick={returnHome}
                    />
                }
                {nextCard &&
                    <ToolButton
                    icon={ArrowBigRight}
                    label={"Next Card"}
                    onClick={nextCard}
                    />
                }
            </ToolBar>
            <section className="flex-1 m-4">
                <CardDisplay card={card} variant={"review"}/>
            </section>
            <section className="grid grid-cols-2 gap-4 w-full mb-6 mt-3">
                {RATINGS.map((r) => (
                    <button
                        key={r.label}
                        onClick={() => rate(r.label)}
                        className={`
                            cursor-pointer rounded-xl border backdrop-blur-md
                            py-3 tracking-wide
                            transition-all duration-150
                            active:scale-95
                            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40
                            ${r.style}
                        `}
                    >
                        {r.label}
                    </button>
                ))}
            </section>
        </div>
    )
}
