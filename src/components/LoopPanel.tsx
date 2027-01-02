import { Fragment } from 'react'
import type { Loop, LoopResult } from '../lib/loops'

interface Props {
  result: LoopResult
  /** 沒有環路時的說明 */
  emptyNote: string
  labels: ReadonlyMap<string, string>
  delayedEdgeIds: ReadonlySet<string>
  selectedKey: string | null
  onSelect: (key: string | null) => void
}

export default function LoopPanel({
  result,
  emptyNote,
  labels,
  delayedEdgeIds,
  selectedKey,
  onSelect,
}: Props) {
  const { loops, truncated } = result
  return (
    <aside className="loops" aria-label="環路">
      <h2>{loops.length > 0 ? `${loops.length} 個環路` : '環路'}</h2>
      {truncated && (
        <p className="loops-note">環路太多，只列出找到的前 {loops.length} 個，清單不完整。</p>
      )}
      {loops.length === 0 && <p className="loops-note">{emptyNote}</p>}
      <ul>
        {loops.map((loop) => {
          const pressed = loop.key === selectedKey
          return (
            <li key={loop.key}>
              <button
                type="button"
                className="loop"
                aria-pressed={pressed}
                onClick={() => onSelect(pressed ? null : loop.key)}
              >
                <LoopBadge kind={loop.kind} />
                <span>
                  <strong>
                    {loop.name} {loop.kind === 'R' ? '增強環路' : '調節環路'}
                  </strong>
                  <span className="loop-path">
                    {loop.nodeIds.map((id, i) => (
                      <Fragment key={id}>
                        {labels.get(id)}{' '}
                        {delayedEdgeIds.has(loop.edgeIds[i]) ? (
                          <span className="loop-delay" role="img" aria-label="延遲" title="延遲">
                            ⇸
                          </span>
                        ) : (
                          '→'
                        )}{' '}
                      </Fragment>
                    ))}
                    {labels.get(loop.nodeIds[0])}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </aside>
  )
}

/** 系統思考圖慣用的環路記號：環形箭頭圍著 R 或 B */
function LoopBadge({ kind }: { kind: Loop['kind'] }) {
  return (
    <svg className={`badge badge-${kind}`} viewBox="0 0 40 40" aria-hidden="true">
      <path d="M31.5 11.5A15 15 0 1 0 35 20" />
      <polygon points="35,5 35,15 25.5,13" />
      <text x="20" y="25.5">
        {kind}
      </text>
    </svg>
  )
}
