import { useCallback, useEffect, useRef } from "react";
import { useInfiniteQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { Cursor, PagedQuery } from "./infiniteList";

type WithId = { id: number };

const HIGHLIGHT = ["ring-2", "ring-highlight"];
const EMPTY: never[] = [];

// Module-level so `select` keeps a stable identity across renders
function flattenUnique<T extends WithId>(data: InfiniteData<T[], Cursor>): T[] {
  const seen = new Set<number>();
  return data.pages.flat().filter((i) => {
    if (seen.has(i.id)) return false;
    seen.add(i.id);
    return true;
  });
}

export function useInfiniteList<T extends WithId>(
  paged: PagedQuery<T>,
  { idPrefix }: { idPrefix: string }
) {
  const qc = useQueryClient();
  const scrollRef = useRef<HTMLElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const { data, hasNextPage, isFetchingNextPage, fetchNextPage, ...query } =
    useInfiniteQuery({ ...paged.infinite(), select: flattenUnique<T> });

  const items = data ?? (EMPTY as T[]);

  useEffect(() => {
    const root = scrollRef.current;
    const el = sentinelRef.current;
    if (!root || !el || !hasNextPage) return;

    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !isFetchingNextPage) fetchNextPage();
      },
      { root, rootMargin: "200px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, items.length]);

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
      target.classList.add(...HIGHLIGHT);
      setTimeout(() => target.classList.remove(...HIGHLIGHT), 3000);
    },
    [idPrefix]
  );

  const prepend = useCallback((incoming: T[]) => paged.prepend(qc, incoming), [qc, paged]);
  const remove = useCallback((id: number) => paged.remove(qc, id), [qc, paged]);

  return {
    items,
    hasMore: !!hasNextPage,
    isFetchingNextPage,
    idPrefix,
    scrollRef,
    sentinelRef,
    prepend,
    remove,
    scrollToItem,
    ...query,
  };
}