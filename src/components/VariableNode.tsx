import { Handle, Position, type NodeProps } from '@xyflow/react'
import { highlightClass, useEditor } from '../lib/editorContext'
import type { VariableNode as VariableNodeType } from '../lib/types'
import NodeLabel from './NodeLabel'
import WidthGrip from './WidthGrip'

const SIDES = [Position.Top, Position.Right, Position.Bottom, Position.Left]

export default function VariableNode({ id, data }: NodeProps<VariableNodeType>) {
  const { highlighted, editingId, setEditingId } = useEditor()
  const editing = editingId === id

  // 改名時輸入框只有一行，暫時展開才看得到完整名稱
  const width = editing ? undefined : data.width

  return (
    <div
      className={`variable ${width === undefined ? '' : 'is-narrowed'} ${highlightClass(highlighted, id)}`}
      style={{ width }}
      onDoubleClick={() => setEditingId(id)}
    >
      <NodeLabel id={id} label={data.label} />
      {SIDES.map((side) => (
        <Handle key={side} id={side} type="source" position={side} />
      ))}
      {!editing && <WidthGrip id={id} />}
    </div>
  )
}
