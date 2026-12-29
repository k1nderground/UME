import i18next from "i18next";
import en from "./locales/en.json";
import ru from "./locales/ru.json";
import type { Ref } from "./model";
void i18next.init({
  resources: { en: { translation: en }, ru: { translation: ru } },
  lng: "ru",
  fallbackLng: "en",
  initAsync: false,
});
export const t = (key: string) => String(i18next.t(key));
export const label = (k: Ref) => (k.builtin ? t(k.id) : k.name);
export const language = (lng: string) => i18next.changeLanguage(lng);
