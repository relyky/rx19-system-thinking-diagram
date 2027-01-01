export type Theme = 'system' | 'light' | 'dark'

// index.html 的 inline script 也使用這個 key，修改時要一併更新
const THEME_KEY = 'system-thinking-diagram:theme'

export function loadTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    return saved === 'light' || saved === 'dark' ? saved : 'system'
  } catch {
    return 'system'
  }
}

/** 套用並記住色彩模式。「系統」不設 data-theme，由 CSS 跟隨系統偏好。 */
export function applyTheme(theme: Theme) {
  const root = document.documentElement
  if (theme === 'system') delete root.dataset.theme
  else root.dataset.theme = theme

  try {
    if (theme === 'system') localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, theme)
  } catch {
    // 無法儲存時，這次的切換仍然有效
  }
}
