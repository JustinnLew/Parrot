import { Card } from "../../services/cards/types";
import PaginatedList from "@/components/PaginatedList";
import CardSummary from "./CardSummary";
import { ToolBar, ToolButton } from "@/components/ToolBar";
import { Plus, Square, SquareCheck, Trash2 } from "lucide-react";
import SearchBar from "@/components/SearchBar";
import { useCallback, useState } from "react";
import ReviewCard from "./ReviewCard";
import { useCardList } from "@/services/cards/useCardList";
import { useCardDelete } from "@/services/cards/mutations";
import NewCardModal from "@/components/modals/NewCardModal";
import AddToDeckModal from "@/components/modals/AddToDeckModal";

export default function Cards({ visible }: { visible: boolean }) {
    const [newOpen, setNewOpen] = useState<boolean>(false);
    const [addToDeckOpen, setAddToDeckOpen] = useState<boolean>(false);
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [multiSelect, setMultiSelect] = useState(false);
    const [checked, setChecked] = useState<Set<number>>(() => new Set());

    const list = useCardList();
    const cardDelete = useCardDelete();
    const selected = list.items.find((c) => c.id === selectedId) ?? null;
    const checkedIds = list.items.filter((c) => checked.has(c.id)).map((c) => c.id);

    const toggleChecked = useCallback((id: number) => {
        setChecked((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    }, []);

    const handleSelect = useCallback(
        (card: Card) => (multiSelect ? toggleChecked(card.id) : setSelectedId(card.id)),
        [multiSelect, toggleChecked],
    );

    const toggleMultiSelect = () => {
        setMultiSelect((m) => !m);
        setChecked(new Set());
    };

    const clearSelection = () => {
        setChecked(new Set());
        setMultiSelect(false);
    };

    const handleDelete = () => {
        if (checkedIds.length === 0) return;
        cardDelete.mutate(checkedIds, { onSuccess: clearSelection });
    };

    const cardText = (c: Card) => {
        switch (c.kind) {
            case "translation":
                return [c.source_text, ...c.translations, c.note ?? ""].join(" ");
            case "custom":
                return `${c.front} ${c.back}`;
        }
    };

    return (
        <div className={`flex min-h-0 flex-1 flex-col ${visible ? "" : "hidden"}`}>
            {selected && (
                <ReviewCard card={selected} returnHome={() => setSelectedId(null)} />
            )}
            <div className={`flex min-h-0 flex-1 flex-col ${selected ? "hidden" : ""}`}>
                <ToolBar className="flex flex-wrap px-4 gap-2 pb-2 pt-1">
                    <ToolButton icon={Plus} label="New" onClick={() => setNewOpen(true)} />
                    <ToolButton
                        icon={multiSelect ? SquareCheck : Square}
                        label="Multi-Select"
                        pressed={multiSelect}
                        onClick={toggleMultiSelect}
                    />
                    {multiSelect && (
                        <>
                            <ToolButton
                                icon={Trash2}
                                label={`Delete (${checkedIds.length})`}
                                onClick={handleDelete}
                                disabled={checkedIds.length === 0 || cardDelete.isPending}
                            />
                            <ToolButton
                                icon={Plus}
                                label="Add to Deck"
                                onClick={() => setAddToDeckOpen(true)}
                                disabled={checkedIds.length === 0 || cardDelete.isPending}
                            />
                        </>
                    )}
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
                    emptyMessage="No cards yet..."
                    className="pb-4"
                    renderItem={(card) => (
                        <CardSummary
                            card={card}
                            onSelect={handleSelect}
                            className={`${checked.has(card.id) ? "border-highlight" : "border-white/10"}`}
                        />
                    )}
                />
                <NewCardModal
                    open={newOpen}
                    onOpenChange={setNewOpen}
                />
                <AddToDeckModal
                    open={addToDeckOpen}
                    onOpenChange={setAddToDeckOpen}
                    cardIds={checkedIds}
                    onAdded={clearSelection}
                />
            </div>
        </div>
    );
}