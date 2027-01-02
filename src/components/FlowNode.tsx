import { Handle, Position, type NodeProps } from '@xyflow/react'
import { highlightClass, useEditor } from '../lib/editorContext'
import type { FlowNode as FlowNodeType } from '../lib/types'
import NodeLabel from './NodeLabel'
import { VALVE_PATH } from './symbols'

const SIDES = [Position.Top, Position.Right, Position.Bottom, Position.Left]

/** 流量的閥門。名稱不計入節點尺寸，資訊連結才會指向閥門本身 */
export default function FlowNode({ id, data }: NodeProps<FlowNodeType>) {
  const { highlighted, setEditingId } = useEditor()
  return (
    <div
      className={`flow ${highlightClass(highlighted, id)}`}
      onDoubleClick={() => setEditingId(id)}
    >
      <svg viewBox="0 0 44 32" aria-hidden="true">
        <path d={VALVE_PATH} />
      </svg>
      <div className="flow-label">
        <NodeLabel id={id} label={data.label} />
      </div>
      {SIDES.map((side) => (
        <Handle key={side} id={side} type="source" position={side} title="拖曳建立資訊連結" />
      ))}
    </div>
  )
}
