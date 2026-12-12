import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";
import {
  getLocaleFromBrowser,
  normalizeLocale,
  translate,
  translateValue,
  type Locale,
  type TranslationKey,
} from "./index";

type I18nContextValue = {
  locale: Locale;
  /** False until the persisted/browser locale has been read on the client. */
  ready: boolean;
  setLocale: (locale: Locale) => void;
  t: (key: TranslationKey) => string;
  tText: (text: string) => string;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: PropsWithChildren) {
  const [locale, setLocaleState] = useState<Locale>("zh-CN");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setLocaleState(getLocaleFromBrowser());
    setReady(true);
  }, []);

  const setLocale = useCallback((nextLocale: Locale) => {
    const normalized = normalizeLocale(nextLocale);
    setLocaleState(normalized);
    window.localStorage.setItem("langfuse_locale", normalized);
    document.cookie = `langfuse_locale=${encodeURIComponent(normalized)}; Path=/; Max-Age=31536000; SameSite=Lax`;
    document.documentElement.lang = normalized;
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      ready,
      setLocale,
      t: (key) => translate(locale, key),
      tText: (text) => translateValue(locale, text) ?? text,
    }),
    [locale, ready, setLocale],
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
