import { useEffect, useRef } from 'react'
import type { DiagramKind } from '../lib/types'

const KINDS: { kind: DiagramKind; name: string; description: string }[] = [
  { kind: 'cld', name: '因果環路圖', description: '找出變數之間的增強與調節環路。' },
  { kind: 'sfd', name: '存量流量圖', description: '描述什麼在累積，以及由哪些流量改變。' },
]

interface Props {
  /** 目前的圖有內容，會被取代 */
  replacing: boolean
  onCreate: (kind: DiagramKind) => void
  onClose: () => void
}

export default function NewDiagramDialog({ replacing, onCreate, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby="new-title"
      onClose={(e) => {
        const { returnValue } = e.currentTarget
        const chosen = KINDS.find(({ kind }) => kind === returnValue)
        if (chosen) onCreate(chosen.kind)
        onClose()
      }}
    >
      <form method="dialog">
        <h2 id="new-title">要畫哪一種圖？</h2>
        {replacing && (
          <p>目前的圖會被取代，無法復原。需要保留的話，請先匯出 JSON。</p>
        )}
        <div className="kinds">
          {KINDS.map(({ kind, name, description }) => (
            <button key={kind} value={kind}>
              <strong>{name}</strong>
              <span>{description}</span>
            </button>
          ))}
        </div>
        <div className="actions">
          <button value="cancel" autoFocus>
            取消
          </button>
        </div>
      </form>
    </dialog>
  )
}
