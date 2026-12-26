"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

/**
 * Appearance is two independent axes.
 *
 *   palette -> the brand hue.          Applied as <html data-theme="…">.
 *   mode    -> light / dark / system.  Applied as the `dark` class on <html>.
 *
 * They used to be one list, where "dark" was simply another palette. That made the
 * two mutually exclusive: choosing Ocean Blue and then pressing the moon threw the
 * palette away, and a combination like "Emerald + dark" could not be expressed at all.
 * Splitting them is what makes every pairing reachable.
 *
 * Neither axis is read by components directly. Both only move CSS variables declared
 * in globals.css, which the fp-* Tailwind utilities resolve at paint time.
 */

export type PaletteKey =
  | "fleetpulse-teal"
  | "light-blue"
  | "ocean-blue"
  | "corporate-navy"
  | "slate-clean"
  | "emerald"
  | "violet"
  | "amber";

export type ThemeMode = "light" | "dark" | "system";

export interface PaletteOption {
  id: PaletteKey;
  name: string;
  description: string;
  /** Swatch colour for the picker. Kept in sync with --fp-primary in globals.css. */
  primaryColor: string;
  accentColor: string;
}

export const availablePalettes: PaletteOption[] = [
  {
    id: "fleetpulse-teal",
    name: "FleetPulse Teal",
    description: "The default. Muted teal on neutral surfaces.",
    primaryColor: "#2F8E86",
    accentColor: "#4A90E2",
  },
  {
    id: "light-blue",
    name: "Sky Blue",
    description: "Crisp sky blue, high contrast on white.",
    primaryColor: "#0284C7",
    accentColor: "#38BDF8",
  },
  {
    id: "ocean-blue",
    name: "Ocean Royal Blue",
    description: "Deep, saturated royal blue.",
    primaryColor: "#2563EB",
    accentColor: "#60A5FA",
  },
  {
    id: "corporate-navy",
    name: "Corporate Navy",
    description: "Formal deep navy for printed-looking screens.",
    primaryColor: "#1E3A8A",
    accentColor: "#3B82F6",
  },
  {
    id: "slate-clean",
    name: "Slate Minimal",
    description: "Neutral grey. Lets the data carry the colour.",
    primaryColor: "#334155",
    accentColor: "#0284C7",
  },
  {
    id: "emerald",
    name: "Emerald Freight",
    description: "Fresh green, easy to separate from status reds.",
    primaryColor: "#059669",
    accentColor: "#34D399",
  },
  {
    id: "violet",
    name: "Indigo Violet",
    description: "Cool violet, distinct from every status colour.",
    primaryColor: "#7C3AED",
    accentColor: "#A78BFA",
  },
  {
    id: "amber",
    name: "Amber Earth",
    description: "Warm amber. Darkened so it stays legible on white.",
    primaryColor: "#B45309",
    accentColor: "#F59E0B",
  },
];

const PALETTE_KEY = "kt_app_palette";
const MODE_KEY = "kt_app_mode";
const LEGACY_KEY = "kt_app_theme";
const DENSITY_KEY = "kt_app_density";

/**
 * The old single-axis values, mapped onto the new pair. "dark-blue" was a dark
 * skin whose hue matched Sky Blue, so it becomes that palette with dark mode on —
 * anyone who had it keeps what they were looking at.
 */
const LEGACY_MAP: Record<string, { palette: PaletteKey; mode?: ThemeMode }> = {
  "fleetpulse-teal": { palette: "fleetpulse-teal" },
  "light-blue": { palette: "light-blue" },
  "ocean-blue": { palette: "ocean-blue" },
  "corporate-navy": { palette: "corporate-navy" },
  "slate-clean": { palette: "slate-clean" },
  emerald: { palette: "emerald" },
  "dark-blue": { palette: "light-blue", mode: "dark" },
};

function isPalette(v: string | null): v is PaletteKey {
  return !!v && availablePalettes.some((p) => p.id === v);
}

function prefersDark(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches === true;
}

interface ThemeContextType {
  palette: PaletteKey;
  setPalette: (p: PaletteKey) => void;
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
  /** The resolved result of `mode` — what is actually on screen right now. */
  isDark: boolean;
  toggleMode: () => void;
  availablePalettes: PaletteOption[];
  density: "comfortable" | "compact";
  setDensity: (d: "comfortable" | "compact") => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [palette, setPaletteState] = useState<PaletteKey>("fleetpulse-teal");
  const [mode, setModeState] = useState<ThemeMode>("light");
  const [isDark, setIsDark] = useState(false);
  const [density, setDensityState] = useState<"comfortable" | "compact">("comfortable");

  // Read stored preferences once, migrating anything written by the old single-axis version.
  useEffect(() => {
    if (typeof window === "undefined") return;

    const storedPalette = localStorage.getItem(PALETTE_KEY);
    const storedMode = localStorage.getItem(MODE_KEY) as ThemeMode | null;

    if (isPalette(storedPalette)) {
      setPaletteState(storedPalette);
      if (storedMode === "light" || storedMode === "dark" || storedMode === "system") setModeState(storedMode);
    } else {
      const legacy = LEGACY_MAP[localStorage.getItem(LEGACY_KEY) ?? ""];
      if (legacy) {
        setPaletteState(legacy.palette);
        setModeState(legacy.mode ?? "light");
        localStorage.setItem(PALETTE_KEY, legacy.palette);
        localStorage.setItem(MODE_KEY, legacy.mode ?? "light");
      }
      localStorage.removeItem(LEGACY_KEY);
    }

    const d = localStorage.getItem(DENSITY_KEY);
    if (d === "comfortable" || d === "compact") setDensityState(d);
  }, []);

  // Palette -> data-theme.
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.setAttribute("data-theme", palette);
    const opt = availablePalettes.find((p) => p.id === palette) ?? availablePalettes[0];
    // Kept for anything reading the legacy variable names directly.
    document.documentElement.style.setProperty("--primary-color", opt.primaryColor);
    document.documentElement.style.setProperty("--accent-color", opt.accentColor);
  }, [palette]);

  // Mode -> the dark class, re-evaluated when the OS preference changes under "system".
  useEffect(() => {
    if (typeof window === "undefined") return;

    const apply = () => {
      const dark = mode === "dark" || (mode === "system" && prefersDark());
      setIsDark(dark);
      document.documentElement.classList.toggle("dark", dark);
      // Lets the browser paint form controls and scrollbars to match.
      document.documentElement.style.colorScheme = dark ? "dark" : "light";
    };
    apply();

    if (mode !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [mode]);

  const setPalette = useCallback((p: PaletteKey) => {
    setPaletteState(p);
    if (typeof window !== "undefined") localStorage.setItem(PALETTE_KEY, p);
  }, []);

  const setMode = useCallback((m: ThemeMode) => {
    setModeState(m);
    if (typeof window !== "undefined") localStorage.setItem(MODE_KEY, m);
  }, []);

  /** The moon button. From "system" it commits to the opposite of what is showing. */
  const toggleMode = useCallback(() => {
    setMode(isDark ? "light" : "dark");
  }, [isDark, setMode]);

  const setDensity = useCallback((d: "comfortable" | "compact") => {
    setDensityState(d);
    if (typeof window !== "undefined") localStorage.setItem(DENSITY_KEY, d);
  }, []);

  const value = useMemo(
    () => ({ palette, setPalette, mode, setMode, isDark, toggleMode, availablePalettes, density, setDensity }),
    [palette, setPalette, mode, setMode, isDark, toggleMode, density, setDensity],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useAppTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useAppTheme must be used within a ThemeProvider");
  return context;
};

export const useTheme = useAppTheme;
