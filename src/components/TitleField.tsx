import { useRef } from 'react'
import { DEFAULT_TITLES, normalizeTitle } from '../lib/diagramFile'
import type { DiagramKind } from '../lib/types'

interface Props {
  kind: DiagramKind
  title: string
  onChange: (title: string) => void
}

export default function TitleField({ kind, title, onChange }: Props) {
  const beforeEdit = useRef(title)
  return (
    <h1>
      <input
        className="title-input"
        aria-label="圖的標題"
        placeholder={DEFAULT_TITLES[kind]}
        autoComplete="off"
        value={title}
        onFocus={() => {
          beforeEdit.current = title
        }}
        onChange={(e) => onChange(e.currentTarget.value)}
        onBlur={(e) => onChange(normalizeTitle(e.currentTarget.value, kind))}
        onKeyDown={(e) => {
          // 注音等輸入法選字時的 Enter／Esc 不算完成（Safari 需看 keyCode 229）
          if (e.nativeEvent.isComposing || e.keyCode === 229) return
          if (e.key === 'Escape') {
            // blur 會讀取欄位目前的值，所以要直接還原欄位
            e.currentTarget.value = beforeEdit.current
          }
          if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur()
        }}
      />
    </h1>
  )
}
