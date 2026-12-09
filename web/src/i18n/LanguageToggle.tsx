import { useI18n } from "@/src/i18n/I18nProvider";

export function LanguageToggle() {
  const { locale, setLocale } = useI18n();

  return (
    <div className="flex w-full items-center justify-between gap-2">
      <span>语言 / Language</span>
      <select
        aria-label="Language"
        className="rounded border border-border bg-background px-2 py-1 text-sm"
        value={locale}
        onChange={(event) => setLocale(event.target.value as "en" | "zh-CN")}
      >
        <option value="zh-CN">简体中文</option>
        <option value="en">English</option>
      </select>
    </div>
  );
}
