import type { Edge, Node } from '@xyflow/react'

export type Polarity = '+' | '-'

export type VariableNode = Node<{ label: string }, 'variable'>
export type CausalEdge = Edge<{ polarity: Polarity }, 'causal'>

export interface Diagram {
  nodes: VariableNode[]
  edges: CausalEdge[]
}

/** 匯出檔與 localStorage 共用的格式，只保留圖的內容，不含 React Flow 的執行期欄位。 */
export interface DiagramFile {
  version: 1
  nodes: { id: string; label: string; x: number; y: number }[]
  edges: { id: string; source: string; target: string; polarity: Polarity }[]
}
