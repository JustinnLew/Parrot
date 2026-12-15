import { Card } from "../../services/cards/types";
import PaginatedList from "@/components/PaginatedList";
import CardSummary from "./CardSummary";
import { ToolBar, ToolButton } from "@/components/ToolBar";
import { Plus } from "lucide-react";
import SearchBar from "@/components/SearchBar";
import { useState } from "react";
import ReviewCard from "./ReviewCard";
import { useCardList } from "@/services/cards/useCardList";


export default function Cards({ visible }: { visible: boolean }) {
    const [selected, setSelected] = useState<Card | null>(null);

    const list = useCardList();

    const cardText = (c: Card) => {
        switch (c.kind) {
            case "translation":
                return [c.source_text, ...c.translations, c.note ?? ""].join(" ")
            case "custom":
                return `${c.front} ${c.back}`;
            }
    }

    return (
        <div className={`flex min-h-0 flex-1 flex-col ${visible ? "" : "hidden"}`}>
            {selected ?
                <ReviewCard card={selected} returnHome={() => setSelected(null)} /> :
                <div className={`flex min-h-0 flex-1 flex-col`}>
                    <ToolBar className="flex flex-wrap px-4 gap-2 pb-2 pt-1">
                        <ToolButton
                            icon={Plus}
                            label="New"
                            />
                    </ToolBar>
                    <SearchBar
                        items={list.items}
                        getKey={(c) => c.id}
                        getText={cardText}
                        onSelect={(c) => list.scrollToItem(c.id)}
                    />
                    <PaginatedList
                        items={list.items}
                        scrollRef={list.scrollRef}
                        sentinelRef={list.sentinelRef}
                        hasMore={list.hasMore}
                        idPrefix={list.idPrefix}
                        emptyMessage={"No cards yet..."}
                        className="pb-4"
                        renderItem={(card) => (
                            <CardSummary card={card} onSelect={() => {setSelected(card)}}/>
                        )}
                        />
                </div>
            }
        </div>
    )
}