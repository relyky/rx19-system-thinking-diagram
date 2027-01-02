import { useInternalNode, useReactFlow } from '@xyflow/react'
import { useEffect, useRef } from 'react'
import { useEditor } from '../lib/editorContext'

/** 節點的名稱，改名時換成輸入框 */
export default function NodeLabel({ id, label }: { id: string; label: string }) {
  const { editingId } = useEditor()
  return editingId === id ? <NameInput id={id} label={label} /> : label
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
      className="name-input nodrag nopan"
      aria-label="名稱"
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
