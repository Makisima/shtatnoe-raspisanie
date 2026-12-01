/**
 * Предустановленные цветовые схемы приложения.
 * Каждая тема — набор CSS-переменных в hex (для совместимости со старыми браузерами).
 * Применяется через установку inline-стилей на <html>.
 */

export interface ColorTheme {
  id: string;
  name: string;
  description: string;
  /** Превью-цвета для отображения в выборе темы */
  swatch: { bg: string; card: string; accent: string };
  colors: {
    background: string;
    foreground: string;
    card: string;
    cardForeground: string;
    popover: string;
    popoverForeground: string;
    primary: string;
    primaryForeground: string;
    secondary: string;
    secondaryForeground: string;
    muted: string;
    mutedForeground: string;
    accent: string;
    accentForeground: string;
    border: string;
    input: string;
    ring: string;
  };
}

export const PRESET_THEMES: ColorTheme[] = [
  {
    id: "light",
    name: "Светлая",
    description: "Классическая светлая тема",
    swatch: { bg: "#ffffff", card: "#ffffff", accent: "#171717" },
    colors: {
      background: "#ffffff",
      foreground: "#171717",
      card: "#ffffff",
      cardForeground: "#171717",
      popover: "#ffffff",
      popoverForeground: "#171717",
      primary: "#171717",
      primaryForeground: "#fafafa",
      secondary: "#f5f5f5",
      secondaryForeground: "#171717",
      muted: "#f5f5f5",
      mutedForeground: "#737373",
      accent: "#f5f5f5",
      accentForeground: "#171717",
      border: "#e5e5e5",
      input: "#e5e5e5",
      ring: "#a3a3a3",
    },
  },
  {
    id: "dark",
    name: "Тёмная",
    description: "Тёмный фон, светлый текст",
    swatch: { bg: "#0a0a0a", card: "#1a1a1a", accent: "#d4d4d4" },
    colors: {
      background: "#0a0a0a",
      foreground: "#fafafa",
      card: "#1a1a1a",
      cardForeground: "#fafafa",
      popover: "#1a1a1a",
      popoverForeground: "#fafafa",
      primary: "#d4d4d4",
      primaryForeground: "#171717",
      secondary: "#262626",
      secondaryForeground: "#fafafa",
      muted: "#262626",
      mutedForeground: "#a3a3a3",
      accent: "#262626",
      accentForeground: "#fafafa",
      border: "rgba(255, 255, 255, 0.12)",
      input: "rgba(255, 255, 255, 0.15)",
      ring: "#737373",
    },
  },
  {
    id: "warm",
    name: "Тёплая",
    description: "Бежевый фон, коричневые акценты",
    swatch: { bg: "#faf3e8", card: "#fff8ed", accent: "#b8580f" },
    colors: {
      background: "#faf3e8",
      foreground: "#3d2914",
      card: "#fff8ed",
      cardForeground: "#3d2914",
      popover: "#fff8ed",
      popoverForeground: "#3d2914",
      primary: "#b8580f",
      primaryForeground: "#ffffff",
      secondary: "#f0e6d2",
      secondaryForeground: "#3d2914",
      muted: "#f0e6d2",
      mutedForeground: "#7a5c34",
      accent: "#f0e6d2",
      accentForeground: "#3d2914",
      border: "#d9c7a3",
      input: "#d9c7a3",
      ring: "#b8580f",
    },
  },
  {
    id: "cool",
    name: "Холодная",
    description: "Серо-голубой фон, синие акценты",
    swatch: { bg: "#eef2f7", card: "#f8fafc", accent: "#2563eb" },
    colors: {
      background: "#eef2f7",
      foreground: "#1f2937",
      card: "#f8fafc",
      cardForeground: "#1f2937",
      popover: "#f8fafc",
      popoverForeground: "#1f2937",
      primary: "#2563eb",
      primaryForeground: "#ffffff",
      secondary: "#e2e8f0",
      secondaryForeground: "#1f2937",
      muted: "#e2e8f0",
      mutedForeground: "#64748b",
      accent: "#e2e8f0",
      accentForeground: "#1f2937",
      border: "#cbd5e1",
      input: "#cbd5e1",
      ring: "#2563eb",
    },
  },
  {
    id: "sepia",
    name: "Сепия",
    description: "Классическая сепия — мягкий коричневый",
    swatch: { bg: "#f4ecd8", card: "#ede4cd", accent: "#6b4423" },
    colors: {
      background: "#f4ecd8",
      foreground: "#3d2817",
      card: "#ede4cd",
      cardForeground: "#3d2817",
      popover: "#ede4cd",
      popoverForeground: "#3d2817",
      primary: "#6b4423",
      primaryForeground: "#f4ecd8",
      secondary: "#e0d4b3",
      secondaryForeground: "#3d2817",
      muted: "#e0d4b3",
      mutedForeground: "#6b5234",
      accent: "#e0d4b3",
      accentForeground: "#3d2817",
      border: "#c8b890",
      input: "#c8b890",
      ring: "#6b4423",
    },
  },
  {
    id: "sea",
    name: "Морская",
    description: "Бирюзовый фон, изумрудные акценты",
    swatch: { bg: "#e0f2f1", card: "#d5e8e6", accent: "#00695c" },
    colors: {
      background: "#e0f2f1",
      foreground: "#004d40",
      card: "#d5e8e6",
      cardForeground: "#004d40",
      popover: "#d5e8e6",
      popoverForeground: "#004d40",
      primary: "#00695c",
      primaryForeground: "#ffffff",
      secondary: "#cde7e4",
      secondaryForeground: "#004d40",
      muted: "#cde7e4",
      mutedForeground: "#2e6b62",
      accent: "#cde7e4",
      accentForeground: "#004d40",
      border: "#a3cdca",
      input: "#a3cdca",
      ring: "#00695c",
    },
  },
  {
    id: "forest",
    name: "Лесная",
    description: "Зелёный фон, тёмно-зелёные акценты",
    swatch: { bg: "#e8f5e9", card: "#d8ecd9", accent: "#2e7d32" },
    colors: {
      background: "#e8f5e9",
      foreground: "#1b5e20",
      card: "#d8ecd9",
      cardForeground: "#1b5e20",
      popover: "#d8ecd9",
      popoverForeground: "#1b5e20",
      primary: "#2e7d32",
      primaryForeground: "#ffffff",
      secondary: "#cce8cc",
      secondaryForeground: "#1b5e20",
      muted: "#cce8cc",
      mutedForeground: "#3d6b40",
      accent: "#cce8cc",
      accentForeground: "#1b5e20",
      border: "#a3cba4",
      input: "#a3cba4",
      ring: "#2e7d32",
    },
  },
  {
    id: "contrast",
    name: "Контрастная",
    description: "Высококонтрастная тема для слабовидящих",
    swatch: { bg: "#ffffff", card: "#ffffff", accent: "#0033cc" },
    colors: {
      background: "#ffffff",
      foreground: "#000000",
      card: "#ffffff",
      cardForeground: "#000000",
      popover: "#ffffff",
      popoverForeground: "#000000",
      primary: "#0033cc",
      primaryForeground: "#ffffff",
      secondary: "#f0f0f0",
      secondaryForeground: "#000000",
      muted: "#f0f0f0",
      mutedForeground: "#333333",
      accent: "#f0f0f0",
      accentForeground: "#000000",
      border: "#000000",
      input: "#000000",
      ring: "#0033cc",
    },
  },
];

export const DEFAULT_THEME_ID = "light";

/** Получить тему по id (fallback на light) */
export function getThemeById(id: string): ColorTheme {
  return PRESET_THEMES.find((t) => t.id === id) ?? PRESET_THEMES[0];
}

/** Применить тему к <html> через CSS-переменные */
export function applyTheme(theme: ColorTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  // Маппинг между ключами темы и CSS-переменными
  const mapping: Record<string, string> = {
    background: "--background",
    foreground: "--foreground",
    card: "--card",
    cardForeground: "--card-foreground",
    popover: "--popover",
    popoverForeground: "--popover-foreground",
    primary: "--primary",
    primaryForeground: "--primary-foreground",
    secondary: "--secondary",
    secondaryForeground: "--secondary-foreground",
    muted: "--muted",
    mutedForeground: "--muted-foreground",
    accent: "--accent",
    accentForeground: "--accent-foreground",
    border: "--border",
    input: "--input",
    ring: "--ring",
  };
  for (const [key, value] of Object.entries(theme.colors)) {
    const cssVar = mapping[key];
    if (cssVar) {
      root.style.setProperty(cssVar, value);
    }
  }
}
