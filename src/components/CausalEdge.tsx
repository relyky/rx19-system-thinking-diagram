import {
  BaseEdge,
  EdgeLabelRenderer,
  useEdgesStore,
  useInternalNode,
  useReactFlow,
  type EdgeProps,
  type InternalNode,
} from '@xyflow/react'
import { useRef, type PointerEvent } from 'react'
import {
  bendWhileDragging,
  clockwiseOffset,
  getEdgeArc,
  needsDeepBend,
  type Rect,
} from '../lib/edgeGeometry'
import { useEditor } from '../lib/editorContext'
import { labelOf } from '../lib/sfd'
import type { Bend, CausalEdge as CausalEdgeType, DiagramNode } from '../lib/types'

const rectOf = (node: InternalNode<DiagramNode>): Rect => ({
  ...node.internals.positionAbsolute,
  width: node.measured.width ?? 0,
  height: node.measured.height ?? 0,
})

export default function CausalEdge({ id, source, target, data, selected }: EdgeProps<CausalEdgeType>) {
  const { highlighted } = useEditor()
  const { updateEdgeData } = useReactFlow()
  // 管線也在 edges 裡，不參與弧線的避讓
  const deep = useEdgesStore((s) =>
    needsDeepBend(
      { source, target, data },
      s.edges.filter((e): e is CausalEdgeType => e.type === 'causal'),
    ),
  )
  const drag = useRef<{ pointerId: number; x: number; y: number; initial: Bend; current: Bend }>(null)
  const from = useInternalNode<DiagramNode>(source)
  const to = useInternalNode<DiagramNode>(target)
  if (!from || !to) return null

  const bend = data?.bend ?? 'cw'
  const arc = getEdgeArc(rectOf(from), rectOf(to), bend, deep)
  if (!arc) return null

  const negative = data?.polarity === '-'
  const delay = data?.delay ?? false
  const lit = highlighted?.edgeIds.includes(id)
  const className = [
    'causal',
    negative ? 'is-negative' : 'is-positive',
    highlighted && !lit && 'is-dimmed',
    selected && 'is-selected',
  ]
    .filter(Boolean)
    .join(' ')

  const startDrag = (e: PointerEvent<SVGGElement>) => {
    if (!e.isPrimary || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, initial: bend, current: bend }
  }

  const moveDrag = (e: PointerEvent<SVGGElement>) => {
    const d = drag.current
    if (d?.pointerId !== e.pointerId) return
    const move = { x: e.clientX - d.x, y: e.clientY - d.y }
    const next = bendWhileDragging(
      d.initial,
      d.current,
      clockwiseOffset(rectOf(from), rectOf(to), move),
    )
    if (next === d.current) return
    d.current = next
    updateEdgeData(id, { bend: next })
  }

  const endDrag = () => {
    drag.current = null
  }

  return (
    <>
      <g
        className={`${className} nopan`}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        {lit && <path className="causal-marker" d={arc.path} />}
        <BaseEdge id={id} path={arc.path} className="causal-line" interactionWidth={18} />
        <polygon className="causal-arrow" points={arc.arrow} />
      </g>
      <EdgeLabelRenderer>
        <button
          type="button"
          className={`polarity nodrag nopan ${className}`}
          style={{
            transform: `translate(-50%, -50%) translate(${arc.label.x}px, ${arc.label.y}px)`,
          }}
          title={negative ? '反向影響，點擊改為同向（+）' : '同向影響，點擊改為反向（−）'}
          aria-label={`${labelOf(from)}對${labelOf(to)}：${negative ? '反向影響' : '同向影響'}，點擊切換`}
          onClick={() => updateEdgeData(id, { polarity: negative ? '+' : '-' })}
        >
          {negative ? '−' : '+'}
        </button>
        {(delay || selected) && (
          <button
            type="button"
            className={`delay nodrag nopan ${className} ${delay ? '' : 'is-absent'}`}
            style={{
              transform: `translate(-50%, -50%) translate(${arc.delay.x}px, ${arc.delay.y}px) rotate(${arc.delay.angle}deg)`,
            }}
            title={delay ? '有延遲，點擊取消' : '點擊加上延遲'}
            aria-label={`${labelOf(from)}對${labelOf(to)}：延遲`}
            aria-pressed={delay}
            onClick={() => updateEdgeData(id, { delay: !delay })}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {delay && <rect x="9.5" y="4" width="5" height="16" />}
              <path d="M9.5 4V20M14.5 4V20" />
            </svg>
          </button>
        )}
      </EdgeLabelRenderer>
    </>
  )
}
