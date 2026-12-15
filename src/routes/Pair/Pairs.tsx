import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { MotionConfig } from "motion/react";
import AddToDeckModal from "@/components/modals/AddToDeckModal";
import { LanguagePicker } from "@/components/language/LanguagePicker";
import { Eye, EyeOff, Square, SquareCheck } from "lucide-react";
import { ToolBar, ToolButton } from "@/components/ToolBar";
import SearchBar from "@/components/SearchBar";
import TranslationCard from "./TranslationCard";
import SelectionBar from "@/components/SelectionBar";
import PaginatedList from "@/components/PaginatedList";
import { usePairList } from "@/services/pairs/usePairList";
import { TranslationPair } from "@/services/pairs/types";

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
      /* */
    }
  }, [visible]);

  return [visible, setVisible] as const;
}

export default function Pairs({ visible }: { visible: boolean }) {
      const [showReadings, setShowReadings] = useReadingsVisible();
      const [multiSelect, setMultiSelect] = useState<boolean>(false);
      const [checked, setChecked] = useState<Set<number>>(() => new Set());
      const [addOpen, setAddOpen] = useState(false);
      const liveIdsRef = useRef<Set<number>>(new Set());

      const [, tick] = useReducer((n: number) => n + 1, 0);
      useEffect(() => {
        const t = window.setInterval(tick, 60_000);
        return () => window.clearInterval(t);
      }, []);

      const list = usePairList();

      /* ---------- live additions ---------- */

      useEffect(() => {
        const unlisten = listen<TranslationPair[]>("translations-added", (e) => {
          e.payload.forEach((p) => liveIdsRef.current.add(p.id));
          list.prepend(e.payload);
        });
        return () => { unlisten.then((fn) => fn()); };
      }, [list, list.prepend]);

      /* ---------- delete ---------- */

      const deletePair = useCallback(async (id: number) => {
        try {
          await invoke("delete_translation_pairs", { pairIds: [id] });
          list.remove(id);
          setChecked((prev) => { return new Set([...prev].filter((i) => i !== id))});
        } catch (e) {
          console.error("Failed to delete pair", e);
        }
      }, [list]);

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
        await invoke("deck_add_pairs", { deckId, pairIds: Array.from(checked) });
        setChecked(new Set());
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
            items={list.items}
            getKey={(p) => p.id}
            getText={(p) => p.source_text}
            onSelect={(p) => list.scrollToItem(p.id)}
            extraOptions={(q) => [
                {
                    key: "translate",
                    label: `Translate "${q}"`,
                    busyLabel: "Translating…",
                    onSelect: (text) => invoke("snip_confirm", { lines: [text] }),
                },
            ]}
        />
          <PaginatedList
            items={list.items}
            scrollRef={list.scrollRef}
            sentinelRef={list.sentinelRef}
            hasMore={list.hasMore}
            idPrefix={list.idPrefix}
            className={`${multiSelect ? "pb-20" : "pb-4"}`}
            emptyMessage="No translations yet..."
            getItemProps={(pair) => ({
              className: multiSelect ? "cursor-pointer" : undefined,
              initial: liveIdsRef.current.has(pair.id)
                ? { opacity: 0, y: -16, scale: 0.96 }
                : { opacity: 0 },
                onClick: (e) => {
                  if (!multiSelect) return;
                if ((e.target as HTMLElement).closest("button")) return;
                toggleChecked(pair.id);
              },
            })}
            renderItem={(pair) => (
              <TranslationCard
                pair={pair}
                showReadings={showReadings}
                onDelete={deletePair}
                selected={checked.has(pair.id)}
                />
            )}
          />

          <MotionConfig reducedMotion="user">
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