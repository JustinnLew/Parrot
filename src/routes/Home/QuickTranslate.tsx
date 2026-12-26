import { useEffect, useRef, useState, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, Play } from "lucide-react";
import { LanguagePicker } from "@/components/language/LanguagePicker";
import { useSettings } from "@/helpers/settings/useSettings";
import { getReadingProvider } from "@/helpers/readings";
import { speak } from "@/helpers/tts/webSpeech";
import { useCardCreate } from "@/services/cards/mutations";
import { CardData } from "@/services/cards/types";

// Matches the Rust TranslationPair struct, which has no id.
type IncomingPair = {
  source_text: string;
  translations: string[];
  source_lang: string;
  target_lang: string;
  created_at: number;
  note: string | null;
};
type Result = { key: string; text: string; source: string; target: string; options: string[]; note: string | null };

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

function ResultCard({ result, onRemove }: { result: Result; onRemove: () => void }) {
  const { mutateAsync: createTranslationCard } = useCardCreate();
  const [picked, setPicked] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [reversed, setReversed] = useState(false);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState("");
  const { source, target } = result;
  const main = result.options[picked];

  async function createCard() {
    setStatus("saving");
    setError("");
    try {
      // The chosen translation goes first, followed by the alternatives.
      const chosen = [main, ...result.options.filter((_, i) => i !== picked)];
      // Reversed cards have one answer: the original text.
      const data: CardData = reversed
        ? { kind: "translation", source_text: main, source_lang: target, target_lang: source, translations: [result.text], note: result.note }
        : { kind: "translation", source_text: result.text, source_lang: source, target_lang: target, translations: chosen, note: result.note };
      await createTranslationCard(data);
      setStatus("saved");
    } catch (e) {
      setError(`Couldn’t create the card. ${String(e)}`);
      setStatus("idle");
    }
  }

  const sourceSide = <Phrase text={result.text} lang={source} />;
  const translationSide = (
    <>
    <Phrase text={main} lang={target} />
    {result.options.length > 1 && (
      <>
        <button type="button" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}
          className="mt-2 flex items-center gap-1 rounded-md px-1 text-[11px] text-cyan-200/60 hover:bg-white/10">
          <ChevronDown size={13} className={expanded ? "rotate-180" : ""} />
          {result.options.length - 1} {result.options.length === 2 ? "alternative" : "alternatives"}
        </button>
        {expanded && (
          <ul className="mt-2 space-y-2 border-t border-white/10 pt-2">
            {result.options.map((option, i) => i !== picked && (
              <li key={result.key}>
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
      {error && <p role="alert" className="px-3 pt-2 text-sm text-rose-300">{error}</p>}
      <div className="flex justify-end gap-2 border-t border-white/10 px-3 py-2">
        <button type="button" className={`${button} mr-auto`} onClick={onRemove}>Remove</button>
        <button type="button" className={button} onClick={() => { setReversed((v) => !v); setStatus("idle"); }}>Reverse</button>
        <button type="button" className={button} onClick={createCard}
          disabled={status === "saving" || status === "saved"}>
          {status === "saving" ? "Creating…" : status === "saved" ? "Card created" : "Create card"}
        </button>
      </div>
    </article>
  );
}

export default function QuickTranslate() {
  const { settings } = useSettings();
  const [text, setText] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [translating, setTranslating] = useState(false);
  const [error, setError] = useState("");
  const requestRef = useRef(0);

  // Replaces the cards with one per pair that has a translation.
  function show(pairs: IncomingPair[]) {
    const usable = pairs.filter((p) => p.translations.length > 0);
    if (!usable.length) return;
    setResults(usable.map((p) => ({
      key: crypto.randomUUID(),
      text: p.source_text,
      source: p.source_lang,
      target: p.target_lang,
      options: p.translations,
      note: p.note,
    })));
  }

  // OCR and keyboard snippets pushed from the backend.
  useEffect(() => {
    const unlisten = listen<IncomingPair[]>("translations-added", (e) => {
      requestRef.current++;
      setTranslating(false);
      setError("");
      show(e.payload);
    });
    return () => { unlisten.then((fn) => fn()); };
  }, []);

  if (!settings) return null;
  const { source_lang: source, target_lang: target } = settings;

  async function translate() {
    const line = text.trim();
    if (!line) return;
    const id = ++requestRef.current;
    setTranslating(true);
    setError("");
    try {
      const translations = await invoke<string[]>("translate_text", { line, sourceLang: source, targetLang: target });
      if (id !== requestRef.current) return;
      show([{ source_text: line, translations, source_lang: source, target_lang: target, created_at: Date.now(), note: null }]);
    } catch (e) {
      if (id !== requestRef.current) return;
      setError(`Couldn’t translate. ${String(e)}`);
    }
    setTranslating(false);
    setText("");
  }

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
        <button type="button" className={button} onClick={translate} disabled={!text.trim() || translating}>
          {translating ? "Translating…" : "Translate"}
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-rose-300">{error}</p>}

      <AnimatePresence initial={false}>
        {results.map((result) => (
          <motion.div key={result.key} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <ResultCard result={result}
              onRemove={() => setResults((all) => all.filter((r) => r.key !== result.key))} />
          </motion.div>
        ))}
      </AnimatePresence>
    </section>
  );
}