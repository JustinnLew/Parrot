import { useState } from "react";
import { Plus, X } from "lucide-react";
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
import { useCardCreate } from "@/services/cards/mutations";
import type { CardData } from "@/services/cards/types";
import LanguageSelect from "../language/LanguageSelect";
import { invoke } from "@tauri-apps/api/core";

type Kind = CardData["kind"];

const fieldClass =
    "border-white/40 bg-white/4 text-sm text-white placeholder:text-white/30 " +
    "focus-visible:border-purple-400/70 focus-visible:ring-purple-400/30";

const KINDS: { value: Kind; label: string }[] = [
    { value: "translation", label: "Translation" },
    { value: "custom", label: "Custom" },
];

export default function NewCardModal({
    open,
    onOpenChange,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const [kind, setKind] = useState<Kind>("translation");

    // translation
    const [sourceText, setSourceText] = useState("");
    const [sourceLang, setSourceLang] = useState("");
    const [targetLang, setTargetLang] = useState("");
    const [translations, setTranslations] = useState<string[]>([""]);
    const [translating, setTranslating] = useState(false);
    const [translateFailed, setTranslateFailed] = useState(false);

    const langsReady = !!sourceLang && !!targetLang;

    async function translateSource() {
        const line = sourceText.trim();
        if (kind !== "translation" || !line || !langsReady) return;

        setTranslating(true);
        setTranslateFailed(false);
        try {
            const result = await invoke<string[]>("translate_text", { line, sourceLang, targetLang });
            const cleaned = result.map((s) => s.trim()).filter(Boolean);
            if (cleaned.length) setTranslations(cleaned);
        } catch {
            setTranslateFailed(true);
        } finally {
            setTranslating(false);
        }
    }

    // custom
    const [front, setFront] = useState("");
    const [back, setBack] = useState("");

    const create = useCardCreate();

    // Same rules as CardData::validate on the Rust side, plus required languages
    function buildData(): CardData | null {
        if (kind === "translation") {
            const cleaned = translations.map((t) => t.trim()).filter(Boolean);
            if (!sourceText.trim() || !sourceLang.trim() || !targetLang.trim() || cleaned.length === 0) {
                return null;
            }
            return {
                kind: "translation",
                source_text: sourceText.trim(),
                source_lang: sourceLang.trim(),
                target_lang: targetLang.trim(),
                translations: cleaned,
                note: null, // notes are ignored for now
            };
        }
        if (!front.trim() || !back.trim()) return null;
        return { kind: "custom", front: front.trim(), back: back.trim() };
    }

    const data = buildData();
    const canSubmit = data !== null && !create.isPending;

    function resetForm() {
        setKind("translation");
        setSourceText("");
        setSourceLang("");
        setTargetLang("");
        setTranslations([""]);
        setFront("");
        setBack("");
        setTranslating(false);
        setTranslateFailed(false);
        create.reset();
    }

    function handleOpenChange(next: boolean) {
        if (create.isPending) return;
        if (!next) resetForm();
        onOpenChange(next);
    }

    function onSubmit(e: React.SubmitEvent) {
        e.preventDefault();
        if (!data || create.isPending) return;
        create.mutate(data, { onSuccess: () => handleOpenChange(false) });
    }

    const setTranslationAt = (i: number, value: string) =>
        setTranslations((prev) => prev.map((t, idx) => (idx === i ? value : t)));
    const removeTranslationAt = (i: number) =>
        setTranslations((prev) => prev.filter((_, idx) => idx !== i));

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogContent
                className="overflow-hidden rounded-2xl bg-blue-800/10 p-0 border-2 border-purple-300/80
                    backdrop-blur-xl sm:max-w-md w-4/5 text-white"
            >
                <form onSubmit={onSubmit}>
                    <DialogHeader className="bg-cyan-400/10 px-5 py-4 text-left">
                        <DialogTitle className="text-base font-medium text-white">
                            New card
                        </DialogTitle>
                        <DialogDescription className="text-sm text-cyan-100/70">
                            Create a card for study
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid max-h-[60vh] gap-4 overflow-y-auto px-5 pt-4 scroll-glass">
                        <div
                            role="radiogroup"
                            aria-label="Card type"
                            className="grid grid-cols-2 gap-1 rounded-xl border border-white/20 bg-white/4 p-1"
                        >
                            {KINDS.map((k) => (
                                <button
                                    key={k.value}
                                    type="button"
                                    role="radio"
                                    aria-checked={kind === k.value}
                                    onClick={() => setKind(k.value)}
                                    className={`cursor-pointer rounded-lg py-1.5 text-sm transition-colors
                                        focus-visible:outline-2 focus-visible:outline-cyan-300/60 ${
                                        kind === k.value
                                            ? "bg-cyan-400/30 text-white"
                                            : "text-white/50 hover:bg-white/10 hover:text-white/80"
                                    }`}
                                >
                                    {k.label}
                                </button>
                            ))}
                        </div>

                        {kind === "translation" ? (
                            <>
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="grid gap-2">
                                        <Label htmlFor="card-source-lang" className="text-xs text-cyan-100/70">
                                            From
                                        </Label>
                                        <LanguageSelect
                                            id="card-source-lang"
                                            value={sourceLang}
                                            onChange={setSourceLang}
                                            className={fieldClass}
                                            disabledCode={targetLang}
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="card-target-lang" className="text-xs text-cyan-100/70">
                                            To
                                        </Label>
                                        <LanguageSelect
                                            id="card-target-lang"
                                            value={targetLang}
                                            onChange={setTargetLang}
                                            className={fieldClass}
                                            disabledCode={sourceLang}
                                        />
                                    </div>
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="card-source" className="text-xs text-cyan-100/70">
                                        Source text
                                    </Label>
                                    <Textarea
                                        id="card-source"
                                        value={sourceText}
                                        onChange={(e) => setSourceText(e.target.value)}
                                        onBlur={translateSource}
                                        disabled={!langsReady}
                                        placeholder={langsReady ? undefined : "Choose both languages first"}
                                        className={`${fieldClass} resize-none disabled:cursor-not-allowed`}
                                        rows={2}
                                    />
                                </div>

                                <div className="grid gap-2">
                                    <Label className="text-xs text-cyan-100/70">Translations</Label>
                                    <span className="text-xs text-cyan-200/50">
                                        {translating && "Translating…"}
                                        {translateFailed && (
                                            <span className="text-amber-200/80">Couldn't auto-translate. Type it in.</span>
                                        )}
                                    </span>
                                    {translations.map((t, i) => (
                                        // eslint-disable-next-line @eslint-react/no-array-index-key
                                        <div key={`${i}`} className="flex items-center gap-2">
                                            <Input
                                                value={t}
                                                onChange={(e) => setTranslationAt(i, e.target.value)}
                                                className={fieldClass}
                                                aria-label={`Translation ${i + 1}`}
                                                placeholder={i === 0 ? "Main translation" : "Alternative"}
                                                autoComplete="off"
                                            />
                                            {translations.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => removeTranslationAt(i)}
                                                    aria-label={`Remove translation ${i + 1}`}
                                                    className="shrink-0 cursor-pointer rounded-md p-1.5 text-cyan-200/40 transition-colors
                                                        hover:bg-rose-400/15 hover:text-rose-300
                                                        focus-visible:outline-2 focus-visible:outline-rose-300/60"
                                                >
                                                    <X size={14} strokeWidth={1.75} />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                    <button
                                        type="button"
                                        onClick={() => setTranslations((prev) => [...prev, ""])}
                                        className="flex w-fit cursor-pointer items-center gap-1 rounded-md px-1 py-0.5 text-xs
                                            text-cyan-200/60 transition-colors hover:bg-white/10 hover:text-cyan-100
                                            focus-visible:outline-2 focus-visible:outline-cyan-300/60"
                                    >
                                        <Plus size={13} strokeWidth={1.75} />
                                        Add alternative
                                    </button>
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="grid gap-2">
                                    <Label htmlFor="card-front" className="text-xs text-cyan-100/70">
                                        Front
                                    </Label>
                                    <Textarea
                                        id="card-front"
                                        value={front}
                                        onChange={(e) => setFront(e.target.value)}
                                        className={`${fieldClass} resize-none`}
                                        rows={3}
                                        autoFocus
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="card-back" className="text-xs text-cyan-100/70">
                                        Back
                                    </Label>
                                    <Textarea
                                        id="card-back"
                                        value={back}
                                        onChange={(e) => setBack(e.target.value)}
                                        className={`${fieldClass} resize-none`}
                                        rows={3}
                                    />
                                </div>
                            </>
                        )}
                    </div>

                    {create.isError && (
                        <p role="alert" className="px-5 pt-3 text-sm text-red-300">
                            {String(create.error)}
                        </p>
                    )}

                    <DialogFooter className="bg-transparent border-0 pt-4">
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
                                {create.isPending ? "Creating…" : "Create card"}
                            </Button>
                        </div>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
