import type { Edge, Node } from '@xyflow/react'

/** 因果環路圖或存量流量圖 */
export type DiagramKind = 'cld' | 'sfd'

export type Polarity = '+' | '-'

/** 弧線從起點走到終點時的轉向：順時針或逆時針 */
export type Bend = 'cw' | 'ccw'

/** 流量的兩端：物質從 from 流向 to */
export type FlowSide = 'from' | 'to'

/**
 * 因果環路圖的變數，也是存量流量圖的輔助變數。
 * width 是使用者縮窄後的寬度，沒有值時隨名稱自動展開
 */
export type VariableNode = Node<{ label: string; width?: number }, 'variable'>
export type StockNode = Node<{ label: string; width?: number }, 'stock'>
/** 流量在畫布上是閥門。from、to 是存量或雲朵的 id，管線由此推導、不另外儲存，所以不會出現半條管線 */
export type FlowNode = Node<{ label: string; from: string; to: string }, 'flow'>
/** 系統邊界外的來源或去處，附屬於一個流量的一端 */
export type CloudNode = Node<Record<string, never>, 'cloud'>
export type DiagramNode = VariableNode | StockNode | FlowNode | CloudNode

/** 因果連線，也是存量流量圖的資訊連結 */
export type CausalEdge = Edge<{ polarity: Polarity; bend: Bend; delay: boolean }, 'causal'>

export interface Diagram {
  kind: DiagramKind
  title: string
  nodes: DiagramNode[]
  edges: CausalEdge[]
}

interface EdgeRecord {
  id: string
  source: string
  target: string
  polarity: Polarity
  /** 舊檔沒有此欄 */
  bend?: Bend
  /** 舊檔沒有此欄 */
  delay?: boolean
}

interface NodeRecord {
  id: string
  label: string
  x: number
  y: number
}

/** 流量一端接的存量，或雲朵的位置 */
export type FlowEndRecord = { stock: string } | { cloud: { x: number; y: number } }

export type SfdNodeRecord =
  | (NodeRecord & { type: 'stock' | 'variable'; width?: number })
  | (NodeRecord & { type: 'flow'; from: FlowEndRecord; to: FlowEndRecord })

/** 匯出檔與 localStorage 共用的格式，只保留圖的內容，不含 React Flow 的執行期欄位。 */
export type DiagramFile =
  | {
      /** 因果環路圖 */
      version: 1
      /** 舊檔沒有此欄 */
      title?: string
      nodes: (NodeRecord & { width?: number })[]
      edges: EdgeRecord[]
    }
  | {
      version: 2
      kind: 'sfd'
      title?: string
      nodes: SfdNodeRecord[]
      edges: EdgeRecord[]
    }
