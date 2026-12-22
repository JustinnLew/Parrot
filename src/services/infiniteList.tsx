import { invoke } from "@tauri-apps/api/core";
import {
  infiniteQueryOptions,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";

type WithId = { id: number };

export function createInfiniteQuery<T extends WithId, C = number>({
  key,
  command,
  getCursor = (item: T) => item.id as C,
}: {
  key: string;
  command: string;
  getCursor?: (item: T) => C;
}) {
  type Data = InfiniteData<T[], C | null>;

  const all = () => [key] as const;

  const infinite = () =>
    infiniteQueryOptions({
      queryKey: [...all(), "infinite"] as const,
      queryFn: async ({ pageParam }): Promise<T[]> => {
        try {
          return (await invoke<T[] | null>(command, { cursor: pageParam })) ?? [];
        } catch {
          throw new Error(`${command} failed`);
        }
      },
      initialPageParam: null as C | null,
      getNextPageParam: (lastPage) =>
        lastPage.length > 0 ? getCursor(lastPage[lastPage.length - 1]) : undefined,
      staleTime: Infinity,
    });

  const prepend = (qc: QueryClient, incoming: T[]) =>
    qc.setQueryData<Data>(infinite().queryKey, (old) => {
      if (!old) return old;
      const seen = new Set(old.pages.flat().map((i) => i.id));
      const fresh = incoming.filter((i) => !seen.has(i.id));
      if (fresh.length === 0) return old;
      const [first = [], ...rest] = old.pages;
      return { ...old, pages: [[...fresh, ...first], ...rest] };
    });

  const remove = (qc: QueryClient, id: number) =>
    qc.setQueryData<Data>(infinite().queryKey, (old) => {
      if (!old) return old;
      const pages: T[][] = [];
      const pageParams: (C | null)[] = [];
      old.pages.forEach((page, i) => {
        const next = page.filter((item) => item.id !== id);
        // Drop emptied pages: an empty last page would flip hasNextPage to false
        if (next.length > 0 || old.pages.length === 1) {
          pages.push(next);
          pageParams.push(old.pageParams[i]);
        }
      });
      return { pages, pageParams };
    });

  const update = (qc: QueryClient, id: number, fn: (item: T) => T) =>
    qc.setQueryData<Data>(infinite().queryKey, (old) => {
      if (!old) return old;
      let changed = false;
      const pages = old.pages.map((page) => {
        const i = page.findIndex((x) => x.id === id);
        if (i === -1) return page; // untouched pages keep their identity
        changed = true;
        const next = page.slice();
        next[i] = fn(page[i]);
        return next;
      });
      return changed ? { ...old, pages } : old;
    });

  return { all, infinite, prepend, remove, update };
}

export type PagedQuery<T extends WithId, C> = ReturnType<typeof createInfiniteQuery<T, C>>;