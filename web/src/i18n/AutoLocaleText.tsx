import { useEffect, useRef, type PropsWithChildren } from "react";
import { translateValue } from "./index";
import { useI18n } from "./I18nProvider";

const SKIP_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "CODE",
  "PRE",
  "TEXTAREA",
  "OPTION",
]);

const TRANSLATABLE_ATTRIBUTES = [
  "title",
  "aria-label",
  "placeholder",
  "alt",
] as const;

const TRANSLATABLE_SELECTOR = "[title], [aria-label], [placeholder], [alt]";

type TranslatedNode = {
  /** Text as React (or the server) rendered it, before this overlay touched it. */
  source: string;
  /** Text this overlay last wrote, so its own mutations are not mistaken for updates. */
  rendered: string;
};

/**
 * Applies dictionary translations to already-rendered DOM.
 *
 * Langfuse's console predates i18n, so pages render English strings directly.
 * This overlay translates the exact values present in the locale dictionaries
 * without changing component code, and restores the source value when the
 * locale switches back. It deliberately leaves unknown and interpolated text
 * untouched, so dynamic content is not rewritten into a stale translation.
 */
export function AutoLocaleText({ children }: PropsWithChildren) {
  const { locale, ready } = useI18n();
  const textNodes = useRef(new WeakMap<Text, TranslatedNode>());
  const attributes = useRef(
    new WeakMap<Element, Map<string, TranslatedNode>>(),
  );

  useEffect(() => {
    if (typeof document === "undefined" || !ready) return;

    const translate = (source: string) => {
      const trimmed = source.trim();
      if (!trimmed) return undefined;
      const translated = translateValue(locale, trimmed);
      return translated === undefined
        ? undefined
        : source.replace(trimmed, translated);
    };

    const translateTextNode = (node: Text) => {
      const source = node.data;
      if (!source.trim()) return;

      const parent = node.parentElement;
      if (!parent || SKIP_TAGS.has(parent.tagName)) return;
      if (parent.closest("[data-i18n-skip], [contenteditable='true']")) return;

      const previous = textNodes.current.get(node);
      // A current value that is neither the last source nor the last rendered
      // value means React changed the text (a toggled button label, a counter).
      // Treat it as the new source instead of snapping back to stale text.
      const sourceValue =
        previous === undefined ||
        (source !== previous.source && source !== previous.rendered)
          ? source
          : previous.source;

      const translated = translate(sourceValue);
      const rendered = translated ?? sourceValue;
      if (node.data !== rendered) node.data = rendered;
      textNodes.current.set(node, { source: sourceValue, rendered });
    };

    const translateAttributes = (element: Element) => {
      const states =
        attributes.current.get(element) ?? new Map<string, TranslatedNode>();

      for (const attribute of TRANSLATABLE_ATTRIBUTES) {
        const source = element.getAttribute(attribute);
        if (source === null || !source.trim()) continue;

        const previous = states.get(attribute);
        const sourceValue =
          previous === undefined ||
          (source !== previous.source && source !== previous.rendered)
            ? source
            : previous.source;

        const translated = translate(sourceValue);
        const rendered = translated ?? sourceValue;
        if (source !== rendered) element.setAttribute(attribute, rendered);
        states.set(attribute, { source: sourceValue, rendered });
      }

      attributes.current.set(element, states);
    };

    const translateSubtree = (root: Element) => {
      translateAttributes(root);
      root.querySelectorAll(TRANSLATABLE_SELECTOR).forEach(translateAttributes);

      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node: Node | null;
      while ((node = walker.nextNode())) {
        translateTextNode(node as Text);
      }
    };

    const translateRecord = (record: MutationRecord) => {
      if (record.type === "characterData") {
        if (record.target.nodeType === Node.TEXT_NODE) {
          translateTextNode(record.target as Text);
        }
        return;
      }

      if (record.type === "attributes") {
        if (record.target instanceof Element)
          translateAttributes(record.target);
        return;
      }

      record.addedNodes.forEach((node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          translateTextNode(node as Text);
        } else if (node instanceof Element) {
          translateSubtree(node);
        }
      });
    };

    // Batch all mutations into one task. Only the changed nodes are revisited,
    // so large, frequently updating pages do not re-walk the body. A timer is
    // used rather than requestAnimationFrame because background tabs and
    // throttled webviews do not run animation frames, which would otherwise
    // leave dynamically rendered text untranslated until the page is focused.
    let timer: number | undefined;
    let pending: MutationRecord[] = [];
    const flush = () => {
      timer = undefined;
      const records = pending;
      pending = [];
      records.forEach(translateRecord);
    };
    const schedule = () => {
      if (timer !== undefined) return;
      timer = window.setTimeout(flush, 0);
    };

    translateSubtree(document.body);
    const observer = new MutationObserver((records) => {
      pending.push(...records);
      schedule();
    });
    observer.observe(document.body, {
      childList: true,
      characterData: true,
      subtree: true,
      attributes: true,
      attributeFilter: [...TRANSLATABLE_ATTRIBUTES],
    });

    return () => {
      observer.disconnect();
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [locale, ready]);

  return children;
}
