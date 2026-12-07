type CardData =
    | {
          kind: "translation";
          source_text: string;
          source_lang: string;
          target_lang: string;
          translations: string[];
          note: string | null;
      }
    | { kind: "custom"; front: string; back: string };

export type Card = {
    id: number;
    deck_id: number;
    position: number;
    created_at: number;
} & CardData;