import { describe, expect, it } from 'vitest'
import { createEdge, createNode } from './diagramFile'
import {
  createFlowBetween,
  createStock,
  followStocks,
  influences,
  linkProblem,
  reconnectFlow,
  repairFlows,
} from './sfd'
import type { DiagramNode } from './types'

const measure = (node: DiagramNode): DiagramNode => ({
  ...node,
  measured:
    node.type === 'flow'
      ? { width: 44, height: 32 }
      : node.type === 'cloud'
        ? { width: 52, height: 34 }
        : { width: 100, height: 56 },
})

/** 雲朵 → 進 → a → 轉 → b */
const nodes = [
  createStock('a', '甲', 0, 0),
  createStock('b', '乙', 300, 0),
  ...createFlowBetween('in', '進', { x: -100, y: 28 }, { x: -200, y: 28 }, 'a'),
  ...createFlowBetween('ab', '轉', { x: 200, y: 28 }, 'a', 'b'),
].map(measure)
const find = (list: DiagramNode[], id: string) => list.find((n) => n.id === id)
const move = (id: string, dx: number) =>
  nodes.map((n) => (n.id === id ? { ...n, position: { ...n.position, x: n.position.x + dx } } : n))

describe('repairFlows', () => {
  it('刪除存量時，流量的端點改成原處的雲朵', () => {
    const next = repairFlows(nodes, nodes.filter((n) => n.id !== 'a'))
    expect(find(next, 'in')?.data).toMatchObject({ from: 'in:from', to: 'in:to' })
    expect(find(next, 'ab')?.data).toMatchObject({ from: 'ab:from', to: 'b' })
    // 管線原本接在存量的左緣與右緣
    expect(find(next, 'in:to')?.position.x).toBe(0 - 26)
    expect(find(next, 'ab:from')?.position.x).toBe(100 - 26)
  })

  it('同一處留下的雲朵會錯開', () => {
    const twin = createFlowBetween('ab2', '轉', { x: 200, y: 28 }, 'a', 'b').map(measure)
    const all = [...nodes, ...twin]
    const next = repairFlows(all, all.filter((n) => n.id !== 'a'))
    const first = find(next, 'ab:from')!.position
    const second = find(next, 'ab2:from')!.position
    expect(second.y - first.y).toBeGreaterThanOrEqual(34)
  })

  it('刪除流量時，雲朵一併移除', () => {
    const next = repairFlows(nodes, nodes.filter((n) => n.id !== 'in'))
    expect(next.map((n) => n.id)).toEqual(['a', 'b', 'ab'])
  })
})

describe('reconnectFlow', () => {
  it('接上存量時移除雲朵，拔起時產生雲朵', () => {
    const attached = reconnectFlow(nodes, 'in', 'from', 'b')
    expect(find(attached, 'in')?.data).toMatchObject({ from: 'b', to: 'a' })
    expect(find(attached, 'in:from')).toBeUndefined()

    const detached = reconnectFlow(attached, 'in', 'to', { x: 10, y: 20 })
    expect(find(detached, 'in')?.data).toMatchObject({ from: 'b', to: 'in:to' })
    expect(find(detached, 'in:to')?.type).toBe('cloud')
  })
})

describe('followStocks', () => {
  it('另一端是雲朵時整組平移，是存量時閥門移動一半', () => {
    const next = followStocks(nodes, move('a', 40), new Set(['a']))
    const shift = (id: string) => find(next, id)!.position.x - find(nodes, id)!.position.x
    expect(['in', 'in:from', 'ab', 'b'].map(shift)).toEqual([40, 40, 20, 0])
  })

  it('一起拖曳的流量不重複位移', () => {
    const moved = move('a', 40)
    const next = followStocks(nodes, moved, new Set(['a', 'in', 'in:from', 'ab']))
    expect(next).toEqual(moved)
  })
})

describe('linkProblem', () => {
  const variable = createNode('v', '變數', 0, 0)
  const get = (id: string) => (id === 'v' ? variable : find(nodes, id))
  it.each([
    ['存量到流量', 'a', 'ab', null],
    ['流量到變數', 'ab', 'v', null],
    ['指向存量', 'v', 'a', '不能指向存量'],
    ['從雲朵出發', 'in:from', 'v', '雲朵'],
    ['指向自己', 'v', 'v', '不同'],
    ['重複', 'b', 'v', '已經存在'],
  ])('%s', (_, source, target, expected) => {
    const problem = linkProblem(get(source), get(target), [{ source: 'b', target: 'v' }])
    if (expected === null) expect(problem).toBeNull()
    else expect(problem).toContain(expected)
  })
})

describe('influences', () => {
  it('流入是正向、流出是反向影響，雲朵不算', () => {
    const links = influences(nodes, [createEdge('e', 'b', 'ab', '-')])
    expect(links.map((l) => `${l.source}${l.polarity}${l.target}`)).toEqual([
      'b-ab',
      'in+a',
      'ab-a',
      'ab+b',
    ])
  })
})
