"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import React, { createContext, useContext } from "react";

const AppThemeScope = createContext<(active: boolean) => void>(() => {});

/**
 * Universal Studio Theme Provider.
 * Applies the user-selected theme (dark, light, or system) across the full application.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <AppThemeScope.Provider value={() => {}}>
      <NextThemesProvider
        attribute="class"
        defaultTheme="dark"
        enableSystem
        disableTransitionOnChange
      >
        {children}
      </NextThemesProvider>
    </AppThemeScope.Provider>
  );
}

/**
 * Legacy compatibility hook: theme now universally applies to the full application.
 */
export function useAppTheme(_active?: boolean) {
  useContext(AppThemeScope);
}
