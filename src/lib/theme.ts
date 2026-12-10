// Light / dark theme. The choice is kept in localStorage so it survives a reload.
// index.html applies the saved theme before React starts, so the page never flashes.

export type Theme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'bite-theme' // keep in sync with the script in index.html

export function currentTheme(): Theme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

export function applyTheme(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark')
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Storage blocked (private mode): the theme still applies until reload.
  }
}
