import en from "@/messages/en.json";
import fr from "@/messages/fr.json";

export type Locale = "fr" | "en";
export type Messages = typeof fr;

export const dictionaries: Record<Locale, Messages> = {
  fr,
  en,
};

export function getMessages(locale: Locale) {
  return dictionaries[locale] ?? dictionaries.fr;
}
