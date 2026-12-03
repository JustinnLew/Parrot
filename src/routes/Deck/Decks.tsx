import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { ToolBar, ToolButton } from "../ToolBar";
import { Plus } from "lucide-react";
import NewDeckModal from "@/components/modals/NewDeckModal";
import { invoke } from "@tauri-apps/api/core";
import SearchBar from "@/components/SearchBar";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import DeckCard from "./DeckCard";
import DeckHome from "./DeckHome";

export type Deck = {
    id: number;
    title: string;
    created_at: number;
    description: string;
};

export default function Decks({ visible }: { visible: boolean }) {
    const [decks, setDecks] = useState<Deck[]>([]);
    const [newOpen, setNewOpen] = useState<boolean>(false);
    const [selected, setSelected] = useState<Deck | null>(null);

    const [, tick] = useReducer((n: number) => n + 1, 0);
    useEffect(() => {
    const t = window.setInterval(tick, 60_000);
    return () => window.clearInterval(t);
    }, []);

    /* ---------- pagination ---------- */

    const [hasMore, setHasMore] = useState(true);
    const cursorRef = useRef<number | null>(null);
    const loadingRef = useRef(false);
    const scrollRef = useRef<HTMLElement>(null);
    const sentinelRef = useRef<HTMLDivElement>(null);

    const loadMore = useCallback(async () => {
        if (loadingRef.current) return;
        loadingRef.current = true;
        try {
            const page = await invoke<Deck[]>("deck_list", {
            cursor: cursorRef.current,
            });
            if (page.length > 0) {
            cursorRef.current = page[page.length - 1].id;
            setDecks((prev) => {
                const seen = new Set(prev.map((d) => d.id));
                return [...prev, ...page.filter((d) => !seen.has(d.id))];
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
    }, [hasMore, loadMore, decks.length]);


    function scrollToDeck(id: number) {
        const el = document.getElementById(`deck-${id}`);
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

    return (
        <div className={`flex min-h-0 flex-1 flex-col ${visible ? "" : "hidden"}`}>
            {selected ? <DeckHome deck={selected} onClose={() => setSelected(null)}/> :
            <>
            <ToolBar className="flex flex-wrap px-4 gap-2 pb-2 pt-1">
                <ToolButton
                icon={Plus}
                label="New"
                onClick={() => setNewOpen(true)}
                />
            </ToolBar>
            <SearchBar
                items={decks}
                getKey={(d) => d.id}
                getText={(d) => d.title}
                onSelect={(d) => scrollToDeck(d.id)}
                />
            <MotionConfig reducedMotion="user">
            <section
              ref={scrollRef}
              className="scroll-glass relative flex-1 space-y-2 overflow-y-auto px-4 pb-4 overflow-x-hidden"
              >
              <AnimatePresence initial={false} mode="popLayout">
                {decks.map((deck) => (
                    <motion.div
                    id={`deck-${deck.id}`}
                    key={deck.id}
                    layout="position"
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, x: 48, scale: 0.92, transition: { duration: 0.18 } }}
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  >
                    <DeckCard
                        key={deck.id}
                        deck={deck}
                        onOpen={() => {setSelected(deck)}}
                        onDelete={async (id) => {
                            await invoke("deck_delete", { deckId: id })
                            .then(() => setDecks((prev) => prev.filter((d) => d.id !== id)))
                            .catch()
                        }}
                        />
                  </motion.div>
                ))}
              </AnimatePresence>

              {!hasMore && decks.length === 0 && (
                  <p className="pt-8 text-center text-sm text-cyan-200/50">
                  No decks yet...
                </p>
              )}

              {hasMore && <div ref={sentinelRef} className="h-px" />}
            </section>
          </MotionConfig>
          <NewDeckModal
          open={newOpen}
          onOpenChange={setNewOpen}
          onCreate={async ({ title, description }) => {
              const id = await invoke<number>("deck_create", { title, description });
              setDecks((prev) => [
                  {
                      id,
                      title,
                      description,
                      created_at: Math.floor(Date.now() / 1000),
                    },
                  ...prev,
                ]);
            }}
            />
            </>
        }
        </div>
    )
}