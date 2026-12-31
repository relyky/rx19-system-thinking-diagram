import { describe, expect, it } from 'vitest'
import { findLoops, type Link } from './loops'

/** 'a+b' 表示 a 到 b 的正向連線 */
const links = (...specs: string[]): Link[] =>
  specs.map((s) => ({ id: s, source: s[0], target: s[2], polarity: s[1] as '+' | '-' }))

const summary = (specs: string[]) =>
  findLoops(links(...specs)).loops.map((l) => `${l.name}:${l.nodeIds.join('')}`)

function completeGraph(n: number): Link[] {
  const all: Link[] = []
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      if (i !== j) all.push({ id: `${i}-${j}`, source: `${i}`, target: `${j}`, polarity: '+' })
  return all
}

describe('findLoops', () => {
  it('沒有連線或沒有封閉路徑時不回報環路', () => {
    expect(summary([])).toEqual([])
    expect(summary(['a+b', 'b+c', 'a+c'])).toEqual([])
  })

  it('負向連線為偶數是 R，奇數是 B', () => {
    expect(summary(['a+b', 'b+c', 'c+a'])).toEqual(['R1:abc'])
    expect(summary(['a-b', 'b+c', 'c-a'])).toEqual(['R1:abc'])
    expect(summary(['a+b', 'b-c', 'c+a'])).toEqual(['B1:abc'])
    expect(summary(['a-b', 'b-c', 'c-a'])).toEqual(['B1:abc'])
  })

  it('兩個節點互連算一個環路', () => {
    expect(summary(['a+b', 'b-a'])).toEqual(['B1:ab'])
  })

  it('共用節點的環路分別列出並各自編號', () => {
    expect(summary(['a+b', 'b+a', 'b+c', 'c-b', 'c+d', 'd+c'])).toEqual(['R1:ab', 'B1:bc', 'R2:cd'])
  })

  it('完整圖的環路不遺漏也不重複', () => {
    // K4：6 個二節點、8 個三節點、6 個四節點
    const { loops, truncated } = findLoops(completeGraph(4))
    expect(loops).toHaveLength(20)
    expect(new Set(loops.map((l) => l.key)).size).toBe(20)
    expect(truncated).toBe(false)
  })

  it('只有超過上限時才標示清單不完整', () => {
    expect(findLoops(completeGraph(4), 20).truncated).toBe(false)
    const over = findLoops(completeGraph(4), 19)
    expect(over.loops).toHaveLength(19)
    expect(over.truncated).toBe(true)
  })

  it('環路數量爆炸時仍能結束', () => {
    const { loops, truncated } = findLoops(completeGraph(30))
    expect(loops).toHaveLength(200)
    expect(truncated).toBe(true)
  })
})
