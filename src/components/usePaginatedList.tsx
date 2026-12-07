// hooks/usePaginatedList.ts
import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

type Options = {
  command: string;
  idPrefix: string;
  highlightClass?: string[];
};

export function usePaginatedList<T extends { id: number }>({
  command,
  idPrefix,
  highlightClass = ["ring-2", "ring-highlight"],
}: Options) {
  const [items, setItems] = useState<T[]>([]);
  const [hasMore, setHasMore] = useState(true);

  const cursorRef = useRef<number | null>(null);
  const loadingRef = useRef(false);
  const scrollRef = useRef<HTMLElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const loadMore = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    try {
      const page = await invoke<T[]>(command, { cursor: cursorRef.current });
      if (page.length > 0) {
        cursorRef.current = page[page.length - 1].id;
        setItems((prev) => {
          const seen = new Set(prev.map((i) => i.id));
          return [...prev, ...page.filter((i) => !seen.has(i.id))];
        });
      } else {
        setHasMore(false);
      }
    } catch (e) {
      console.error(e);
    } finally {
      loadingRef.current = false;
    }
  }, [command]);

  useEffect(() => {
    const root = scrollRef.current;
    const el = sentinelRef.current;
    if (!root || !el || !hasMore) return;

    const io = new IntersectionObserver(
      (entries) => entries[0].isIntersecting && loadMore(),
      { root, rootMargin: "200px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, loadMore, items.length]);


  const prepend = useCallback((incoming: T[]) => {
    setItems((prev) => {
      const seen = new Set(prev.map((i) => i.id));
      return [...incoming.filter((i) => !seen.has(i.id)), ...prev];
    });
  }, []);

  const remove = useCallback((id: number) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const scrollToItem = useCallback(
    (id: number) => {
      const el = document.getElementById(`${idPrefix}-${id}`);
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
      target.classList.add(...highlightClass);
      setTimeout(() => target.classList.remove(...highlightClass), 3000);
    },
    [idPrefix, highlightClass]
  );

  return {
    items, hasMore, idPrefix,
    scrollRef, sentinelRef,
    prepend, remove, scrollToItem,
    setItems,
  };
}

export type PaginatedListState<T extends { id: number }> =
  ReturnType<typeof usePaginatedList<T>>;