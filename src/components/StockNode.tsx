import { Handle, Position, type NodeProps } from '@xyflow/react'
import { highlightClass, useEditor } from '../lib/editorContext'
import type { StockNode as StockNodeType } from '../lib/types'
import NodeLabel from './NodeLabel'
import WidthGrip from './WidthGrip'

export default function StockNode({ id, data }: NodeProps<StockNodeType>) {
  const { highlighted, editingId, setEditingId, dropTarget } = useEditor()
  const editing = editingId === id
  const width = editing ? undefined : data.width
  return (
    <div
      className={[
        'stock',
        width !== undefined && 'is-narrowed',
        dropTarget === id && 'is-drop',
        highlightClass(highlighted, id),
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ width }}
      onDoubleClick={() => setEditingId(id)}
    >
      <NodeLabel id={id} label={data.label} />
      <Handle id="top" type="source" position={Position.Top} title="拖曳建立資訊連結" />
      <Handle id="bottom" type="source" position={Position.Bottom} title="拖曳建立資訊連結" />
      <Handle
        id="pipe-to"
        className="pipe-handle"
        type="source"
        position={Position.Left}
        title="拖曳建立流入"
      />
      <Handle
        id="pipe-from"
        className="pipe-handle"
        type="source"
        position={Position.Right}
        title="拖曳建立流出"
      />
      {!editing && <WidthGrip id={id} />}
    </div>
  )
}
