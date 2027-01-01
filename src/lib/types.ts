import type { Edge, Node } from '@xyflow/react'

export type Polarity = '+' | '-'

/** 弧線從起點走到終點時的轉向：順時針或逆時針 */
export type Bend = 'cw' | 'ccw'

/** width 是使用者縮窄後的寬度，沒有值時隨名稱自動展開 */
export type VariableNode = Node<{ label: string; width?: number }, 'variable'>
export type CausalEdge = Edge<{ polarity: Polarity; bend: Bend; delay: boolean }, 'causal'>

export interface Diagram {
  title: string
  nodes: VariableNode[]
  edges: CausalEdge[]
}

/** 匯出檔與 localStorage 共用的格式，只保留圖的內容，不含 React Flow 的執行期欄位。 */
export interface DiagramFile {
  version: 1
  /** 舊檔沒有此欄 */
  title?: string
  nodes: { id: string; label: string; x: number; y: number; width?: number }[]
  edges: {
    id: string
    source: string
    target: string
    polarity: Polarity
    /** 舊檔沒有此欄 */
    bend?: Bend
    /** 舊檔沒有此欄 */
    delay?: boolean
  }[]
}
