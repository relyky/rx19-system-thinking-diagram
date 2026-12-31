import { Handle, Position, useInternalNode, useReactFlow, type NodeProps } from '@xyflow/react'
import { useEffect, useRef } from 'react'
import { useEditor } from '../lib/editorContext'
import type { VariableNode as VariableNodeType } from '../lib/types'

const SIDES = [Position.Top, Position.Right, Position.Bottom, Position.Left]

export default function VariableNode({ id, data }: NodeProps<VariableNodeType>) {
  const { highlighted, editingId, setEditingId } = useEditor()
  const editing = editingId === id
  const state = !highlighted ? '' : highlighted.nodeIds.includes(id) ? 'is-lit' : 'is-dimmed'

  return (
    <div className={`variable ${state}`} onDoubleClick={() => setEditingId(id)}>
      {editing ? <NameInput id={id} label={data.label} /> : data.label}
      {SIDES.map((side) => (
        <Handle key={side} id={side} type="source" position={side} />
      ))}
    </div>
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
