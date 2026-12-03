import { Card } from "./DeckPage";
import { ArrowBigRight, HomeIcon } from "lucide-react";
import { ToolBar, ToolButton } from "../ToolBar";
import CardDisplay from "./CardDisplay";

export default function ReviewCard({
    card,
    nextCard,
    returnHome
}: {
    card: Card
    nextCard: () => void
    returnHome: () => void
}) {
    return (
        <div className="relative h-screen w-full px-4 flex flex-col">
            <ToolBar className="flex justify-between pb-2 pt-1">
                <ToolButton
                    icon={HomeIcon}
                    label={"Return"}
                    onClick={returnHome}
                />
                <ToolButton
                    icon={ArrowBigRight}
                    label={"Next Card"}
                    onClick={nextCard}
                />
            </ToolBar>
            <section className="flex-1 m-4">
                <CardDisplay card={card}/>
            </section>
            <section className="grid grid-cols-2 grid-rows-2 justify-center w-full mb-6 mt-3 gap-6">
                <button className="border border-white flex-1">
                    A
                </button>
                <button className="border border-white flex-1">
                    A
                </button>
                <button className="border border-white flex-1">
                    A
                </button>
                <button className="border border-white flex-1">
                    A
                </button>
            </section>
        </div>
    )
}
