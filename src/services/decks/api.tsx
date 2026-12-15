import { invoke } from "@tauri-apps/api/core"
import { Deck } from "./types";

export type DeckCursor = number | null;

export const decksAPI = {
    getDecks: async( cursor: DeckCursor ) : Promise<Deck[]> => {
        try {
            const page = await invoke<Deck[]>("deck_list", { cursor });
            return page;
        } catch {
            throw new Error("Failed to fetch cards");
        }
    },
}