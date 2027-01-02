import { useRef } from 'react'
import type { DiagramKind } from '../lib/types'
import ThemeSwitch from './ThemeSwitch'
import TitleField from './TitleField'

interface Props {
  kind: DiagramKind
  title: string
  onTitleChange: (title: string) => void
  empty: boolean
  exporting: boolean
  onAdd: (type: 'variable' | 'stock') => void
  onNew: () => void
  onPickTemplate: () => void
  onImport: (file: File) => void
  onExportJson: () => void
  onExportPng: () => void
  onClear: () => void
}

export default function Toolbar(props: Props) {
  const { empty, exporting } = props
  const fileInput = useRef<HTMLInputElement>(null)
  return (
    <header className="topbar">
      <TitleField kind={props.kind} title={props.title} onChange={props.onTitleChange} />
      <div className="toolbar-end">
        <div className="actions">
          {props.kind === 'sfd' && (
            <button type="button" className="primary" onClick={() => props.onAdd('stock')}>
              新增存量
            </button>
          )}
          <button
            type="button"
            className={props.kind === 'cld' ? 'primary' : undefined}
            onClick={() => props.onAdd('variable')}
          >
            {props.kind === 'cld' ? '新增變數' : '新增輔助變數'}
          </button>
          <button type="button" onClick={props.onNew}>
            新圖
          </button>
          <button type="button" onClick={props.onPickTemplate}>
            範本
          </button>
          <button type="button" onClick={() => fileInput.current?.click()}>
            匯入 JSON
          </button>
          <button type="button" disabled={empty} onClick={props.onExportJson}>
            匯出 JSON
          </button>
          <button type="button" disabled={empty || exporting} onClick={props.onExportPng}>
            匯出 PNG
          </button>
          <button type="button" disabled={empty} onClick={props.onClear}>
            清空
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            hidden
            aria-label="選擇要匯入的 JSON 檔"
            onChange={(e) => {
              const file = e.currentTarget.files?.[0]
              // 清掉選取，才能再次選同一個檔案
              e.currentTarget.value = ''
              if (file) props.onImport(file)
            }}
          />
        </div>
        <ThemeSwitch />
      </div>
    </header>
  )
}
