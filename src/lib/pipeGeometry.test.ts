import { describe, expect, it } from 'vitest'
import type { Rect } from './edgeGeometry'
import { layoutPipes } from './pipeGeometry'
import { createFlowBetween, createStock } from './sfd'

const stock: Rect = { x: 0, y: 0, width: 100, height: 56 }
const other: Rect = { x: 1000, y: 1000, width: 100, height: 56 }

/** 從同一個存量流出的管線，只取接在該存量的那一端 */
function outlets(...valves: [x: number, y: number][]) {
  const nodes = [createStock('s', '', 0, 0), createStock('o', '', 1000, 1000)]
  const rects = new Map([
    ['s', stock],
    ['o', other],
  ])
  const flows = valves.flatMap(([x, y], i) => {
    rects.set(`f${i}`, { x: x - 22, y: y - 16, width: 44, height: 32 })
    return createFlowBetween(`f${i}`, '', { x, y }, 's', 'o')
  })
  return layoutPipes([...nodes, ...flows], rects).filter((p) => p.endId === 's')
}

describe('layoutPipes', () => {
  it('閥門與存量同高時走水平直線', () => {
    const [right, left] = outlets([200, 20], [-100, 30])
    expect([right.tip, right.path]).toEqual([{ x: 100, y: 20 }, 'M 100,20 L 200,20'])
    expect(left.tip).toEqual({ x: 0, y: 30 })
  })

  it('閥門在存量正下方時走垂直直線', () => {
    expect(outlets([30, 200])[0].path).toBe('M 30,56 L 30,200')
  })

  it('其餘位置從上下緣中央出來再轉彎', () => {
    expect(outlets([200, 150])[0].path).toBe('M 50,56 L 50,150 L 200,150')
    expect(outlets([200, -90])[0].tip).toEqual({ x: 50, y: 0 })
  })

  it('同側的多條管線錯開且不交叉', () => {
    const [near, far, left] = outlets([200, 120], [200, 200], [-100, 150])
    const xs = [left, far, near].map((p) => p.tip.x)
    expect(xs[0]).toBeLessThan(xs[1])
    expect(xs[1]).toBeLessThan(xs[2])
  })

  it('轉彎的管線避開垂直的管線，出口仍在存量的寬度內', () => {
    const [straight, a, b] = outlets([50, 200], [200, 120], [-100, 120])
    expect(straight.tip.x).toBe(50)
    for (const { tip } of [a, b]) {
      expect(Math.abs(tip.x - 50)).toBeGreaterThan(15)
      expect(tip.x).toBeGreaterThan(0)
      expect(tip.x).toBeLessThan(100)
    }
  })

  it('只有流向端點的那一段有箭頭', () => {
    const nodes = [createStock('s', '', 0, 0), ...createFlowBetween('f', '', { x: 200, y: 28 }, { x: 300, y: 28 }, 's')]
    const rects = new Map([
      ['s', stock],
      ['f', { x: 178, y: 12, width: 44, height: 32 }],
      ['f:from', { x: 274, y: 11, width: 52, height: 34 }],
    ])
    expect(layoutPipes(nodes, rects).map((p) => [p.side, p.arrow !== null])).toEqual([
      ['from', false],
      ['to', true],
    ])
  })

  it('尚未量測的端點不畫管線', () => {
    const nodes = createFlowBetween('f', '', { x: 0, y: 0 }, { x: -100, y: 0 }, { x: 100, y: 0 })
    expect(layoutPipes(nodes, new Map())).toEqual([])
  })
})
