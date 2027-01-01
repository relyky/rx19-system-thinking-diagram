import type { Bend, CausalEdge } from './types'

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
  /** 極性符號的位置，靠近箭頭 */
  label: Point
  /** 延遲記號的位置，在弧線中點，弧線太短時往起點讓開；angle 是該處弧線的角度（度） */
  delay: Point & { angle: number }
  bounds: Rect
}

const BEND = 0.38
const DEEP_BEND = 0.85
/** 拖曳翻轉彎向的門檻（螢幕像素） */
const FLIP_DISTANCE = 24
const GAP = 4
const ARROW_LENGTH = 11
const ARROW_HALF_WIDTH = 5.5
/** 極性符號中心到箭頭尖端的距離 */
const LABEL_DISTANCE = 32
/** 弧線短時可縮到這個距離，再近就會蓋住箭頭 */
const MIN_LABEL_DISTANCE = 24
/** 極性符號與延遲記號中心的最小距離 */
const MARK_SPACING = 18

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
 * 逆時針連線遇到順時針的反向連線時，兩條會在同一側，逆時針這條要彎得更深才不會重疊。
 */
export function needsDeepBend(
  { source, target, data }: Pick<CausalEdge, 'source' | 'target' | 'data'>,
  edges: readonly CausalEdge[],
): boolean {
  return (
    data?.bend === 'ccw' &&
    edges.some((e) => e.source === target && e.target === source && e.data?.bend !== 'ccw')
  )
}

/** 位移 move 朝順時針那一側的分量；負值代表朝逆時針側。 */
export function clockwiseOffset(source: Rect, target: Rect, move: Point): number {
  const s = center(source)
  const e = center(target)
  const length = Math.hypot(e.x - s.x, e.y - s.y) || 1
  return (move.x * (e.y - s.y) - move.y * (e.x - s.x)) / length
}

/**
 * 拖曳中的彎向。offset 是從按下處算起的 clockwiseOffset：
 * 朝另一側超過門檻就翻轉，拖回按下處再翻回來，避免在門檻附近來回跳動。
 */
export function bendWhileDragging(initial: Bend, current: Bend, offset: number): Bend {
  const towardOther = initial === 'cw' ? -offset : offset
  const flipped = towardOther >= (current === initial ? FLIP_DISTANCE : 0)
  if (!flipped) return initial
  return initial === 'cw' ? 'ccw' : 'cw'
}

/**
 * 兩節點間的弧線。彎向相同時，A→B 與 B→A 會分居兩側。
 * 節點重疊而沒有空間畫線時回傳 null。
 */
export function getEdgeArc(
  source: Rect,
  target: Rect,
  bend: Bend = 'cw',
  deep = false,
): EdgeArc | null {
  const amount = (bend === 'cw' ? 1 : -1) * (deep ? DEEP_BEND : BEND)
  const s = center(source)
  const e = center(target)
  const c = {
    x: (s.x + e.x) / 2 + (e.y - s.y) * amount,
    y: (s.y + e.y) / 2 - (e.x - s.x) * amount,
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

  /** 從 t=end 沿曲線往起點退，直到與該點相距 distance；空間不足時停在起點。 */
  const backFrom = (end: number, distance: number) => {
    const p = at(end)
    let low = from
    let high = end
    for (let n = 0; n < 12; n++) {
      const mid = (low + high) / 2
      const q = at(mid)
      if (Math.hypot(p.x - q.x, p.y - q.y) > distance) low = mid
      else high = mid
    }
    return low
  }
  const middle = (from + to) / 2
  const half = Math.hypot(tip.x - at(middle).x, tip.y - at(middle).y)
  const labelAt = backFrom(
    to,
    Math.min(LABEL_DISTANCE, Math.max(MIN_LABEL_DISTANCE, half / 2)),
  )
  const delayAt = Math.min(middle, backFrom(labelAt, MARK_SPACING))
  const ahead = lerp(c, e, delayAt)
  const behind = lerp(s, c, delayAt)
  const angle = (Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 180) / Math.PI

  const onCurve = Array.from({ length: 17 }, (_, i) => at(from + ((to - from) * i) / 16))
  const xs = [...onCurve, left, right].map((p) => p.x)
  const ys = [...onCurve, left, right].map((p) => p.y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)

  return {
    path: `M ${start.x},${start.y} Q ${control.x},${control.y} ${base.x},${base.y}`,
    arrow: [tip, left, right].map((p) => `${p.x},${p.y}`).join(' '),
    label: at(labelAt),
    delay: { ...at(delayAt), angle },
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
