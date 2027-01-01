import { useEffect, useRef } from 'react'
import { getEdgeArc, needsDeepBend, unionRects, type Rect } from '../lib/edgeGeometry'
import { estimateSize, TEMPLATES, type Template } from '../lib/templates'
import type { Diagram } from '../lib/types'

interface Props {
  onPick: (template: Template) => void
  onClose: () => void
}

export default function TemplatePicker({ onPick, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
  }, [])

  return (
    <dialog ref={ref} className="templates" aria-labelledby="templates-title" onClose={onClose}>
      <form method="dialog" className="templates-head">
        <h2 id="templates-title">選擇範本</h2>
        <div className="actions">
          <button>關閉</button>
        </div>
      </form>
      <ul>
        {TEMPLATES.map((template) => (
          <li key={template.name}>
            <button
              type="button"
              className="template"
              onClick={() => {
                ref.current?.close()
                onPick(template)
              }}
            >
              <Thumbnail diagram={template.diagram} />
              <span className="template-number">基模 {template.number}</span>
              <strong>{template.name}</strong>
              <span className="template-english" lang="en">
                {template.englishName}
              </span>
              <span className="template-definition">{template.definition}</span>
            </button>
          </li>
        ))}
      </ul>
    </dialog>
  )
}

const PADDING = 8

/** 縮圖太小看不清文字，變數以色塊表示 */
function Thumbnail({ diagram: { nodes, edges } }: { diagram: Diagram }) {
  const rects = new Map<string, Rect>(
    nodes.map(({ id, position, data }) => [id, { ...position, ...estimateSize(data.label) }]),
  )
  const arcs = edges.flatMap((edge) => {
    const arc = getEdgeArc(
      rects.get(edge.source)!,
      rects.get(edge.target)!,
      edge.data?.bend,
      needsDeepBend(edge, edges),
    )
    return arc ? [{ id: edge.id, polarity: edge.data?.polarity, arc }] : []
  })
  const box = unionRects([...rects.values(), ...arcs.map(({ arc }) => arc.bounds)])
  return (
    <svg
      viewBox={`${box.x - PADDING} ${box.y - PADDING} ${box.width + PADDING * 2} ${box.height + PADDING * 2}`}
      aria-hidden="true"
    >
      {[...rects].map(([id, rect]) => (
        <rect key={id} {...rect} rx="6" />
      ))}
      {arcs.map(({ id, polarity, arc }) => (
        <g key={id} className={polarity === '-' ? 'is-negative' : 'is-positive'}>
          <path d={arc.path} />
          <polygon points={arc.arrow} />
        </g>
      ))}
    </svg>
  )
}
