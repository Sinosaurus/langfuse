import { Html, Head, Main, NextScript } from "next/document";
import { fontVariables } from "@/src/styles/fonts";

// Runs before the body paints so the document language is correct on the
// first frame. The React provider keeps it in sync afterwards, including on
// locale switches. Mirrors `normalizeLocale` in `src/i18n/index.ts`.
const localeInitScript = `(function(){try{var stored=window.localStorage.getItem("langfuse_locale");if(!stored){var match=document.cookie.match(/(?:^|;\\s*)langfuse_locale=([^;]*)/);if(match)stored=decodeURIComponent(match[1]);}var lang=(stored||navigator.language||"zh-CN").toLowerCase().replace("_","-");document.documentElement.lang=lang==="en"||lang.indexOf("en-")===0?"en":"zh-CN";}catch(error){}})();`;

export default function Document() {
  return (
    // lang is set explicitly so screen readers always get the document
    // language (WCAG 2.1 SC 3.1.1). The inline script above corrects it to the
    // stored or browser locale before hydration.
    // next-themes mutates class/style on <html> before hydration; suppress the
    // expected mismatch one level deep (React 19 logs it and can re-render).
    <Html lang="en" suppressHydrationWarning className={fontVariables}>
      <Head>
        <script dangerouslySetInnerHTML={{ __html: localeInitScript }} />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
