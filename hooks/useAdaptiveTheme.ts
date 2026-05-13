"use client";
import { useEffect, useCallback } from "react";
import { MentalState, applyTheme, getStoredTheme, THEMES } from "@/lib/themes";

export function useAdaptiveTheme() {
  useEffect(() => {
    const stored = getStoredTheme();
    if (stored !== "default") {
      applyTheme(stored);
    }
  }, []);

  const setTheme = useCallback((state: MentalState) => {
    applyTheme(state);
  }, []);

  const analyzeAndApply = useCallback(
    async (triageData: unknown, wellbeingScore: number): Promise<MentalState> => {
      try {
        const res = await fetch("/api/analyze-theme", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ triageData, wellbeingScore }),
        });
        const { theme } = await res.json();
        applyTheme(theme as MentalState);
        return theme as MentalState;
      } catch {
        applyTheme("default");
        return "default";
      }
    },
    []
  );

  return { setTheme, analyzeAndApply, themes: THEMES };
}
