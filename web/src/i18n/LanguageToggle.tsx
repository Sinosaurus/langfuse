import { useTranslation } from "@/src/i18n/useTranslation";

/**
 * Two-state language switch. It shows the language the user would switch to,
 * so the control reads the same in the account menu and on the auth pages.
 */
export function LanguageToggle() {
  const { locale, setLocale, t } = useTranslation();
  const nextLocale = locale === "zh-CN" ? "en" : "zh-CN";

  return (
    <div className="flex items-center justify-between gap-3">
      <span>{t("common.language")}</span>
      <button
        type="button"
        aria-label={t(
          nextLocale === "en"
            ? "common.switchToEnglish"
            : "common.switchToChinese",
        )}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setLocale(nextLocale);
        }}
        className="border-border bg-background hover:bg-muted rounded border px-2 py-1 text-sm"
      >
        {nextLocale === "zh-CN" ? "简体中文" : "English"}
      </button>
    </div>
  );
}
