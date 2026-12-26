import { useRef, useState, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, Play } from "lucide-react";
import { LanguagePicker } from "@/components/language/LanguagePicker";
import { useSettings } from "@/helpers/settings/useSettings";
import { getReadingProvider } from "@/helpers/readings";
import { speak } from "@/helpers/tts/webSpeech";
import { useCardCreate } from "@/services/cards/mutations";
import { CardData } from "@/services/cards/types";

type Result = { text: string; source: string; target: string; options: string[] };

const button =
  "rounded-lg border border-white/10 px-3 py-1.5 text-sm text-cyan-100 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-cyan-300/60 disabled:opacity-40 disabled:hover:bg-transparent";

function Phrase({ text, lang, children }: { text: string; lang: string; children?: ReactNode }) {
  const reading = getReadingProvider(lang)?.annotate(text);
  return (
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        {children ?? <p lang={lang} className="text-sm leading-relaxed text-white">{text}</p>}
        {reading && <p className="mt-0.5 text-xs italic text-cyan-200/70">{reading}</p>}
      </div>
      <button type="button" onClick={() => speak(text, lang)} aria-label={`Play ${text}`} title="Audio"
        className="shrink-0 rounded-md p-1 text-cyan-200/40 hover:bg-emerald-400/15 hover:text-emerald-300 focus-visible:outline-2 focus-visible:outline-emerald-300/60">
        <Play size={14} strokeWidth={1.75} />
      </button>
    </div>
  );
}

export default function QuickTranslate() {
  const { mutateAsync: createTranslationCard } = useCardCreate();
  const { settings } = useSettings();
  const [text, setText] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [picked, setPicked] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [reversed, setReversed] = useState(false);
  const [status, setStatus] = useState<"idle" | "translating" | "saving" | "saved">("idle");
  const [error, setError] = useState("");
  const requestRef = useRef(0);
  if (!settings) return null;

  const { source_lang: source, target_lang: target } = settings;
  // A result only shows while the picker still matches the languages it was made with.
  const shown = result?.source === source && result.target === target ? result : null;
  const main = shown?.options[picked];

  async function translate() {
    const line = text.trim();
    if (!line) return;
    const id = ++requestRef.current;
    setStatus("translating");
    setError("");
    try {
      const options = await invoke<string[]>("translate_text", { line, sourceLang: source, targetLang: target });
      if (id !== requestRef.current) return;
      setResult({ text: line, source, target, options });
      setPicked(0);
      setExpanded(false);
      setReversed(false);
      setStatus("idle");
    } catch (e) {
      if (id !== requestRef.current) return;
      setError(`Couldn’t translate. ${String(e)}`);
      setStatus("idle");
    }
  }

  async function createCard() {
    if (!shown || !main) return;
    const id = requestRef.current;
    setStatus("saving");
    setError("");
    try {
      // The chosen translation goes first, followed by the alternatives.
      const chosen = [main, ...shown.options.filter((_, i) => i !== picked)];
      // Reversed cards have one answer: the original text.
      const data: CardData = reversed
        ? { kind: "translation", source_text: main, source_lang: target, target_lang: source, translations: [shown.text], note: null }
        : { kind: "translation", source_text: shown.text, source_lang: source, target_lang: target, translations: chosen, note: null };
      await createTranslationCard(data);
      if (id === requestRef.current) setStatus("saved");
    } catch (e) {
      if (id !== requestRef.current) return;
      setError(`Couldn’t create the card. ${String(e)}`);
      setStatus("idle");
    }
  }

  const sourceSide = shown && <Phrase text={shown.text} lang={source} />;
  const translationSide = shown && main && (
    <>
    <Phrase text={main} lang={target} />
    {shown.options.length > 1 && (
      <>
        <button type="button" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}
          className="mt-2 flex items-center gap-1 rounded-md px-1 text-[11px] text-cyan-200/60 hover:bg-white/10">
          <ChevronDown size={13} className={expanded ? "rotate-180" : ""} />
          {shown.options.length - 1} {shown.options.length === 2 ? "alternative" : "alternatives"}
        </button>
        {expanded && (
          <ul className="mt-2 space-y-2 border-t border-white/10 pt-2">
            {shown.options.map((option, i) => i !== picked && (
              <li key={option}>
                <Phrase text={option} lang={target}>
                  <button type="button" lang={target} title="Use this translation"
                    onClick={() => { setPicked(i); setStatus("idle"); }}
                    className="text-left text-sm text-white/90 hover:underline">
                    {option}
                  </button>
                </Phrase>
              </li>
            ))}
          </ul>
        )}
      </>
    )}
    </>
  );

  return (
    <section aria-label="Quick translate">
      <h2 className="mb-2 text-lg font-semibold">Quick translate</h2>
      <div className="mb-2"><LanguagePicker /></div>
      <div className="flex gap-2">
        <input
          className="w-64 min-w-0 rounded-lg border border-white/10 bg-white/4 px-2.5 py-1 text-sm focus-visible:outline-2 focus-visible:outline-cyan-300/60"
          aria-label="Text to translate" placeholder="Type something to translate" lang={source}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && translate()}
        />
        <button type="button" className={button} onClick={translate} disabled={!text.trim() || status === "translating"}>
          {status === "translating" ? "Translating…" : "Translate"}
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-rose-300">{error}</p>}

      <AnimatePresence initial={false}>
        {shown && main && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <article className="mt-3 overflow-hidden rounded-2xl border-2 border-white/10 backdrop-blur-sm">
              <div className="grid grid-cols-2 divide-x divide-white/10">
                <div className="bg-white/4 px-4 py-3">
                  <h3 className="mb-1 text-[11px] font-semibold text-cyan-200/60">Front</h3>
                  {reversed ? translationSide : sourceSide}
                </div>
                <div className="bg-cyan-400/10 px-4 py-3">
                  <h3 className="mb-1 text-[11px] font-semibold text-cyan-200/60">Back</h3>
                  {reversed ? sourceSide : translationSide}
                </div>
              </div>
              <div className="flex justify-end gap-2 border-t border-white/10 px-3 py-2">
                <button type="button" className={button} onClick={() => { setReversed((v) => !v); setStatus("idle"); }}>Reverse</button>
                <button type="button" className={button} onClick={createCard}
                  disabled={status === "saving" || status === "saved"}>
                  {status === "saving" ? "Creating…" : status === "saved" ? "Card created" : "Create card"}
                </button>
              </div>
            </article>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}