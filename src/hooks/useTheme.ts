import { useState } from 'react'
import { applyTheme, currentTheme, type Theme } from '../lib/theme'

// Current theme + a setter that applies it to the whole app at once.
export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(currentTheme)

  function setTheme(next: Theme) {
    applyTheme(next)
    setThemeState(next)
  }

  return { theme, setTheme }
}
