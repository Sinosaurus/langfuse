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

/**
 * Translate the small set of UI strings whose English value contains a
 * dynamic label (for example an aria-label such as `Sort by Name`). The
 * embedded label is translated when it exists in the dictionary and left
 * untouched otherwise (project, prompt, or model names).
 */
function translatePattern(locale: Locale, value: string): string | undefined {
  if (locale !== "zh-CN") return undefined;

  const lookup = reverseLocales[locale];
  const tr = (text: string) => {
    const capitalized = text.charAt(0).toUpperCase() + text.slice(1);
    return lookup[text] ?? lookup[capitalized] ?? text;
  };
  let match: RegExpMatchArray | null;

  if ((match = value.match(/^Select only (.+)$/)))
    return `仅选择 ${tr(match[1]!)}`;
  if ((match = value.match(/^Sort by (.+)$/)))
    return `按 ${tr(match[1]!)} 排序`;
  if ((match = value.match(/^Resize (.+) column$/)))
    return `调整“${tr(match[1]!)}”列宽`;
  if ((match = value.match(/^View executions: (.+)$/)))
    return `查看执行记录：${tr(match[1]!)}`;
  if ((match = value.match(/^Chart: (.+)$/))) return `图表：${tr(match[1]!)}`;
  if ((match = value.match(/^Go to project (.+)$/)))
    return `前往项目 ${tr(match[1]!)}`;
  if ((match = value.match(/^Refresh models for (.+)$/)))
    return `刷新 ${tr(match[1]!)} 的模型`;
  if ((match = value.match(/^Account menu for (.+)$/)))
    return `${tr(match[1]!)} 的账户菜单`;
  if ((match = value.match(/^(?:Edit|Rename) (.+)$/)))
    return `编辑 ${tr(match[1]!)}`;
  if ((match = value.match(/^Delete (.+)$/))) return `删除 ${tr(match[1]!)}`;
  if ((match = value.match(/^Add (.+)$/))) return `添加 ${tr(match[1]!)}`;
  if ((match = value.match(/^New (.+)$/))) return `新建 ${tr(match[1]!)}`;
  if ((match = value.match(/^View (.+)$/))) return `查看 ${tr(match[1]!)}`;
  if ((match = value.match(/^Open (.+)$/))) return `打开 ${tr(match[1]!)}`;
  if ((match = value.match(/^Copy (.+)$/))) return `复制 ${tr(match[1]!)}`;
  if ((match = value.match(/^Reset (.+)$/))) return `重置 ${tr(match[1]!)}`;
  if ((match = value.match(/^Remove (.+)$/))) return `移除 ${tr(match[1]!)}`;
  if ((match = value.match(/^Search (.+)$/)))
    return `搜索 ${tr(match[1]!).replace(/\be\.g\.\s*/g, "例如 ")}`;
  if ((match = value.match(/^Select (.+)$/))) return `选择 ${tr(match[1]!)}`;

  return undefined;
}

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
  return reverseLocales[locale][value] ?? translatePattern(locale, value);
}
