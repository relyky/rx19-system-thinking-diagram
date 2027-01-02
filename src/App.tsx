import {
  Background,
  ConnectionMode,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import CausalEdge from './components/CausalEdge'
import ConfirmDialog, { type Confirmation } from './components/ConfirmDialog'
import LoopPanel from './components/LoopPanel'
import TemplatePicker from './components/TemplatePicker'
import Toolbar from './components/Toolbar'
import VariableNode from './components/VariableNode'
import { createEdge, createNode, DEFAULT_TITLE, normalizeTitle, parseDiagram, serializeDiagram } from './lib/diagramFile'
import { datedFilename, downloadText, downloadUrl } from './lib/download'
import { EditorContext } from './lib/editorContext'
import { renderPng } from './lib/exportImage'
import { findLoops } from './lib/loops'
import { loadDiagram, saveDiagram } from './lib/storage'
import type { Template } from './lib/templates'
import type { CausalEdge as CausalEdgeType, Diagram, VariableNode as VariableNodeType } from './lib/types'

const nodeTypes = { variable: VariableNode }
const edgeTypes = { causal: CausalEdge }
const fitViewOptions = { padding: 0.3, maxZoom: 1.25 }
const deleteKeys = ['Delete', 'Backspace']
const SAVE_DELAY = 300

const nextPaint = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))

export default function App() {
  return (
    <ReactFlowProvider>
      <Editor />
    </ReactFlowProvider>
  )
}

function Editor() {
  const [initial] = useState(loadDiagram)
  const [nodes, setNodes, onNodesChange] = useNodesState<VariableNodeType>(initial.diagram.nodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState<CausalEdgeType>(initial.diagram.edges)
  const [title, setTitle] = useState(initial.diagram.title)
  const [message, setMessage] = useState(initial.warning ?? null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [selectedLoop, setSelectedLoop] = useState<string | null>(null)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [pickingTemplate, setPickingTemplate] = useState(false)
  const [exporting, setExporting] = useState(false)
  const canvas = useRef<HTMLDivElement>(null)
  const flow = useReactFlow<VariableNodeType, CausalEdgeType>()

  useAutosave(title, nodes, edges, setMessage)

  const loopResult = useMemo(
    () =>
      findLoops(
        edges.map(({ id, source, target, data }) => ({
          id,
          source,
          target,
          polarity: data?.polarity ?? '+',
        })),
      ),
    [edges],
  )
  const highlighted = loopResult.loops.find((l) => l.key === selectedLoop) ?? null
  const editor = useMemo(() => ({ highlighted, editingId, setEditingId }), [highlighted, editingId])
  const delayedEdgeIds = useMemo(
    () => new Set(edges.filter((e) => e.data?.delay).map((e) => e.id)),
    [edges],
  )
  const labels = useMemo(() => new Map(nodes.map((n) => [n.id, n.data.label])), [nodes])

  const addVariable = (clientX: number, clientY: number) => {
    const { x, y } = flow.screenToFlowPosition({ x: clientX, y: clientY })
    const node = createNode(crypto.randomUUID(), '新變數', x - 36, y - 18)
    setNodes((current) => [
      ...current.map((n) => (n.selected ? { ...n, selected: false } : n)),
      { ...node, selected: true },
    ])
    setSelectedLoop(null)
    setEditingId(node.id)
  }

  const addVariableAtCenter = () => {
    const box = canvas.current!.getBoundingClientRect()
    // 稍微錯開，連續新增時才不會完全疊在一起
    const shift = (nodes.length % 6) * 28
    addVariable(box.x + box.width / 2 + shift, box.y + box.height / 3 + shift)
  }

  const isValidConnection = useCallback(
    ({ source, target }: Connection | CausalEdgeType) =>
      source !== target && !flow.getEdges().some((e) => e.source === source && e.target === target),
    [flow],
  )

  const replaceDiagram = (diagram: Diagram) => {
    setTitle(diagram.title)
    setNodes(diagram.nodes)
    setEdges(diagram.edges)
    setSelectedLoop(null)
    setEditingId(null)
    setMessage(null)
    // 空白圖上的 fitView 會延到新增第一個節點時才執行，使節點離開按下的位置
    if (diagram.nodes.length > 0) void nextPaint().then(() => flow.fitView(fitViewOptions))
  }

  /** 畫布空白時直接取代，否則先確認。 */
  const confirmReplace = (diagram: Diagram, title: string, body: string) => {
    if (nodes.length === 0) {
      replaceDiagram(diagram)
      return
    }
    setConfirmation({
      title,
      body: `${body}目前的圖會被取代，無法復原。`,
      confirmLabel: '取代',
      onConfirm: () => replaceDiagram(diagram),
    })
  }

  const applyTemplate = ({ name, diagram }: Template) =>
    confirmReplace(diagram, `套用範本「${name}」？`, '需要保留的話，請先匯出 JSON。')

  const importFile = async (file: File) => {
    let text: string
    try {
      text = await file.text()
    } catch {
      setMessage(`無法讀取「${file.name}」，請確認檔案仍存在後再試一次。`)
      return
    }
    const result = parseDiagram(text)
    if (!result.ok) {
      setMessage(`無法匯入「${file.name}」，目前的圖沒有變動。${result.error}`)
      return
    }
    confirmReplace(
      result.diagram,
      '以匯入的圖取代目前的圖？',
      `「${file.name}」有 ${result.diagram.nodes.length} 個變數。`,
    )
  }

  const exportPng = async () => {
    setExporting(true)
    try {
      // 選取外框不應出現在圖片裡
      setNodes((current) => current.map((n) => ({ ...n, selected: false })))
      setEdges((current) => current.map((e) => ({ ...e, selected: false })))
      await nextPaint()
      const rects = new Map(flow.getNodes().map((n) => [n.id, flow.getNodesBounds([n.id])]))
      const name = normalizeTitle(title)
      downloadUrl(
        await renderPng(canvas.current!, name, rects, flow.getEdges()),
        datedFilename(name, 'png'),
      )
    } catch (error) {
      console.error(error)
      setMessage('無法產生 PNG。圖若很大，請先拉近變數的距離再試一次。')
    } finally {
      setExporting(false)
    }
  }

  return (
    <EditorContext value={editor}>
      <div className="app">
        <Toolbar
          title={title}
          onTitleChange={setTitle}
          empty={nodes.length === 0}
          exporting={exporting}
          onAdd={addVariableAtCenter}
          onPickTemplate={() => setPickingTemplate(true)}
          onImport={importFile}
          onExportJson={() =>
            downloadText(
              serializeDiagram({ title, nodes, edges }),
              datedFilename(normalizeTitle(title), 'json'),
            )
          }
          onExportPng={exportPng}
          onClear={() =>
            setConfirmation({
              title: '清空整張圖？',
              body: '所有變數與連線都會刪除，無法復原。需要保留的話，請先匯出 JSON。',
              confirmLabel: '清空',
              onConfirm: () => replaceDiagram({ title: DEFAULT_TITLE, nodes: [], edges: [] }),
            })
          }
        />
        <main
          className="canvas"
          ref={canvas}
          onDoubleClick={(e) => {
            if ((e.target as Element).classList.contains('react-flow__pane')) {
              addVariable(e.clientX, e.clientY)
            }
          }}
          onKeyDown={(e) => {
            const selected = nodes.filter((n) => n.selected)
            if (e.key === 'F2' && selected.length === 1) setEditingId(selected[0].id)
          }}
        >
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={({ source, target }) =>
              setEdges((current) => [...current, createEdge(crypto.randomUUID(), source, target, '+')])
            }
            isValidConnection={isValidConnection}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            connectionMode={ConnectionMode.Loose}
            connectionRadius={36}
            deleteKeyCode={deleteKeys}
            zoomOnDoubleClick={false}
            minZoom={0.2}
            fitView
            fitViewOptions={fitViewOptions}
          >
            <Background gap={24} size={1.5} color="var(--grid)" />
            <Controls showInteractive={false} fitViewOptions={fitViewOptions} />
          </ReactFlow>
          {nodes.length === 0 && (
            <div className="canvas-empty">
              <p>在空白處按兩下，新增第一個變數</p>
              <button type="button" onClick={() => setPickingTemplate(true)}>
                從範本開始
              </button>
            </div>
          )}
          <div className="message-area" role="alert">
            {message && (
              <div className="message">
                <span>{message}</span>
                <button type="button" onClick={() => setMessage(null)}>
                  關閉
                </button>
              </div>
            )}
          </div>
        </main>
        <LoopPanel
          result={loopResult}
          labels={labels}
          delayedEdgeIds={delayedEdgeIds}
          selectedKey={highlighted?.key ?? null}
          onSelect={setSelectedLoop}
        />
      </div>
      {pickingTemplate && (
        <TemplatePicker onPick={applyTemplate} onClose={() => setPickingTemplate(false)} />
      )}
      {confirmation && (
        <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
      )}
    </EditorContext>
  )
}

function useAutosave(
  title: string,
  nodes: VariableNodeType[],
  edges: CausalEdgeType[],
  onError: (message: string) => void,
) {
  const lastSaved = useRef<string | null>(null)

  useEffect(() => {
    const save = () => {
      const text = serializeDiagram({ title, nodes, edges })
      if (text === lastSaved.current) return
      lastSaved.current = text
      if (!saveDiagram(text)) onError('無法自動儲存，請用「匯出 JSON」保留你的圖。')
    }
    const timer = setTimeout(save, SAVE_DELAY)
    // 延遲期間關閉或重新整理頁面時，立即寫入
    window.addEventListener('pagehide', save)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pagehide', save)
    }
  }, [title, nodes, edges, onError])
}
