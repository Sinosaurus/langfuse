export type Locale = "en" | "zh-CN";

import enCommon from "./locales/en/common.json";
import zhCNCommon from "./locales/zh-CN/common.json";

const locales = {
  en: enCommon,
  "zh-CN": zhCNCommon,
} as const;

export type TranslationKey = keyof typeof enCommon;

const en = locales.en as unknown as Record<string, string>;
const zhCN = locales["zh-CN"] as unknown as Record<string, string>;

/**
 * Value-keyed lookups used by the DOM locale overlay. The first occurrence of
 * a translation wins, so switching back to English restores the dictionary's
 * canonical wording when two keys share a Chinese value.
 */
function buildReverseLookup(
  source: Record<string, string>,
  target: Record<string, string>,
): Record<string, string> {
  const lookup: Record<string, string> = {};
  for (const [key, value] of Object.entries(source)) {
    if (lookup[value] === undefined && target[key] !== undefined) {
      lookup[value] = target[key];
    }
  }
  return lookup;
}

const reverseLocales: Record<Locale, Record<string, string>> = {
  en: buildReverseLookup(zhCN, en),
  "zh-CN": buildReverseLookup(en, zhCN),
};

export function normalizeLocale(value: string | null | undefined): Locale {
  if (!value) return "zh-CN";
  const normalized = value.toLowerCase().replace("_", "-");
  if (normalized === "en" || normalized.startsWith("en-")) return "en";
  return "zh-CN";
}

function readCookie(
  cookie: string | undefined,
  name: string,
): string | undefined {
  if (!cookie) return undefined;
  const match = cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  if (!match) return undefined;
  return decodeURIComponent(match.slice(name.length + 1));
}

/**
 * Resolves the locale where browser APIs are unavailable, i.e. during server
 * rendering. The persisted cookie wins; otherwise the first Chinese or English
 * entry in `Accept-Language` decides, matching `getLocaleFromBrowser`.
 */
function getLocaleFromServer(
  cookieHeader: string | undefined,
  acceptLanguage: string | undefined,
): Locale {
  const stored = readCookie(cookieHeader, "langfuse_locale");
  if (stored !== undefined) return normalizeLocale(stored);

  for (const entry of acceptLanguage?.split(",") ?? []) {
    const language = entry.split(";")[0]?.trim().toLowerCase();
    if (!language) continue;
    if (language === "en" || language.startsWith("en-")) return "en";
    if (language === "zh" || language.startsWith("zh-")) return "zh-CN";
  }

  return "zh-CN";
}

export function getLocaleFromBrowser(): Locale {
  if (typeof window === "undefined") return "zh-CN";
  const stored = window.localStorage.getItem("langfuse_locale");
  if (stored) return normalizeLocale(stored);
  return getLocaleFromServer(document.cookie, navigator.language);
}

export function translate(locale: Locale, key: TranslationKey): string {
  const primary = locales[locale] as Record<string, string>;
  if (primary[key] !== undefined) return primary[key];
  return en[key] ?? key;
}

/**
 * Translates user-visible text by its dictionary value rather than its key.
 * Returns `undefined` for text the current dictionary does not know, which
 * lets callers leave dynamic or user-provided content untouched.
 */
export function translateValue(
  locale: Locale,
  value: string,
): string | undefined {
  return reverseLocales[locale][value];
}
