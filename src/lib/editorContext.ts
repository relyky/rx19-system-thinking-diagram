import { createContext, useContext } from 'react'
import type { Loop } from './loops'
import type { FlowSide } from './types'

export interface EditorContextValue {
  highlighted: Loop | null
  /** 正在改名的節點 */
  editingId: string | null
  setEditingId: (id: string | null) => void
  /** 拖曳流量端點時，放開就會接上的存量 */
  dropTarget: string | null
  /** 從存量上拔起流量的一端，開始拖曳改接 */
  startReconnect: (flowId: string, side: FlowSide) => void
}

export const EditorContext = createContext<EditorContextValue | null>(null)

export function useEditor(): EditorContextValue {
  const value = useContext(EditorContext)
  if (!value) throw new Error('useEditor 必須在 EditorContext 內使用')
  return value
}

/** 檢視環路時，標出環路上的節點並淡化其他節點 */
export const highlightClass = (highlighted: Loop | null, id: string): string =>
  !highlighted ? '' : highlighted.nodeIds.includes(id) ? 'is-lit' : 'is-dimmed'
