import { useInfiniteList } from "@/services/useInfiniteList";
import { createInfiniteQuery } from "../infiniteList";
import { TranslationPair } from "./types";

const pairQuery = createInfiniteQuery<TranslationPair>({ key: "pairs", command: "get_translation_pairs" });
export const usePairList = () => useInfiniteList(pairQuery, { idPrefix: "pair" });