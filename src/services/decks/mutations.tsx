import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { invoke } from "@tauri-apps/api/core";
import type { Card, CardData } from "@/services/cards/types";
import { cardsQuery } from "@/services/cards/useCardList";
import type { Deck } from "./types";
import { deckCardsQuery, decksQuery } from "./useDeckList";

type DeckCardsAdded = { deck: Deck; cards: Card[] };

const replaceDeck = (qc: QueryClient, deck: Deck) =>
  decksQuery.update(qc, deck.id, () => deck);

function applyAdded(
  qc: QueryClient,
  { deck, cards }: DeckCardsAdded,
  { cardsList }: { cardsList: "prepend" | "skip" },
) {
  replaceDeck(qc, deck);
  qc.setQueryData<Card[]>(deckCardsQuery.key(deck.id), (old) => old && [...old, ...cards]);

  if (cardsList === "prepend") cardsQuery.prepend(qc, [...cards].reverse());
}

export function useDeckCreate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { title: string; description?: string }) =>
      invoke<Deck>("deck_create", v),
    onSuccess: (deck) => decksQuery.prepend(qc, [deck]),
  });
}

export function useDeckDelete() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (deckId: number) => invoke<void>("deck_delete", { deckId }),
    onSuccess: (_, deckId) => decksQuery.remove(qc, deckId),
  });
}

export function useDeckEditDescription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { deckId: number; description: string }) =>
      invoke<Deck>("deck_edit_description", v),
    onSuccess: (deck) => replaceDeck(qc, deck),
  });
}

export function useDeckEditTitle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { deckId: number; title: string }) =>
      invoke<Deck>("deck_edit_title", v),
    onSuccess: (deck) => replaceDeck(qc, deck),
  });
}


export function useDeckAddCard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { deckId: number; data: CardData }) =>
      invoke<DeckCardsAdded>("deck_add_card", v),
    onSuccess: (result) => applyAdded(qc, result, { cardsList: "skip" }),
  });
}

export function useDeckAddPairs() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { deckId: number; pairIds: number[] }) =>
      invoke<DeckCardsAdded>("deck_add_pairs", v),
    onSuccess: (result) => applyAdded(qc, result, { cardsList: "prepend" }),
  });
}

export function useDeckRemoveCard() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { deckId: number; cardId: number }) =>
        invoke<number>("deck_remove_card", v),
    onSuccess: (count, { deckId, cardId }) => {
        decksQuery.update(qc, deckId, (d) => ({ ...d, card_count: count }));
        qc.setQueryData<Card[]>(deckCardsQuery.key(deckId), (old) =>
            old?.filter((c) => c.id !== cardId)
        );
    },
  });
}

export function useDeckRearrangeCards() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { deckId: number; cardIds: number[] }) =>
      invoke<Card[]>("deck_rearrange_cards", v),

    // Optimistic: reordering by drag should feel instant
    onMutate: async ({ deckId, cardIds }) => {
      const key = deckCardsQuery.key(deckId);
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Card[]>(key);
      qc.setQueryData<Card[]>(key, (old) => {
        if (!old) return old;
        const byId = new Map(old.map((c) => [c.id, c]));
        return cardIds.map((id) => byId.get(id)).filter((c): c is Card => !!c);
      });
      return { previous };
    },
    // Replace the guess with what the database actually holds
    onSuccess: (cards, { deckId }) =>
      qc.setQueryData(deckCardsQuery.key(deckId), cards),
    onError: (_e, { deckId }, ctx) => {
      if (ctx?.previous) qc.setQueryData(deckCardsQuery.key(deckId), ctx.previous);
    },
  });
}