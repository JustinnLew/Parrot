import { useMutation, useQueryClient } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";
import type { Card, CardData } from "./types";
import { cardsQuery } from "./useCardList";
import { dictionaryQueries } from "../dictionaries/api";

export function useSubmitRating() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ cardId, rating }: { cardId: number; rating: string }) =>
      invoke<Card>("submit_rating", { cardId, rating }),
    onSuccess: () => {
      qc.invalidateQueries({queryKey: cardsQuery.all()})
      qc.invalidateQueries({ queryKey: dictionaryQueries.allEntries() });
    },
  });
}

export function useCardDelete() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ( cardIds : number[] ) =>
      invoke<void>("card_delete", { cardIds }),
    onSuccess: (_, variables) => {
      variables.forEach((id) => {
        cardsQuery.remove(qc, id)
        // Chose not to remove from decks, can be refreshed by reopning deck
        qc.invalidateQueries({ queryKey: dictionaryQueries.allEntries() })
      })
    }
  })
}

export function useCardCreate() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: (data: CardData) =>
      invoke<Card>("card_create", { data }),
    onSuccess: (card) => {
      cardsQuery.prepend(qc, [card])
    }
  })
}