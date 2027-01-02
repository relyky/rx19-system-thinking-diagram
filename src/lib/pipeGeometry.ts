import { unionRects, type Point, type Rect } from './edgeGeometry'
import type { DiagramNode, FlowSide } from './types'

export interface Pipe {
  id: string
  flowId: string
  side: FlowSide
  /** 閥門另一頭的存量或雲朵 */
  endId: string
  path: string
  /** 箭頭三角形的 SVG points，只有流出閥門的那一段才有 */
  arrow: string | null
  /** 管線與端點外框相接處 */
  tip: Point
  /** 改接把手的位置，在管線上，避開端點的連接點 */
  grip: Point
  bounds: Rect
}

export const FLOW_SIDES: readonly FlowSide[] = ['from', 'to']
export const pipeId = (flowId: string, side: FlowSide) => `pipe:${flowId}:${side}`

/** 閥門中心離端點的邊緣至少這麼遠，管線才走直線 */
const EDGE_PAD = 6
/** 同一側相鄰管線出口的間距 */
const PORT_GAP = 26
const PORT_MARGIN = 12
const ARROW_LENGTH = 13
const ARROW_HALF_WIDTH = 10
const GRIP_DISTANCE = 26

interface Route {
  flowId: string
  side: FlowSide
  end: Rect
  endId: string
  valve: Point
  /** straight：與閥門同高或同寬，直接相連；elbow：從上緣或下緣出來再轉彎 */
  shape: 'horizontal' | 'vertical' | 'elbow'
  edge: 'left' | 'right' | 'top' | 'bottom'
  port: number
}

/** 各節點目前的範圍；尚未量測的節點不列入 */
export function rectsOf(nodes: readonly DiagramNode[]): Map<string, Rect> {
  return new Map(
    nodes.flatMap(({ id, position, measured }): [string, Rect][] =>
      measured?.width && measured.height
        ? [[id, { ...position, width: measured.width, height: measured.height }]]
        : [],
    ),
  )
}

function routeOf(valveRect: Rect, end: Rect): Pick<Route, 'valve' | 'shape' | 'edge' | 'port'> {
  const valve = { x: valveRect.x + valveRect.width / 2, y: valveRect.y + valveRect.height / 2 }
  const cx = end.x + end.width / 2
  const vertical = valve.y < end.y + end.height / 2 ? 'top' : 'bottom'
  if (valve.y >= end.y + EDGE_PAD && valve.y <= end.y + end.height - EDGE_PAD) {
    return { valve, shape: 'horizontal', edge: valve.x < cx ? 'left' : 'right', port: valve.y }
  }
  if (valve.x >= end.x + EDGE_PAD && valve.x <= end.x + end.width - EDGE_PAD) {
    return { valve, shape: 'vertical', edge: vertical, port: valve.x }
  }
  return { valve, shape: 'elbow', edge: vertical, port: cx }
}

/** 同一側有多條轉彎的管線時錯開出口，並排好順序讓它們不互相交叉。 */
function spreadPorts(routes: readonly Route[]) {
  const groups = new Map<string, Route[]>()
  for (const route of routes) {
    const key = `${route.edge} ${route.endId}`
    groups.set(key, [...(groups.get(key) ?? []), route])
  }
  for (const group of groups.values()) {
    const elbows = group.filter((r) => r.shape === 'elbow')
    if (elbows.length === 0) continue
    const fixed = group.filter((r) => r.shape === 'vertical').map((r) => r.port)
    const { end } = elbows[0]
    const center = end.x + end.width / 2
    const count = elbows.length
    const room = end.width - PORT_MARGIN * 2
    const gap = Math.min(PORT_GAP, room / Math.max(1, group.length - 1))

    let ports = Array.from({ length: count }, (_, i) => center + (i - (count - 1) / 2) * gap)
    if (fixed.length > 0) {
      const reach = Math.floor(room / 2 / gap)
      const free = Array.from({ length: reach * 2 + 1 }, (_, i) => center + (i - reach) * gap)
        .filter((x) => fixed.every((f) => Math.abs(f - x) >= gap * 0.8))
        .sort((a, b) => Math.abs(a - center) - Math.abs(b - center))
        .slice(0, count)
      // 放不下時只能重疊
      if (free.length === count) ports = free.sort((a, b) => a - b)
    }

    // 往左的在左邊、往右的在右邊；同方向時，離存量越近的越靠外
    const depth = (r: Route) => Math.abs(r.valve.y - (end.y + end.height / 2))
    const left = elbows.filter((r) => r.valve.x < center).sort((a, b) => depth(a) - depth(b))
    const right = elbows.filter((r) => r.valve.x >= center).sort((a, b) => depth(b) - depth(a))
    ;[...left, ...right].forEach((r, i) => {
      r.port = ports[i]
    })
  }
}

/** 推導所有流量的管線。管線走直角，從端點外框畫到閥門中心。 */
export function layoutPipes(
  nodes: readonly DiagramNode[],
  rects: ReadonlyMap<string, Rect>,
): Pipe[] {
  const routes = nodes.flatMap((node): Route[] => {
    const valve = rects.get(node.id)
    if (node.type !== 'flow' || !valve) return []
    return FLOW_SIDES.flatMap((side) => {
      const endId = node.data[side]
      const end = rects.get(endId)
      return end ? [{ flowId: node.id, side, end, endId, ...routeOf(valve, end) }] : []
    })
  })
  spreadPorts(routes)
  return routes.map(drawPipe)
}

function drawPipe({ flowId, side, end, endId, valve, edge, shape, port }: Route): Pipe {
  const tip = {
    x: edge === 'left' ? end.x : edge === 'right' ? end.x + end.width : port,
    y: edge === 'top' ? end.y : edge === 'bottom' ? end.y + end.height : port,
  }
  const points = shape === 'elbow' ? [tip, { x: port, y: valve.y }, valve] : [tip, valve]
  const next = points[1]
  const length = Math.hypot(next.x - tip.x, next.y - tip.y) || 1
  const dir = { x: (next.x - tip.x) / length, y: (next.y - tip.y) / length }
  const along = (distance: number): Point => ({
    x: tip.x + dir.x * distance,
    y: tip.y + dir.y * distance,
  })

  const base = along(Math.min(ARROW_LENGTH, length))
  const head = [
    tip,
    { x: base.x - dir.y * ARROW_HALF_WIDTH, y: base.y + dir.x * ARROW_HALF_WIDTH },
    { x: base.x + dir.y * ARROW_HALF_WIDTH, y: base.y - dir.x * ARROW_HALF_WIDTH },
  ]
  const outflow = side === 'to'
  const line = outflow ? [base, ...points.slice(1)] : points
  return {
    id: pipeId(flowId, side),
    flowId,
    side,
    endId,
    path: `M ${line.map((p) => `${p.x},${p.y}`).join(' L ')}`,
    arrow: outflow ? head.map((p) => `${p.x},${p.y}`).join(' ') : null,
    tip,
    grip: along(Math.min(GRIP_DISTANCE, length / 2)),
    bounds: unionRects([...points, ...(outflow ? head : [])].map((p) => ({ ...p, width: 0, height: 0 }))),
  }
}
