import { describe, expect, it } from 'vitest'
import { getEdgeArc } from './edgeGeometry'

const a = { x: 0, y: 0, width: 80, height: 30 }
const b = { x: 300, y: 0, width: 80, height: 30 }

describe('getEdgeArc', () => {
  it('來回兩條連線分居兩側', () => {
    expect(getEdgeArc(a, b)!.label.y).toBeLessThan(0)
    expect(getEdgeArc(b, a)!.label.y).toBeGreaterThan(30)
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
