import { createInfiniteQuery } from "../infiniteList";
import { useInfiniteList } from "../useInfiniteList";
import { Card } from "./types";

export const cardsQuery = createInfiniteQuery<Card>({ key: "cards", command: "card_list" });

export const useCardList = () =>
  useInfiniteList(cardsQuery, { idPrefix: "card" });