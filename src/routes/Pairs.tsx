import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { ToolBar , ToolButton } from "./ToolBar";
import TranslationCard from "./TranslationCard";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import SearchBar from "../components/SearchBar";
import SelectionBar from "../components/SelectionBar";
import AddToDeckModal from "@/components/modals/AddToDeckModal";
import { LanguagePicker } from "@/components/language/LanguagePicker";
import { Eye, EyeOff, Square, SquareCheck } from "lucide-react";

export type TranslationPair = {
  id: number;
  created_at: number;
  note: string | null;
  source_text: string;
  source_lang: string;
  target_lang: string;
  translations: string[];
};

const READINGS_KEY = "parrot:readings-visible";

function useReadingsVisible() {
  const [visible, setVisible] = useState(() => {
    try {
      return localStorage.getItem(READINGS_KEY) !== "0";
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(READINGS_KEY, visible ? "1" : "0");
    } catch {
      /* storage unavailable: ignore */
    }
  }, [visible]);

  return [visible, setVisible] as const;
}

export default function Pairs({ visible }: { visible: boolean }) {
      const [pairs, setPairs] = useState<TranslationPair[]>([]);
      const [hasMore, setHasMore] = useState(true);
      const [showReadings, setShowReadings] = useReadingsVisible();
      const [multiSelect, setMultiSelect] = useState<boolean>(false);
      const [checked, setChecked] = useState<Set<number>>(new Set());
      const [addOpen, setAddOpen] = useState(false);

      // re-render once a minute so "5m" style timestamps stay fresh
      const [, tick] = useReducer((n: number) => n + 1, 0);
      useEffect(() => {
        const t = window.setInterval(tick, 60_000);
        return () => window.clearInterval(t);
      }, []);

      /* ---------- pagination ---------- */

      const cursorRef = useRef<number | null>(null);
      const loadingRef = useRef(false);
      const scrollRef = useRef<HTMLElement>(null);
      const sentinelRef = useRef<HTMLDivElement>(null);
      const liveIds = useRef<Set<number>>(new Set());

      const loadMore = useCallback(async () => {
        if (loadingRef.current) return;
        loadingRef.current = true;
        try {
          const page = await invoke<TranslationPair[]>("get_translation_pairs", {
            cursor: cursorRef.current,
          });
          if (page.length > 0) {
            cursorRef.current = page[page.length - 1].id;
            setPairs((prev) => {
              const seen = new Set(prev.map((p) => p.id));
              return [...prev, ...page.filter((p) => !seen.has(p.id))];
            });
          }
          if (page.length === 0) setHasMore(false);
        } catch (e) {
          console.error(e);
        } finally {
          loadingRef.current = false;
        }
      }, []);

      useEffect(() => {
        const root = scrollRef.current;
        const el = sentinelRef.current;
        if (!root || !el || !hasMore) return;

        const io = new IntersectionObserver(
          (entries) => {
            if (entries[0].isIntersecting) loadMore();
          },
          { root, rootMargin: "200px" }
        );
        io.observe(el);
        return () => io.disconnect();
      }, [hasMore, loadMore, pairs.length]);

      /* ---------- live additions ---------- */

      useEffect(() => {
        const unlisten = listen<TranslationPair[]>("translations-added", (event) => {
          event.payload.forEach((p) => liveIds.current.add(p.id));
          setPairs((prev) => {
            const seen = new Set(prev.map((p) => p.id));
            const fresh = event.payload.filter((p) => !seen.has(p.id));
            return [...fresh, ...prev];
          });
        });

        return () => {
          unlisten.then((fn) => fn());
        };
      }, []);

      /* ---------- delete ---------- */

      const deletePair = useCallback(async (id: number) => {
        try {
          await invoke("delete_translation_pairs", { pairIds: [id] });
          setPairs((prev) => prev.filter((p) => p.id !== id));
          setChecked((prev) => { return new Set([...prev].filter((i) => i !== id))});
        } catch (e) {
          console.error("Failed to delete pair", e);
        }
      }, []);

      /* ---------- multi-select ---------- */

      const toggleChecked = useCallback((id: number) => {
        setChecked((prev) => {
          const next = new Set(prev);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        });
      }, []);

      async function addToDeck(deckId: number) {
        // await invoke("deck_add_pairs", { deckId, pairIds: Array.from(checked) });
        setChecked(new Set());
      }

      // SearchBar onSelect
      function scrollToPair(id: number) {
          const el = document.getElementById(`pair-${id}`);
          const container = scrollRef.current;
          if (!el || !container) return;

          const elRect = el.getBoundingClientRect();
          const cRect = container.getBoundingClientRect();
          const top =
              container.scrollTop +
              (elRect.top - cRect.top) -
              (container.clientHeight - elRect.height) / 2;

          container.scrollTo({ top, behavior: "smooth" });

          const target = (el.firstElementChild as HTMLElement) ?? el;
          target.classList.add("ring-2", "ring-purple-300/80");
          setTimeout(() => target.classList.remove("ring-2", "ring-purple-300/80"), 3000);
      }

      /* ---------- render ---------- */

      return (
        <div className={`relative flex min-h-0 flex-1 flex-col ${visible ? "" : "hidden"}`}>
          <ToolBar className="flex flex-wrap px-4 gap-2 pb-2 pt-1">
            <LanguagePicker />
            <ToolButton
              icon={showReadings ? Eye : EyeOff}
              label="Readings"
              pressed={showReadings}
              onClick={() => setShowReadings((v) => !v)}
            />
            <ToolButton
              icon={multiSelect ? SquareCheck : Square}
              label="Multi-Select"
              pressed={multiSelect}
              onClick={() => { setMultiSelect(!multiSelect); setChecked(new Set())}}
            />
          </ToolBar>
          <SearchBar
            items={pairs}
            getKey={(p) => p.id}
            getText={(p) => p.source_text}
            onSelect={(p) => scrollToPair(p.id)}
            extraOptions={(q) => [
                {
                    key: "translate",
                    label: `Translate "${q}"`,
                    busyLabel: "Translating…",
                    onSelect: (text) => invoke("snip_confirm", { lines: [text] }),
                },
            ]}
        />

          <MotionConfig reducedMotion="user">
            <section
              ref={scrollRef}
              className={`scroll-glass relative flex-1 space-y-2 overflow-y-auto px-4 overflow-x-hidden ${
                checked.size > 0 ? "pb-20" : "pb-4"
              }`}
            >
              <AnimatePresence initial={false} mode="popLayout">
                {pairs.map((pair) => (
                  <motion.div
                    id={`pair-${pair.id}`}
                    key={pair.id}
                    layout="position"
                    className={multiSelect ? "cursor-pointer" : undefined}
                    initial={
                      liveIds.current.has(pair.id)
                        ? { opacity: 0, y: -16, scale: 0.96 }
                        : { opacity: 0 }
                    }
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, x: 48, scale: 0.92, transition: { duration: 0.18 } }}
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    onClick={(e) => {
                      if (multiSelect) {
                        if ((e.target as HTMLElement).closest("button")) return;
                        toggleChecked(pair.id);
                      }
                    }}
                  >
                    <TranslationCard
                      pair={pair}
                      showReadings={showReadings}
                      onDelete={deletePair}
                      selected={checked.has(pair.id)}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>

              {!hasMore && pairs.length === 0 && (
                <p className="pt-8 text-center text-sm text-cyan-200/50">
                  No translations yet...
                </p>
              )}

              {hasMore && <div ref={sentinelRef} className="h-px" />}
            </section>

            <SelectionBar
              count={checked.size}
              onAddToDeck={() => setAddOpen(true)}
              onClear={() => setChecked(new Set())}
            />
          </MotionConfig>

          <AddToDeckModal
            open={addOpen}
            onOpenChange={setAddOpen}
            count={checked.size}
            onConfirm={addToDeck}
          />
        </div>
      );
}