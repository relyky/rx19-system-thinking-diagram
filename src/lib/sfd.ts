import type { Point } from './edgeGeometry'
import type { Link } from './loops'
import { FLOW_SIDES, layoutPipes, pipeId, rectsOf } from './pipeGeometry'
import type {
  CausalEdge,
  CloudNode,
  DiagramNode,
  FlowNode,
  FlowSide,
  StockNode,
} from './types'

export const VALVE_SIZE = { width: 44, height: 32 }
export const CLOUD_SIZE = { width: 52, height: 34 }

/** 流量的一端：存量的 id，或雲朵的中心點 */
export type FlowEnd = string | Point

export const cloudId = (flowId: string, side: FlowSide) => `${flowId}:${side}`

export const otherSide = (side: FlowSide): FlowSide => (side === 'from' ? 'to' : 'from')

/** 節點的名稱；雲朵沒有名稱 */
export const labelOf = ({ data }: Pick<DiagramNode, 'data'>): string =>
  data.label ?? '系統邊界外'

export function createStock(
  id: string,
  label: string,
  x: number,
  y: number,
  width?: number,
): StockNode {
  return { id, type: 'stock', position: { x, y }, data: { label, width } }
}

/** 雲朵隨流量產生與消失，不能單獨刪除 */
export function createCloud(flowId: string, side: FlowSide, x: number, y: number): CloudNode {
  return {
    id: cloudId(flowId, side),
    type: 'cloud',
    position: { x, y },
    data: {},
    deletable: false,
  }
}

const cloudAt = (flowId: string, side: FlowSide, center: Point) =>
  createCloud(flowId, side, center.x - CLOUD_SIZE.width / 2, center.y - CLOUD_SIZE.height / 2)

export function createFlow(
  id: string,
  label: string,
  x: number,
  y: number,
  from: string,
  to: string,
): FlowNode {
  return { id, type: 'flow', position: { x, y }, data: { label, from, to } }
}

/** 建立流量與所需的雲朵，閥門的中心在 center */
export function createFlowBetween(
  id: string,
  label: string,
  center: Point,
  from: FlowEnd,
  to: FlowEnd,
): (FlowNode | CloudNode)[] {
  const clouds: CloudNode[] = []
  const resolve = (end: FlowEnd, side: FlowSide) => {
    if (typeof end === 'string') return end
    const cloud = cloudAt(id, side, end)
    clouds.push(cloud)
    return cloud.id
  }
  const fromId = resolve(from, 'from')
  const toId = resolve(to, 'to')
  const x = center.x - VALVE_SIZE.width / 2
  const y = center.y - VALVE_SIZE.height / 2
  return [createFlow(id, label, x, y, fromId, toId), ...clouds]
}

/** 把流量的一端改接到存量或雲朵 */
export function reconnectFlow(
  nodes: DiagramNode[],
  flowId: string,
  side: FlowSide,
  end: FlowEnd,
): DiagramNode[] {
  const own = cloudId(flowId, side)
  const endId = typeof end === 'string' ? end : own
  const next = nodes
    .filter((n) => n.id !== own)
    .map((n) =>
      n.id === flowId && n.type === 'flow' ? { ...n, data: { ...n.data, [side]: endId } } : n,
    )
  return typeof end === 'string' ? next : [...next, cloudAt(flowId, side, end)]
}

/**
 * 節點變動後補齊流量的兩端：存量被刪除時改接雲朵，並移除沒有流量使用的雲朵。
 */
export function repairFlows(prev: DiagramNode[], next: DiagramNode[]): DiagramNode[] {
  if (!next.some((n) => n.type === 'flow' || n.type === 'cloud')) return next
  const ids = new Set(next.map((n) => n.id))
  const broken = next.some(
    (n) => n.type === 'flow' && FLOW_SIDES.some((side) => !ids.has(n.data[side])),
  )
  const tips = broken
    ? new Map(layoutPipes(prev, rectsOf(prev)).map((pipe) => [pipe.id, pipe.tip]))
    : new Map<string, Point>()

  const used = new Set<string>()
  const added: CloudNode[] = []
  const nodes = next.map((node) => {
    if (node.type !== 'flow') return node
    const data = { ...node.data }
    for (const side of FLOW_SIDES) {
      if (!ids.has(data[side])) {
        const center = { ...(tips.get(pipeId(node.id, side)) ?? node.position) }
        let cloud = cloudAt(node.id, side, center)
        // 同一個存量留下的雲朵可能落在相同位置
        while (added.some((other) => overlaps(other, cloud))) {
          center.y += CLOUD_SIZE.height + 4
          cloud = cloudAt(node.id, side, center)
        }
        added.push(cloud)
        data[side] = cloud.id
      }
      used.add(data[side])
    }
    return data.from === node.data.from && data.to === node.data.to ? node : { ...node, data }
  })
  return [...nodes.filter((n) => n.type !== 'cloud' || used.has(n.id)), ...added]
}

const overlaps = (a: CloudNode, b: CloudNode) =>
  Math.abs(a.position.x - b.position.x) < CLOUD_SIZE.width &&
  Math.abs(a.position.y - b.position.y) < CLOUD_SIZE.height

/**
 * 移動存量時，流量跟著走：另一端是雲朵就整組平移，另一端是存量則閥門移動一半。
 * moved 是這次直接移動的節點，不再重複位移。
 */
export function followStocks(
  prev: DiagramNode[],
  next: DiagramNode[],
  moved: ReadonlySet<string>,
): DiagramNode[] {
  if (moved.size === 0) return next
  const before = new Map(prev.map((n) => [n.id, n]))
  const after = new Map(next.map((n) => [n.id, n]))
  const shifts = new Map<string, Point>()
  for (const node of next) {
    if (node.type !== 'flow') continue
    for (const side of FLOW_SIDES) {
      const id = node.data[side]
      const a = before.get(id)
      const b = after.get(id)
      if (!moved.has(id) || a?.type !== 'stock' || !b) continue
      const d = { x: b.position.x - a.position.x, y: b.position.y - a.position.y }
      const other = node.data[otherSide(side)]
      const whole = after.get(other)?.type === 'cloud'
      const ratio = whole ? 1 : 0.5
      const shift = shifts.get(node.id) ?? { x: 0, y: 0 }
      shifts.set(node.id, { x: shift.x + d.x * ratio, y: shift.y + d.y * ratio })
      if (whole) shifts.set(other, d)
    }
  }
  if (shifts.size === 0) return next
  return next.map((n) => {
    const d = shifts.get(n.id)
    if (!d || moved.has(n.id)) return n
    return { ...n, position: { x: n.position.x + d.x, y: n.position.y + d.y } }
  })
}

/** 不能建立這條連線的原因；可以建立時回傳 null。兩種圖共用，因果環路圖只有變數。 */
export function linkProblem(
  source: DiagramNode | undefined,
  target: DiagramNode | undefined,
  edges: readonly Pick<CausalEdge, 'source' | 'target'>[],
): string | null {
  if (!source || !target || source.id === target.id) return '連線的兩端必須是不同的元素。'
  if (target.type === 'stock') return '資訊連結不能指向存量：存量只能由流量改變。請改連到流量。'
  if (source.type === 'cloud' || target.type === 'cloud') return '雲朵在系統邊界外，不能建立資訊連結。'
  if (edges.some((e) => e.source === source.id && e.target === target.id)) return '這條連線已經存在。'
  return null
}

/** 環路分析用的影響關係：流入使存量增加，流出使存量減少（影響方向與管線箭頭相反）。 */
export function influences(nodes: readonly DiagramNode[], edges: readonly CausalEdge[]): Link[] {
  const stocks = new Set(nodes.filter((n) => n.type === 'stock').map((n) => n.id))
  const flows = nodes.flatMap((node): Link[] =>
    node.type !== 'flow'
      ? []
      : FLOW_SIDES.filter((side) => stocks.has(node.data[side])).map((side) => ({
          id: pipeId(node.id, side),
          source: node.id,
          target: node.data[side],
          polarity: side === 'to' ? '+' : '-',
        })),
  )
  return [
    ...edges.map(({ id, source, target, data }) => ({
      id,
      source,
      target,
      polarity: data?.polarity ?? '+',
    })),
    ...flows,
  ]
}
