"use client";

import { useSyncExternalStore } from "react";

export const themes = {
  moss: { name: "Moss", series: ["#39715e", "#bd633e", "#799e91", "#70618c"] },
  sakura: { name: "Sakura", series: ["#a04e64", "#99703a", "#608d84", "#8267a0"] },
  indigo: { name: "Indigo", series: ["#355b87", "#b56a3e", "#599999", "#7560a2"] },
  sumi: { name: "Sumi", series: ["#a3cbbc", "#edaa79", "#77a4c4", "#bba3cc"] },
} as const;

export type Theme = keyof typeof themes;
export const themeIds = Object.keys(themes) as Theme[];

function current(): Theme {
  const value = document.documentElement.dataset.theme as Theme;
  return themeIds.includes(value) ? value : "moss";
}

function subscribe(callback: () => void) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, current, (): Theme => "moss");
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem("dbopt.theme", theme);
  } catch { /* Session only */ }
}

function chartPalette(id: Theme) {
  const dark = id === "sumi";
  const [blue, orange, aqua, violet] = themes[id].series;
  return {
    mode: dark ? "dark" : "light",
    surface: dark ? "#202927" : "#fffefa",
    grid: dark ? "#38423f" : "#e7e6df",
    axis: dark ? "#b6bcb6" : "#666b67",
    text: dark ? "#d8dfda" : "#47534e",
    textStrong: dark ? "#f1f2ea" : "#202f29",
    crosshair: dark ? "#647671" : "#9da89d",
    tooltipBg: dark ? "#28332f" : "#fffefa",
    tooltipBorder: dark ? "#45504c" : "#dbdfd8",
    ringTrack: dark ? "#465653" : "rgba(38,59,51,.12)",
    series: { blue, orange, aqua, violet },
    status: { ok: blue, warn: dark ? "#efbf80" : "#ae6426", critical: dark ? "#fd9582" : "#ac4333" },
    fontFamily: '"Figtree Variable", ui-sans-serif, system-ui, sans-serif',
  };
}

export type ChartTheme = ReturnType<typeof chartPalette>;
const palettes = Object.fromEntries(themeIds.map(id => [id, chartPalette(id)]));
export function useChartTheme(): ChartTheme {
  return palettes[useTheme()];
}

export function withAlpha(hex: string, alpha: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
