import { useInfiniteList } from "@/services/useInfiniteList";
import { createInfiniteQuery } from "../infiniteList";
import { Deck } from "./types";

const decksQuery = createInfiniteQuery<Deck>({ key: "decks", command: "deck_list" });
export const useDeckList = () => useInfiniteList(decksQuery, { idPrefix: "deck" });