export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

interface Point {
  x: number
  y: number
}

export interface EdgeArc {
  path: string
  /** 箭頭三角形的 SVG points */
  arrow: string
  label: Point
  bounds: Rect
}

const BEND = 0.38
const GAP = 4
const ARROW_LENGTH = 11
const ARROW_HALF_WIDTH = 5.5

const lerp = (a: Point, b: Point, t: number): Point => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
})

const center = (r: Rect): Point => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 })

/** 曲線從 rect 內的 t=0 出發，第一次離開 rect 的 t。 */
function exitAt(at: (t: number) => Point, rect: Rect): number {
  const inside = (p: Point) =>
    p.x >= rect.x - GAP &&
    p.x <= rect.x + rect.width + GAP &&
    p.y >= rect.y - GAP &&
    p.y <= rect.y + rect.height + GAP
  const steps = 64
  let i = 1
  while (i <= steps && inside(at(i / steps))) i++
  if (i > steps) return 1
  let low = (i - 1) / steps
  let high = i / steps
  for (let n = 0; n < 12; n++) {
    const mid = (low + high) / 2
    if (inside(at(mid))) low = mid
    else high = mid
  }
  return high
}

/**
 * 兩節點間的弧線。一律朝行進方向的同一側彎曲，
 * 所以 A→B 與 B→A 會分居兩側。節點重疊而沒有空間畫線時回傳 null。
 */
export function getEdgeArc(source: Rect, target: Rect): EdgeArc | null {
  const s = center(source)
  const e = center(target)
  const c = {
    x: (s.x + e.x) / 2 + (e.y - s.y) * BEND,
    y: (s.y + e.y) / 2 - (e.x - s.x) * BEND,
  }
  const at = (t: number) => lerp(lerp(s, c, t), lerp(c, e, t), t)

  const from = exitAt(at, source)
  const to = 1 - exitAt((t) => at(1 - t), target)
  if (from >= to) return null

  const start = at(from)
  const tip = at(to)
  // 原曲線在 [from, to] 區段的控制點
  const control = lerp(lerp(s, c, from), lerp(c, e, from), to)

  const length = Math.hypot(tip.x - control.x, tip.y - control.y) || 1
  const dir = { x: (tip.x - control.x) / length, y: (tip.y - control.y) / length }
  const base = { x: tip.x - dir.x * ARROW_LENGTH, y: tip.y - dir.y * ARROW_LENGTH }
  const left = { x: base.x - dir.y * ARROW_HALF_WIDTH, y: base.y + dir.x * ARROW_HALF_WIDTH }
  const right = { x: base.x + dir.y * ARROW_HALF_WIDTH, y: base.y - dir.x * ARROW_HALF_WIDTH }

  const onCurve = Array.from({ length: 17 }, (_, i) => at(from + ((to - from) * i) / 16))
  const xs = [...onCurve, left, right].map((p) => p.x)
  const ys = [...onCurve, left, right].map((p) => p.y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)

  return {
    path: `M ${start.x},${start.y} Q ${control.x},${control.y} ${base.x},${base.y}`,
    arrow: [tip, left, right].map((p) => `${p.x},${p.y}`).join(' '),
    label: at((from + to) / 2),
    bounds: { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y },
  }
}

export function unionRects(rects: readonly Rect[]): Rect {
  const x = Math.min(...rects.map((r) => r.x))
  const y = Math.min(...rects.map((r) => r.y))
  return {
    x,
    y,
    width: Math.max(...rects.map((r) => r.x + r.width)) - x,
    height: Math.max(...rects.map((r) => r.y + r.height)) - y,
  }
}
