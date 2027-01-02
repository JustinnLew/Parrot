import { queryOptions, skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";
import type { Card } from "../cards/types";
import { cardsQuery } from "../cards/useCardList";

export type Dictionary = {
  id: number;
  code: string;
  title: string;
  sourceLang: string;
  targetLang: string;
};
export type Section = { id: number; dictionaryId: number; key: string; title: string, total: number; tracked: number };
export type EntryStatus = "none" | "skip" | "new" | "soon" | "overdue" | "later";
export type EntrySummary = {
  id: number;
  label: string;
  cardId: number | null;
  status: EntryStatus;
};
export type Entry = {
  id: number;
  key: string;
  kind: string;
  label: string;
  data: Record<string, unknown>;
  cardId: number | null;
};

export const dictTrack = (entryId: number) => invoke<number>("dict_track", { entryId });

export const dictionaryQueries = {
  all: () => ["dict"] as const,
  allEntries: () => [...dictionaryQueries.all(), "entries"] as const,
  list: () =>
    queryOptions({
      queryKey: [...dictionaryQueries.all(), "list"] as const,
      queryFn: () => invoke<Dictionary[]>("dict_list"),
      staleTime: Infinity,
    }),
  sections: (dictionaryId: number | null) =>
    queryOptions({
      queryKey: [...dictionaryQueries.all(), "sections", dictionaryId] as const,
      queryFn:
        dictionaryId === null
          ? skipToken
          : () => invoke<Section[]>("dict_sections", { dictionaryId }),
      staleTime: 0,
    }),
  entries: (sectionId: number | null) =>
    queryOptions({
      queryKey: [...dictionaryQueries.all(), "entries", sectionId] as const,
      queryFn:
        sectionId === null
          ? skipToken
          : () => invoke<EntrySummary[]>("dict_entries", { sectionId }),
      staleTime: 0,
      gcTime: 30_000,
      refetchInterval: 60_000,
    }),
  entry: (entryId: number | null) =>
    queryOptions({
      queryKey: [...dictionaryQueries.all(), "entry", entryId] as const,
      queryFn: entryId === null ? skipToken : () => invoke<Entry>("dict_entry", { entryId }),
      staleTime: 0,
      gcTime: 30_000,
    }),
};

export const useDictionaries = () => useQuery(dictionaryQueries.list());
export const useSections = (dictionaryId: number | null) =>
  useQuery(dictionaryQueries.sections(dictionaryId));
export const useEntries = (sectionId: number | null) =>
  useQuery(dictionaryQueries.entries(sectionId));
export const useEntry = (entryId: number | null) => useQuery(dictionaryQueries.entry(entryId));

/** Rates a word from the dictionary, creating its card first if it has none. */
export function useSubmitDictionaryRating() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({ entry, rating }: { entry: EntrySummary | Entry; rating: string }) => {
      const cardId = entry.cardId ?? (await dictTrack(entry.id));
      return invoke<Card>("submit_rating", { cardId, rating });
    },
    // onSettled, so the grid still updates if tracking worked but rating failed
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: cardsQuery.all() }),
        qc.invalidateQueries({ queryKey: dictionaryQueries.all() }),
      ]),
  });
}

export type QueueEntry = EntrySummary & { sourceLang: string; targetLang: string };

// Keyed under "entries" so that invalidating entry lists also refreshes the queues.
const queueKey = () => [...dictionaryQueries.all(), "entries", "queue"] as const;

export const useDueEntries = (dictionaryId: number | null) =>
  useQuery({
    queryKey: [...queueKey(), "due", dictionaryId],
    queryFn:
      dictionaryId === null
        ? skipToken
        : () => invoke<QueueEntry[]>("dict_due", { dictionaryId }),
    staleTime: 0,
    refetchInterval: 60_000,
  });

const LEARN_WINDOW = 6;

export const useRecommended = (dictionaryId: number | null) =>
  useQuery({
    queryKey: [...queueKey(), "recommended", dictionaryId],
    queryFn:
      dictionaryId === null
        ? skipToken
        : () => invoke<QueueEntry[]>("dict_recommend", { dictionaryId, limit: LEARN_WINDOW }),
    staleTime: 0,
  });

export const dictSetSkip = (entryId: number, skipped: boolean) =>
  invoke<void>("dict_set_skip", { entryId, skipped });