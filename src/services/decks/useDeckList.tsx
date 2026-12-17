import { useInfiniteList } from "@/services/useInfiniteList";
import { createInfiniteQuery } from "../infiniteList";
import { Deck } from "./types";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";
import { Card } from "../cards/types";

export const decksQuery = createInfiniteQuery<Deck>({ key: "decks", command: "deck_list" });
export const useDeckList = () => useInfiniteList(decksQuery, { idPrefix: "deck" });

export const deckCardsQuery = {
  all: () => ["deck-cards"] as const,
  key: (deckId: number) => [...deckCardsQuery.all(), deckId] as const,
  options: (deckId: number) =>
    queryOptions({
      queryKey: deckCardsQuery.key(deckId),
      queryFn: () => invoke<Card[]>("deck_cards_list", { deckId }),
      staleTime: 0,
      gcTime: 30_000,
    }),
};
export const useDeckCards = (deckId: number) => useQuery(deckCardsQuery.options(deckId));