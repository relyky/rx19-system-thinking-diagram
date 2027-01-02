import { Handle, Position } from '@xyflow/react'
import { useEditor } from '../lib/editorContext'
import { CLOUD_PATH } from './symbols'

export default function CloudNode() {
  const { highlighted } = useEditor()
  return (
    <div
      className={`cloud ${highlighted ? 'is-dimmed' : ''}`}
      title="系統邊界外；拖到存量上可接上"
    >
      <svg viewBox="0 0 52 34" aria-hidden="true">
        <path d={CLOUD_PATH} />
      </svg>
      {/* React Flow 需要連接點才會畫出管線，但不開放使用者拖曳 */}
      <Handle type="source" position={Position.Top} isConnectable={false} />
    </div>
  )
}
