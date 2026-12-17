export type DeckState = "home" | "review" | "done"

export type Deck = {
    id: number;
    title: string;
    created_at: number;
    description: string | null;
    card_count: number;
};
