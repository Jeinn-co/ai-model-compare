export type Theme = "light" | "dark"

export const THEME_KEY = "ai-model-compare-theme"

export function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === "light" || saved === "dark") return saved
  } catch {
    // Storage is optional.
  }
  return "light"
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
}
