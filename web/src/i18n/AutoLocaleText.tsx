import { useEffect, useRef } from "react";
import { locales, type Locale } from "./index";
import { useI18n } from "./I18nProvider";

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "CODE", "PRE", "TEXTAREA"]);

export function AutoLocaleText() {
  const { locale } = useI18n();
  const originals = useRef(new WeakMap<Node, string>());

  useEffect(() => {
    const apply = () => {
      if (typeof document === "undefined") return;

      const translateNode = (node: Node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          if (!originals.current.has(node)) {
            originals.current.set(node, node.textContent ?? "");
          }
          const original = originals.current.get(node) ?? "";
          const exact = original.trim();
          if (!exact) return;

          if (locale === "zh-CN") {
            const zh = findTranslation(exact, "zh-CN");
            if (zh) node.textContent = original.replace(exact, zh);
          } else {
            const en = findTranslation(exact, "en");
            if (en) node.textContent = original.replace(exact, en);
          }
        }
      };

      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let node: Node | null;
      while ((node = walker.nextNode())) {
        if (node.parentElement && SKIP_TAGS.has(node.parentElement.tagName)) continue;
        translateNode(node);
      }

      document.querySelectorAll<HTMLElement>("button, a, label, input, textarea, [title], [aria-label], [placeholder]").forEach((element) => {
        const attrNames = ["title", "aria-label", "placeholder"] as const;
        attrNames.forEach((attr) => {
          const value = element.getAttribute(attr);
          if (!value) return;
          const translated = locale === "zh-CN" ? findTranslation(value, "zh-CN") : findTranslation(value, "en");
          if (translated) element.setAttribute(attr, translated);
        });
      });
    };

    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.body, { childList: true, characterData: true, subtree: true, attributes: true });
    return () => observer.disconnect();
  }, [locale]);

  return null;
}

function findTranslation(value: string, locale: Locale): string | undefined {
  const target = locales[locale] as unknown as Record<string, string>;

  if (target[value] !== undefined) return target[value];

  const sourceLocale: Locale = locale === "zh-CN" ? "en" : "zh-CN";
  const source = locales[sourceLocale] as unknown as Record<string, string>;
  for (const [key, text] of Object.entries(source)) {
    if (text === value) return target[key];
  }

  if (locale === "zh-CN") {
    for (const [english, zh] of Object.entries(target)) {
      if (english === value) return zh;
    }
  }

  return undefined;
}
