import { invoke } from "@tauri-apps/api/core"
import { TranslationPair } from "./types";

export type DeckCursor = number | null;

export const pairsAPI = {
    getDecks: async( cursor: DeckCursor ) : Promise<TranslationPair[]> => {
        try {
            const page = await invoke<TranslationPair[]>("deck_list", { cursor });
            return page;
        } catch {
            throw new Error("Failed to fetch cards");
        }
    },
}