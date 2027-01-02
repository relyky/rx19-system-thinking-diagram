import { BaseEdge, EdgeLabelRenderer, type Edge, type EdgeProps } from '@xyflow/react'
import { useEditor } from '../lib/editorContext'
import type { Pipe } from '../lib/pipeGeometry'

/** active：所屬的流量已選取；detachable：端點是存量，可以拔起改接 */
export type PipeEdgeType = Edge<{ pipe: Pipe; active: boolean; detachable: boolean }, 'pipe'>

export default function PipeEdge({ id, data }: EdgeProps<PipeEdgeType>) {
  const { highlighted, startReconnect } = useEditor()
  if (!data) return null
  const { pipe, active, detachable } = data
  const lit = highlighted?.edgeIds.includes(id)
  const className = ['pipe', active && 'is-active', highlighted && !lit && 'is-dimmed']
    .filter(Boolean)
    .join(' ')
  return (
    <>
      <g className={className}>
        {lit && <path className="causal-marker" d={pipe.path} />}
        <BaseEdge id={id} path={pipe.path} className="pipe-wall" interactionWidth={22} />
        <path className="pipe-core" d={pipe.path} />
        {pipe.arrow && <polygon points={pipe.arrow} />}
      </g>
      {active && detachable && (
        <EdgeLabelRenderer>
          <button
            type="button"
            tabIndex={-1}
            className="pipe-grip nodrag nopan"
            title="拖到別的存量改接，或放在空白處改成雲朵"
            aria-label={pipe.side === 'from' ? '改接流量的來源' : '改接流量的去處'}
            style={{
              transform: `translate(-50%, -50%) translate(${pipe.grip.x}px, ${pipe.grip.y}px)`,
            }}
            onPointerDown={(e) => {
              if (e.isPrimary && e.button === 0) startReconnect(pipe.flowId, pipe.side)
            }}
          />
        </EdgeLabelRenderer>
      )}
    </>
  )
}
