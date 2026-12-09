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

      const translateTextNode = (node: Node) => {
        if (node.nodeType !== Node.TEXT_NODE) return;
        if (!originals.current.has(node)) originals.current.set(node, node.textContent ?? "");

        const original = originals.current.get(node) ?? "";
        const exact = original.trim();
        if (!exact) return;

        const translated = findTranslation(exact, locale);
        const next = translated ? original.replace(exact, translated) : original;
        if (node.textContent !== next) node.textContent = next;
      };

      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let node: Node | null;
      while ((node = walker.nextNode())) {
        if (node.parentElement && SKIP_TAGS.has(node.parentElement.tagName)) continue;
        translateTextNode(node);
      }

      document.querySelectorAll<HTMLElement>("[title], [aria-label], [placeholder]").forEach((element) => {
        (["title", "aria-label", "placeholder"] as const).forEach((attr) => {
          const value = element.getAttribute(attr);
          if (!value) return;
          const translated = findTranslation(value, locale);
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
  const source = locales.en as unknown as Record<string, string>;
  const target = locales[locale] as unknown as Record<string, string>;

  if (locale === "en") {
    for (const [key, zh] of Object.entries(locales["zh-CN"] as unknown as Record<string, string>)) {
      if (zh === value) return source[key];
    }
  } else {
    for (const [key, en] of Object.entries(source)) {
      if (en === value) return target[key];
    }
  }

  return undefined;
}
