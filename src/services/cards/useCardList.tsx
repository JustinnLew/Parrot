import { createInfiniteQuery } from "../infiniteList";
import { useInfiniteList } from "../useInfiniteList";
import { Card } from "./types";

export const cardsQuery = createInfiniteQuery<Card, { due: number; id: number }>({
  key: "cards",
  command: "card_list",
  getCursor: ({ due, id }) => ({ due, id }),
});

export const useCardList = () =>
  useInfiniteList(cardsQuery, { idPrefix: "card" });