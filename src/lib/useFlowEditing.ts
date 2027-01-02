import { useReactFlow, type OnConnectEnd, type OnNodeDrag } from '@xyflow/react'
import { useCallback, useState, type Dispatch, type SetStateAction } from 'react'
import type { Point } from './edgeGeometry'
import { FLOW_SIDES } from './pipeGeometry'
import { createFlowBetween, otherSide, reconnectFlow, type FlowEnd } from './sfd'
import type { DiagramNode, FlowSide } from './types'

/** 存量方點的 id 是 pipe-from 或 pipe-to，代表這個存量會是流量的哪一端 */
export const pipeHandleSide = (handleId: string | null | undefined): FlowSide | undefined =>
  FLOW_SIDES.find((side) => handleId === `pipe-${side}`)

const HIT_MARGIN = 6

interface Options {
  setNodes: Dispatch<SetStateAction<DiagramNode[]>>
  onCreated: (flowId: string) => void
  onLink: (source: string, target: string) => void
  onMessage: (message: string | null) => void
}

/** 存量流量圖的拖曳操作：從存量拉出流量、改接流量的兩端。 */
export function useFlowEditing({ setNodes, onCreated, onLink, onMessage }: Options) {
  const flow = useReactFlow<DiagramNode>()
  const [dropTarget, setDropTarget] = useState<string | null>(null)

  const nodeAt = useCallback(
    (p: Point, only?: 'stock') =>
      flow.getNodes().findLast(({ type, position, measured }) => {
        const { width = 0, height = 0 } = measured ?? {}
        return (
          (!only || type === only) &&
          p.x >= position.x - HIT_MARGIN &&
          p.x <= position.x + width + HIT_MARGIN &&
          p.y >= position.y - HIT_MARGIN &&
          p.y <= position.y + height + HIT_MARGIN
        )
      }),
    [flow],
  )

  const pointOf = useCallback(
    (event: MouseEvent | TouchEvent): Point => {
      const at = 'changedTouches' in event ? event.changedTouches[0] : event
      return flow.screenToFlowPosition({ x: at.clientX, y: at.clientY })
    },
    [flow],
  )

  /** 從存量拉出流量。side 是這個存量擔任的那一端 */
  const createFlow = (stockId: string, side: FlowSide, other: FlowEnd) => {
    const centerOf = (end: FlowEnd): Point => {
      if (typeof end !== 'string') return end
      const { position, measured } = flow.getNode(end)!
      return {
        x: position.x + (measured?.width ?? 0) / 2,
        y: position.y + (measured?.height ?? 0) / 2,
      }
    }
    const a = centerOf(stockId)
    const b = centerOf(other)
    const id = crypto.randomUUID()
    const [from, to] = side === 'from' ? [stockId, other] : [other, stockId]
    const added = createFlowBetween(
      id,
      '新流量',
      { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      from,
      to,
    )
    setNodes((current) => [
      ...current.map((n) => (n.selected ? { ...n, selected: false } : n)),
      ...added.map((n) => (n.id === id ? { ...n, selected: true } : n)),
    ])
    onMessage(null)
    onCreated(id)
  }

  /** 放開連線時不在連接點上：放在元素本體也算，流量放在空白處則接雲朵 */
  const onConnectEnd: OnConnectEnd = (event, { isValid, fromNode, fromHandle }) => {
    if (isValid || !fromNode) return
    const p = pointOf(event)
    const side = pipeHandleSide(fromHandle?.id)
    if (side) {
      const stock = nodeAt(p, 'stock')
      // 放回自己身上視為取消
      if (stock?.id !== fromNode.id) createFlow(fromNode.id, side, stock?.id ?? p)
      return
    }
    const target = nodeAt(p)
    if (target && target.id !== fromNode.id) onLink(fromNode.id, target.id)
  }

  const attach = useCallback(
    (flowId: string, side: FlowSide, stockId: string) => {
      const node = flow.getNode(flowId)
      if (node?.type !== 'flow') return
      if (node.data[otherSide(side)] === stockId) {
        onMessage('流量的兩端不能是同一個存量。')
        return
      }
      onMessage(null)
      setNodes((current) => reconnectFlow(current, flowId, side, stockId))
    },
    [flow, setNodes, onMessage],
  )

  /** 拖曳中先改接到跟著指標的雲朵，放在存量上才接上 */
  const startReconnect = useCallback(
    (flowId: string, side: FlowSide) => {
      let moved = false
      const move = (e: PointerEvent) => {
        moved = true
        const p = pointOf(e)
        setDropTarget(nodeAt(p, 'stock')?.id ?? null)
        setNodes((current) => reconnectFlow(current, flowId, side, p))
      }
      const stop = (e: PointerEvent) => {
        window.removeEventListener('pointermove', move)
        window.removeEventListener('pointerup', stop)
        window.removeEventListener('pointercancel', stop)
        setDropTarget(null)
        const stock = moved && nodeAt(pointOf(e), 'stock')
        if (stock) attach(flowId, side, stock.id)
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', stop)
      window.addEventListener('pointercancel', stop)
    },
    [attach, nodeAt, pointOf, setNodes],
  )

  const onNodeDrag: OnNodeDrag<DiagramNode> = (event, node) => {
    if (node.type !== 'cloud') return
    setDropTarget(nodeAt(pointOf(event as unknown as MouseEvent | TouchEvent), 'stock')?.id ?? null)
  }

  const onNodeDragStop: OnNodeDrag<DiagramNode> = (event, cloud) => {
    setDropTarget(null)
    if (cloud.type !== 'cloud') return
    const stock = nodeAt(pointOf(event as unknown as MouseEvent | TouchEvent), 'stock')
    if (!stock) return
    for (const node of flow.getNodes()) {
      if (node.type !== 'flow') continue
      const side = FLOW_SIDES.find((s) => node.data[s] === cloud.id)
      if (side) attach(node.id, side, stock.id)
    }
  }

  return { dropTarget, startReconnect, createFlow, onConnectEnd, onNodeDrag, onNodeDragStop }
}
