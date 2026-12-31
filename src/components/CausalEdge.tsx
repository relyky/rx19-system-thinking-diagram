import {
  BaseEdge,
  EdgeLabelRenderer,
  useInternalNode,
  useReactFlow,
  type EdgeProps,
  type InternalNode,
} from '@xyflow/react'
import { getEdgeArc, type Rect } from '../lib/edgeGeometry'
import { useEditor } from '../lib/editorContext'
import type { CausalEdge as CausalEdgeType, VariableNode } from '../lib/types'

const rectOf = (node: InternalNode<VariableNode>): Rect => ({
  ...node.internals.positionAbsolute,
  width: node.measured.width ?? 0,
  height: node.measured.height ?? 0,
})

export default function CausalEdge({ id, source, target, data, selected }: EdgeProps<CausalEdgeType>) {
  const { highlighted } = useEditor()
  const { updateEdgeData } = useReactFlow()
  const from = useInternalNode<VariableNode>(source)
  const to = useInternalNode<VariableNode>(target)
  if (!from || !to) return null

  const arc = getEdgeArc(rectOf(from), rectOf(to))
  if (!arc) return null

  const negative = data?.polarity === '-'
  const lit = highlighted?.edgeIds.includes(id)
  const className = [
    'causal',
    negative ? 'is-negative' : 'is-positive',
    highlighted && !lit && 'is-dimmed',
    selected && 'is-selected',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <>
      <g className={className}>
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
          aria-label={`${from.data.label}對${to.data.label}：${negative ? '反向影響' : '同向影響'}，點擊切換`}
          onClick={() => updateEdgeData(id, { polarity: negative ? '+' : '-' })}
        >
          {negative ? '−' : '+'}
        </button>
      </EdgeLabelRenderer>
    </>
  )
}
