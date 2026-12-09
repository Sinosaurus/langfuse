export type Locale = "en" | "zh-CN";

import enCommon from "./locales/en/common.json";
import zhCNCommon from "./locales/zh-CN/common.json";

export const locales = {
  en: enCommon,
  "zh-CN": zhCNCommon,
} as const;

export function normalizeLocale(value: string | null | undefined): Locale {
  if (!value) return "zh-CN";
  const normalized = value.toLowerCase().replace("_", "-");
  if (normalized === "en" || normalized.startsWith("en-")) return "en";
  return "zh-CN";
}

export function getLocaleFromBrowser(): Locale {
  if (typeof window === "undefined") return "zh-CN";
  const stored = window.localStorage.getItem("langfuse_locale");
  if (stored) return normalizeLocale(stored);
  const cookie = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("langfuse_locale="));
  if (cookie) return normalizeLocale(decodeURIComponent(cookie.split("=")[1]));
  return normalizeLocale(navigator.language);
}

export function translate(locale: Locale, key: string): string {
  const primary = (locales[locale] as Record<string, string>)[key];
  if (primary !== undefined) return primary;
  return (locales.en as Record<string, string>)[key] ?? key;
}
