import { Card } from "./types";
import { usePaginatedList } from "@/components/usePaginatedList";
import PaginatedList from "@/components/PaginatedList";
import CardSummary from "./CardSummary";
import { ToolBar, ToolButton } from "@/components/ToolBar";
import { Plus } from "lucide-react";
import SearchBar from "@/components/SearchBar";
import { useState } from "react";
import ReviewCard from "./ReviewCard";


export default function Cards({ visible }: { visible: boolean }) {
    const [selected, setSelected] = useState<Card | null>(null);

    const list = usePaginatedList<Card>({
        command: "card_list",
        idPrefix: "card",
    });

    const cardText = (c: Card) => {
        switch (c.kind) {
            case "translation":
                return [c.source_text, ...c.translations, c.note ?? ""].join(" ")
            case "custom":
                return `${c.front} ${c.back}`;
            }
    }

    return (
        <>
            <div className={`flex min-h-0 flex-1 flex-col ${visible ? "" : "hidden"}`}>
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
                    list={list}
                    emptyMessage={"No cards yet..."}
                    className="pb-4"
                    renderItem={(card) => (
                        <CardSummary card={card} onSelect={() => {setSelected(card)}}/>
                    )}
                    />
            </div>
        </>
    )
}