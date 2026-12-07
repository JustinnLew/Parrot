export type TranslationPair = {
  id: number;
  created_at: number;
  note: string | null;
  source_text: string;
  source_lang: string;
  target_lang: string;
  translations: string[];
};
