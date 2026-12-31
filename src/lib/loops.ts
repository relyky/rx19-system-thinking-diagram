import type { Polarity } from './types'

export interface Link {
  id: string
  source: string
  target: string
  polarity: Polarity
}

export interface Loop {
  /** 由環路的連線組成，圖的其他部分改變時仍維持不變。 */
  key: string
  /** R1、B1… */
  name: string
  kind: 'R' | 'B'
  nodeIds: string[]
  edgeIds: string[]
}

export interface LoopResult {
  loops: Loop[]
  /** 環路數超過上限，清單不完整。 */
  truncated: boolean
}

export const MAX_LOOPS = 200

/**
 * 以 Johnson 演算法列出所有基本環路。
 * 「−」連線數為偶數是增強環路（R），奇數是調節環路（B）。
 */
export function findLoops(links: readonly Link[], limit = MAX_LOOPS): LoopResult {
  const outgoing = new Map<string, Link[]>()
  for (const link of links) {
    if (!outgoing.has(link.source)) outgoing.set(link.source, [])
    if (!outgoing.has(link.target)) outgoing.set(link.target, [])
    outgoing.get(link.source)!.push(link)
  }
  const order = new Map([...outgoing.keys()].map((id, i) => [id, i]))

  const found: Link[][] = []
  let truncated = false

  for (const [start, startIndex] of order) {
    const blocked = new Set<string>()
    const blockedBy = new Map<string, Set<string>>()
    const path: Link[] = []

    const unblock = (id: string) => {
      const pending = [id]
      while (pending.length > 0) {
        const current = pending.pop()!
        if (!blocked.delete(current)) continue
        pending.push(...(blockedBy.get(current) ?? []))
        blockedBy.delete(current)
      }
    }

    const visit = (id: string): boolean => {
      let closed = false
      blocked.add(id)
      // 只走順序在起點之後的節點，每個環路才會剛好出現一次
      const next = outgoing.get(id)!.filter((l) => order.get(l.target)! >= startIndex)
      for (const link of next) {
        if (truncated) break
        path.push(link)
        if (link.target === start) {
          if (found.length === limit) truncated = true
          else found.push([...path])
          closed = true
        } else if (!blocked.has(link.target) && visit(link.target)) {
          closed = true
        }
        path.pop()
      }
      if (closed) {
        unblock(id)
      } else {
        for (const { target } of next) {
          if (!blockedBy.has(target)) blockedBy.set(target, new Set())
          blockedBy.get(target)!.add(id)
        }
      }
      return closed
    }

    visit(start)
    if (truncated) break
  }

  const count = { R: 0, B: 0 }
  const loops = found
    .sort((a, b) => a.length - b.length)
    .map((path): Loop => {
      const negatives = path.filter((l) => l.polarity === '-').length
      const kind = negatives % 2 === 0 ? 'R' : 'B'
      const edgeIds = path.map((l) => l.id)
      return {
        key: JSON.stringify([...edgeIds].sort()),
        name: `${kind}${++count[kind]}`,
        kind,
        nodeIds: path.map((l) => l.source),
        edgeIds,
      }
    })
  return { loops, truncated }
}
