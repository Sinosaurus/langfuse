import { I18nProvider } from "@/src/i18n/I18nProvider";
import { AutoLocaleText } from "@/src/i18n/AutoLocaleText";

export function I18nRuntime({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider>
      <AutoLocaleText>{children}</AutoLocaleText>
    </I18nProvider>
  );
}
