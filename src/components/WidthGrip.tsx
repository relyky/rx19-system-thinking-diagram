import { useReactFlow } from '@xyflow/react'
import { useRef, type PointerEvent } from 'react'

const MIN_WIDTH = 64

/** 拖曳調整寬度；拉到名稱的完整寬度時恢復自動展開 */
export default function WidthGrip({ id }: { id: string }) {
  const { getZoom, updateNodeData } = useReactFlow()
  const drag = useRef<{ pointerId: number; x: number; width: number; full: number }>(null)

  const startDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || e.button !== 0) return
    const box = e.currentTarget.parentElement!
    const width = box.offsetWidth
    const { style } = box
    const current = style.width
    style.width = 'max-content'
    const full = box.offsetWidth
    style.width = current
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { pointerId: e.pointerId, x: e.clientX, width, full }
  }

  const moveDrag = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (d?.pointerId !== e.pointerId) return
    const next = Math.max(MIN_WIDTH, Math.round(d.width + (e.clientX - d.x) / getZoom()))
    updateNodeData(id, { width: next < d.full ? next : undefined })
  }

  const endDrag = () => {
    drag.current = null
  }

  return (
    <div
      className="width-grip nodrag nopan"
      title="拖曳調整寬度，按兩下恢復自動寬度"
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={(e) => {
        e.stopPropagation()
        updateNodeData(id, { width: undefined })
      }}
    />
  )
}
