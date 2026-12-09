import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import { getLocaleFromBrowser, normalizeLocale, translate, type Locale } from "./index";

export type I18nContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string) => string;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: PropsWithChildren) {
  const [locale, setLocaleState] = useState<Locale>("zh-CN");

  useEffect(() => {
    setLocaleState(getLocaleFromBrowser());
  }, []);

  const setLocale = (nextLocale: Locale) => {
    const normalized = normalizeLocale(nextLocale);
    setLocaleState(normalized);
    window.localStorage.setItem("langfuse_locale", normalized);
    document.cookie = `langfuse_locale=${encodeURIComponent(normalized)}; Path=/; Max-Age=31536000; SameSite=Lax`;
    document.documentElement.lang = normalized;
  };

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const value = useMemo<I18nContextValue>(
    () => ({ locale, setLocale, t: (key) => translate(locale, key) }),
    [locale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error("useI18n must be used inside I18nProvider");
  }
  return context;
}
