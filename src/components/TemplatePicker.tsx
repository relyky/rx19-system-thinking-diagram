import { useEffect, useRef } from 'react'
import { getEdgeArc, needsDeepBend, unionRects, type Rect } from '../lib/edgeGeometry'
import { layoutPipes } from '../lib/pipeGeometry'
import { estimateNodeSize, SFD_TEMPLATES, TEMPLATES, type Template } from '../lib/templates'
import type { Diagram } from '../lib/types'
import { CLOUD_PATH, VALVE_PATH } from './symbols'

const GROUPS = [
  { id: 'cld', title: '因果環路圖：系統基模', tag: '基模', templates: TEMPLATES },
  { id: 'sfd', title: '存量流量圖：入門', tag: '入門', templates: SFD_TEMPLATES },
]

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
      {GROUPS.map(({ id, title, tag, templates }) => (
        <section key={id} aria-labelledby={`templates-${id}`}>
          <h3 id={`templates-${id}`}>{title}</h3>
          <ul>
            {templates.map((template) => (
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
                  <span className="template-number">
                    {tag} {template.number}
                  </span>
                  <strong>{template.name}</strong>
                  <span className="template-english" lang="en">
                    {template.englishName}
                  </span>
                  <span className="template-definition">{template.definition}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </dialog>
  )
}

const PADDING = 8

/** 縮圖太小看不清文字，變數以色塊表示 */
function Thumbnail({ diagram: { nodes, edges } }: { diagram: Diagram }) {
  const rects = new Map<string, Rect>(
    nodes.map((node) => [node.id, { ...node.position, ...estimateNodeSize(node) }]),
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
  const pipes = layoutPipes(nodes, rects)
  const box = unionRects([
    ...rects.values(),
    ...arcs.map(({ arc }) => arc.bounds),
    ...pipes.map((pipe) => pipe.bounds),
  ])
  return (
    <svg
      viewBox={`${box.x - PADDING} ${box.y - PADDING} ${box.width + PADDING * 2} ${box.height + PADDING * 2}`}
      aria-hidden="true"
    >
      {pipes.map((pipe) => (
        <g key={pipe.id} className="template-pipe">
          <path d={pipe.path} />
          {pipe.arrow && <polygon points={pipe.arrow} />}
        </g>
      ))}
      {nodes.map(({ id, type, position: { x, y } }) =>
        type === 'flow' || type === 'cloud' ? (
          <path
            key={id}
            className="template-symbol"
            transform={`translate(${x} ${y})`}
            d={type === 'flow' ? VALVE_PATH : CLOUD_PATH}
          />
        ) : (
          <rect key={id} className={type} {...rects.get(id)!} rx={type === 'stock' ? 0 : 6} />
        ),
      )}
      {arcs.map(({ id, polarity, arc }) => (
        <g key={id} className={polarity === '-' ? 'is-negative' : 'is-positive'}>
          <path d={arc.path} />
          <polygon points={arc.arrow} />
        </g>
      ))}
    </svg>
  )
}
