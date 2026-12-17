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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useDeckCreate } from "@/services/decks/mutations";

export type NewDeckValues = {
    title: string;
    description: string;
};

const fieldClass =
    "border-white/40 bg-white/4 text-sm text-white placeholder:text-white/30 " +
    "focus-visible:border-purple-400/70 focus-visible:ring-purple-400/30";

export default function NewDeckModal({
    open,
    onOpenChange,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const create = useDeckCreate();
    const canSubmit = title.trim() !== "" && !create.isPending;

    function handleOpenChange(next: boolean) {
        if (create.isPending) return;
        if (!next) {
            setTitle("");
            setDescription("");
            create.reset();
        }
        onOpenChange(next);
    }

    function onSubmit(e: React.SubmitEvent) {
        e.preventDefault();
        if (!canSubmit) return;
        create.mutate(
            { title: title.trim(), description: description.trim() },
            { onSuccess: () => handleOpenChange(false) },
        );
    }


    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent
                className="overflow-hidden rounded-2xl bg-blue-800/10 p-0 border-2 border-purple-300/80
                    backdrop-blur-xl sm:max-w-md w-4/5 text-white"
            >
                <form onSubmit={onSubmit}>
                    <DialogHeader className="bg-cyan-400/10 px-5 py-4 text-left">
                        <DialogTitle className="text-base font-medium text-white">
                            New deck
                        </DialogTitle>
                        <DialogDescription className="text-sm text-cyan-100/70">
                            Give your deck a name
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-4 px-5 pt-4">
                        <div className="grid gap-2">
                            <Label htmlFor="deck-title" className="text-xs text-cyan-100/70">
                                Title
                            </Label>
                            <Input
                                id="deck-title"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                className={fieldClass}
                                autoFocus
                                autoComplete="off"
                            />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="deck-description" className="text-xs text-cyan-100/70">
                                Description
                            </Label>
                            <Textarea
                                id="deck-description"
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                className={`${fieldClass} resize-none`}
                                rows={3}
                                placeholder="Optional"
                            />
                        </div>
                    </div>
                    {create.isError && (
                        <p role="alert" className="px-5 pt-3 text-sm text-red-300">
                            {String(create.error)}
                        </p>
                    )}

                    <DialogFooter className="bg-transparent border-0">
                        <div className="bg-cyan-400/10 flex w-full justify-between px-4 py-3 text-white">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() => handleOpenChange(false)}
                                disabled={create.isPending}
                                className="bg-red-400/50 hover:bg-red-400/60 cursor-pointer
                                transition duration-200 ease-in-out hover:scale-110"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                variant="outline"
                                disabled={!canSubmit}
                                className="bg-cyan-400/50 hover:bg-emerald-400/60 disabled:opacity-40 cursor-pointer
                                transition duration-200 ease-in-out hover:scale-105"
                            >
                                {create.isPending ? "Creating…" : "Create deck"}
                            </Button>
                        </div>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}