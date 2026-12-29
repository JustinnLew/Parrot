import { queryOptions, skipToken, useQuery } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";

export type Dictionary = {
  id: number;
  code: string;
  title: string;
  sourceLang: string;
  targetLang: string;
};
export type Section = { id: number; dictionaryId: number; key: string; title: string };
export type EntryStatus = "none" | "new" | "due" | "overdue" | "good";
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
      staleTime: Infinity,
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
