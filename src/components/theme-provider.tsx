"use client";

import { ThemeProvider } from "next-themes";
import { ReactNode, useEffect } from "react";
import { useOrgStore } from "@/lib/store";
import { applyTheme, getThemeById } from "@/lib/themes";

export function ThemeProviderWrapper({ children }: { children: ReactNode }) {
  const currentThemeId = useOrgStore((s) => s.currentThemeId);

  // Применяем цветовую схему при загрузке и при смене темы
  useEffect(() => {
    applyTheme(getThemeById(currentThemeId));
  }, [currentThemeId]);

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="light"
      forcedTheme="light"
      enableSystem={false}
      disableTransitionOnChange
    >
      {children}
    </ThemeProvider>
  );
}
