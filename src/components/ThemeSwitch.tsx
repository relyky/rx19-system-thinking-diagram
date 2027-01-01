import { useState } from 'react'
import { applyTheme, loadTheme, type Theme } from '../lib/theme'

const OPTIONS: { value: Theme; label: string }[] = [
  { value: 'system', label: '系統' },
  { value: 'light', label: '淺色' },
  { value: 'dark', label: '深色' },
]

export default function ThemeSwitch() {
  const [theme, setTheme] = useState(loadTheme)
  return (
    <fieldset className="theme-switch">
      <legend className="visually-hidden">色彩模式</legend>
      {OPTIONS.map(({ value, label }) => (
        <label key={value}>
          <input
            type="radio"
            name="theme"
            className="visually-hidden"
            data-testid={`theme-${value}-radio`}
            value={value}
            checked={theme === value}
            onChange={() => {
              setTheme(value)
              applyTheme(value)
            }}
          />
          {label}
        </label>
      ))}
    </fieldset>
  )
}
