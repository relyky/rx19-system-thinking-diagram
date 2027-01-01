import { Handle, Position, useInternalNode, useReactFlow, type NodeProps } from '@xyflow/react'
import { useEffect, useRef, type PointerEvent } from 'react'
import { useEditor } from '../lib/editorContext'
import type { VariableNode as VariableNodeType } from '../lib/types'

const SIDES = [Position.Top, Position.Right, Position.Bottom, Position.Left]
const MIN_WIDTH = 64

export default function VariableNode({ id, data }: NodeProps<VariableNodeType>) {
  const { highlighted, editingId, setEditingId } = useEditor()
  const editing = editingId === id
  const state = !highlighted ? '' : highlighted.nodeIds.includes(id) ? 'is-lit' : 'is-dimmed'

  // 改名時輸入框只有一行，暫時展開才看得到完整名稱
  const width = editing ? undefined : data.width

  return (
    <div
      className={`variable ${width === undefined ? '' : 'is-narrowed'} ${state}`}
      style={{ width }}
      onDoubleClick={() => setEditingId(id)}
    >
      {editing ? <NameInput id={id} label={data.label} /> : data.label}
      {SIDES.map((side) => (
        <Handle key={side} id={side} type="source" position={side} />
      ))}
      {!editing && <WidthGrip id={id} />}
    </div>
  )
}

/** 拖曳調整寬度；拉到名稱的完整寬度時恢復自動展開 */
function WidthGrip({ id }: { id: string }) {
  const { getZoom, updateNodeData } = useReactFlow()
  const drag = useRef<{ pointerId: number; x: number; width: number; full: number }>(null)

  const startDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.isPrimary || e.button !== 0) return
    const variable = e.currentTarget.parentElement!
    const width = variable.offsetWidth
    const { style } = variable
    const current = style.width
    style.width = 'max-content'
    const full = variable.offsetWidth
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

function NameInput({ id, label }: { id: string; label: string }) {
  const { updateNodeData } = useReactFlow()
  const { setEditingId } = useEditor()
  const cancelled = useRef(false)
  const input = useRef<HTMLInputElement>(null)

  // React Flow 在量測完成前會隱藏新節點，那時無法取得焦點，autoFocus 不會生效
  const measured = useInternalNode(id)?.measured.width !== undefined
  useEffect(() => {
    if (measured) input.current?.select()
  }, [measured])

  return (
    <input
      ref={input}
      className="variable-input nodrag nopan"
      aria-label="變數名稱"
      defaultValue={label}
      size={Math.max(8, label.length * 2)}
      onBlur={(e) => {
        const next = e.currentTarget.value.trim()
        if (!cancelled.current && next) updateNodeData(id, { label: next })
        setEditingId(null)
      }}
      onKeyDown={(e) => {
        // 注音等輸入法選字時的 Enter／Esc 不算完成（Safari 需看 keyCode 229）
        if (e.nativeEvent.isComposing || e.keyCode === 229) return
        if (e.key === 'Escape') cancelled.current = true
        if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur()
      }}
    />
  )
}
