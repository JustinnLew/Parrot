import { invoke } from "@tauri-apps/api/core"
import { Card } from "./types"

export type CardCursor = number | null;

export const cardsAPI = {
    getCards: async( cursor: CardCursor ) : Promise<Card[]> => {
        try {
            const page = await invoke<Card[]>("card_list", { cursor });
            return page;
        } catch {
            throw new Error("Failed to fetch cards");
        }
    },
}