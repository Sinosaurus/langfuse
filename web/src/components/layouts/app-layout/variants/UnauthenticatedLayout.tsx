/**
 * Unauthenticated layout variant
 * Used for sign-in, sign-up, and other auth pages
 * Minimal layout with no sidebar or navigation
 */

import type { PropsWithChildren } from "react";
import { LanguageToggle } from "@/src/i18n/LanguageToggle";

export function UnauthenticatedLayout({ children }: PropsWithChildren) {
  return (
    <div className="bg-primary-foreground min-h-screen-with-banner relative flex w-full">
      <div className="absolute top-4 right-4 z-10">
        <LanguageToggle />
      </div>
      <main className="min-h-dvh w-full overflow-y-auto p-3 px-4 py-4 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
