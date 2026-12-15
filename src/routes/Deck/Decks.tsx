import { useEffect, useReducer, useState } from "react";
import { ToolBar, ToolButton } from "../../components/ToolBar";
import { Plus } from "lucide-react";
import NewDeckModal from "@/components/modals/NewDeckModal";
import { invoke } from "@tauri-apps/api/core";
import SearchBar from "@/components/SearchBar";
import DeckCard from "./DeckCard";
import DeckPage from "./DeckPage";
import PaginatedList from "@/components/PaginatedList";
import { useDeckList } from "@/services/decks/useDeckList";
import { Deck } from "@/services/decks/types";

export default function Decks({ visible }: { visible: boolean }) {
    const [newOpen, setNewOpen] = useState<boolean>(false);
    const [selected, setSelected] = useState<Deck | null>(null);

    const [, tick] = useReducer((n: number) => n + 1, 0);
    useEffect(() => {
    const t = window.setInterval(tick, 60_000);
    return () => window.clearInterval(t);
    }, []);

    const list = useDeckList();

    return (
        <div className={`flex min-h-0 flex-1 flex-col ${visible ? "" : "hidden"}`}>
            {selected && <DeckPage deck={selected} onClose={() => setSelected(null)} />}
        <div className={`flex min-h-0 flex-1 flex-col ${selected ? "hidden" : ""}`}>
            <ToolBar className="flex flex-wrap px-4 gap-2 pb-2 pt-1">
                <ToolButton
                icon={Plus}
                label="New"
                onClick={() => setNewOpen(true)}
                />
            </ToolBar>
            <SearchBar
                items={list.items}
                getKey={(d) => d.id}
                getText={(d) => d.title}
                onSelect={(d) => list.scrollToItem(d.id)}
            />
            <PaginatedList
                items={list.items}
                scrollRef={list.scrollRef}
                sentinelRef={list.sentinelRef}
                hasMore={list.hasMore}
                idPrefix={list.idPrefix}
                className="pb-4"
                emptyMessage="No decks yet..."
                renderItem={(deck) => (
                <DeckCard
                deck={deck}
                onOpen={() => setSelected(deck)}
                onDelete={async (id) => {
                    try {
                        await invoke("deck_delete", { deckId: id });
                        list.remove(id);
                    } catch (e) {
                        console.error(e);
                    }
                }}
                />
            )}
            />
            <NewDeckModal
                open={newOpen}
                onOpenChange={setNewOpen}
                onCreate={async ({ title, description }) => {
                    const id = await invoke<number>("deck_create", { title, description });
                    list.prepend([
                        {
                            id,
                            title,
                            description,
                            created_at: Math.floor(Date.now() / 1000),
                        }
                    ]);
                }}
            />
            </div>
        </div>
    )
}