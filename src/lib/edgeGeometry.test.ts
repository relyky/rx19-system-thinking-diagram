import { describe, expect, it } from 'vitest'
import { createEdge } from './diagramFile'
import { bendWhileDragging, clockwiseOffset, getEdgeArc, needsDeepBend } from './edgeGeometry'

const a = { x: 0, y: 0, width: 80, height: 30 }
const b = { x: 300, y: 0, width: 80, height: 30 }

describe('getEdgeArc', () => {
  it('來回兩條連線分居兩側', () => {
    expect(getEdgeArc(a, b)!.label.y).toBeLessThan(0)
    expect(getEdgeArc(b, a)!.label.y).toBeGreaterThan(30)
  })

  it('逆時針彎向另一側', () => {
    expect(getEdgeArc(a, b, 'ccw')!.label.y).toBeGreaterThan(30)
  })

  it('來回兩條在同側時，較深的那條離得更遠', () => {
    const shallow = getEdgeArc(b, a, 'cw')!.label.y
    expect(getEdgeArc(a, b, 'ccw', true)!.label.y).toBeGreaterThan(shallow + 24)
  })

  it('節點重疊時不畫線', () => {
    expect(getEdgeArc(a, a)).toBeNull()
    expect(getEdgeArc(a, { ...a, x: 10 })).toBeNull()
  })

  it('範圍涵蓋超出節點的弧線', () => {
    const arc = getEdgeArc(a, b)!
    expect(arc.bounds.y).toBeLessThanOrEqual(arc.label.y)
  })
})

describe('needsDeepBend', () => {
  const ab = (bend: 'cw' | 'ccw') => createEdge('ab', 'a', 'b', '+', bend)
  const ba = (bend: 'cw' | 'ccw') => createEdge('ba', 'b', 'a', '+', bend)

  it('同側時只有逆時針那條加深', () => {
    const edges = [ab('ccw'), ba('cw')]
    expect(edges.map((e) => needsDeepBend(e, edges))).toEqual([true, false])
  })

  it('分居兩側或沒有反向連線時不加深', () => {
    for (const edges of [[ab('cw'), ba('cw')], [ab('ccw'), ba('ccw')], [ab('ccw')]]) {
      expect(edges.some((e) => needsDeepBend(e, edges))).toBe(false)
    }
  })
})

describe('拖曳翻轉彎向', () => {
  it('順時針側的位移為正，沿著連線移動為零', () => {
    expect(clockwiseOffset(a, b, { x: 0, y: -10 })).toBeCloseTo(10)
    expect(clockwiseOffset(b, a, { x: 0, y: -10 })).toBeCloseTo(-10)
    expect(clockwiseOffset(a, b, { x: 50, y: 0 })).toBeCloseTo(0)
  })

  it('朝另一側超過門檻才翻轉', () => {
    expect(bendWhileDragging('cw', 'cw', -23)).toBe('cw')
    expect(bendWhileDragging('cw', 'cw', -24)).toBe('ccw')
    expect(bendWhileDragging('cw', 'cw', 100)).toBe('cw')
    expect(bendWhileDragging('ccw', 'ccw', 24)).toBe('cw')
  })

  it('翻轉後拖回按下處才翻回來', () => {
    expect(bendWhileDragging('cw', 'ccw', -10)).toBe('ccw')
    expect(bendWhileDragging('cw', 'ccw', 1)).toBe('cw')
  })
})
