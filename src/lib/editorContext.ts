import { createContext, useContext } from 'react'
import type { Loop } from './loops'

export interface EditorContextValue {
  highlighted: Loop | null
  /** 正在改名的變數 */
  editingId: string | null
  setEditingId: (id: string | null) => void
}

export const EditorContext = createContext<EditorContextValue | null>(null)

export function useEditor(): EditorContextValue {
  const value = useContext(EditorContext)
  if (!value) throw new Error('useEditor 必須在 EditorContext 內使用')
  return value
}
