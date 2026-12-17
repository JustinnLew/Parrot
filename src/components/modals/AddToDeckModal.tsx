import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import SearchBar from "@/components/SearchBar";
import DeckCard from "@/routes/Deck/DeckCard";
import { Deck } from "@/services/decks/types";
import { useDeckList } from "@/services/decks/useDeckList";
import { useDeckAddPairs } from "@/services/decks/mutations";

export default function AddToDeckModal({
    open,
    onOpenChange,
    pairIds,
    onAdded,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    pairIds: number[];
    onAdded?: () => void;
}) {
    const [pickedId, setPickedId] = useState<number | null>(null);

    const decks = useDeckList();
    const addPairs = useDeckAddPairs();
    const count = pairIds.length;

    function handleOpenChange(next: boolean) {
        if (addPairs.isPending) return;
        if (!next) {
            setPickedId(null);
            addPairs.reset();
        }
        onOpenChange(next);
    }

    function pickFromSearch(deck: Deck) {
        setPickedId(deck.id);
        document
            .getElementById(`deck-pick-${deck.id}`)
            ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }

    function confirm() {
        if (pickedId === null || addPairs.isPending || count === 0) return;
        addPairs.mutate(
            { deckId: pickedId, pairIds },
            {
                onSuccess: () => {
                    onAdded?.();
                    handleOpenChange(false);
                },
            },
        );
    }

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent
                className="text-white overflow-hidden rounded-2xl
                bg-blue-800/10 p-0 border-2 border-purple-300/80 backdrop-blur-xl sm:max-w-md w-4/5"
            >
                <div>
                    <DialogHeader className="bg-cyan-400/10 px-5 py-4 text-left border-0">
                        <DialogTitle className="text-base font-medium">
                            Add to deck
                        </DialogTitle>
                        <DialogDescription className="text-sm text-cyan-100/70">
                            {count} {count === 1 ? "translation" : "translations"} selected
                        </DialogDescription>
                    </DialogHeader>

                    <div className="pt-3 text-white">
                        <SearchBar
                            items={decks.items}
                            getKey={(d) => d.id}
                            getText={(d) => d.title}
                            onSelect={pickFromSearch}
                            placeholder="Search decks..."
                        />
                    </div>

                    <div className="scroll-glass flex max-h-72 flex-col gap-2 overflow-y-auto px-5 pb-4">
                        {decks.items.map((deck) => (
                            <div
                                key={deck.id}
                                id={`deck-pick-${deck.id}`}
                                className="cursor-pointer"
                                onClick={() => setPickedId(deck.id)}
                            >
                                <DeckCard deck={deck} selected={deck.id === pickedId} />
                            </div>
                        ))}

                        {decks.items.length === 0 && (
                            <p className="py-6 text-center text-sm text-cyan-200/50">
                                {decks.isPending ? "Loading…" : "No decks yet. Create one in the Decks tab."}
                            </p>
                        )}
                    </div>

                    {addPairs.isError && (
                        <p role="alert" className="px-5 pb-3 text-sm text-red-300">
                            {String(addPairs.error)}
                        </p>
                    )}

                    <DialogFooter className="bg-transparent border-0 px-5 pb-4">
                        <div className="bg-cyan-400/10 flex w-full justify-between px-4 py-3 text-white">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() => handleOpenChange(false)}
                                disabled={addPairs.isPending}
                                className="bg-red-400/50 hover:bg-red-400/60 cursor-pointer
                                    transition duration-200 ease-in-out hover:scale-110"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                onClick={confirm}
                                disabled={pickedId === null || count === 0 || addPairs.isPending}
                                className="bg-cyan-400/50 hover:bg-emerald-400/60 disabled:opacity-40 cursor-pointer
                                    transition duration-200 ease-in-out hover:scale-105"
                            >
                                {addPairs.isPending ? "Adding…" : "Add to deck"}
                            </Button>
                        </div>
                    </DialogFooter>
                </div>
            </DialogContent>
        </Dialog>
    );
}