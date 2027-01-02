import {
  Background,
  ConnectionMode,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Connection,
  type EdgeChangeset,
  type NodeChangeset,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'
import CausalEdge from './components/CausalEdge'
import CloudNode from './components/CloudNode'
import ConfirmDialog, { type Confirmation } from './components/ConfirmDialog'
import FlowNode from './components/FlowNode'
import LoopPanel from './components/LoopPanel'
import NewDiagramDialog from './components/NewDiagramDialog'
import PipeEdge, { type PipeEdgeType } from './components/PipeEdge'
import StockNode from './components/StockNode'
import TemplatePicker from './components/TemplatePicker'
import Toolbar from './components/Toolbar'
import VariableNode from './components/VariableNode'
import {
  createEdge,
  createNode,
  emptyDiagram,
  normalizeTitle,
  parseDiagram,
  serializeDiagram,
} from './lib/diagramFile'
import { datedFilename, downloadText, downloadUrl } from './lib/download'
import { EditorContext } from './lib/editorContext'
import { renderPng } from './lib/exportImage'
import { findLoops } from './lib/loops'
import { layoutPipes, rectsOf } from './lib/pipeGeometry'
import {
  createStock,
  followStocks,
  influences,
  labelOf,
  linkProblem,
  repairFlows,
  VALVE_SIZE,
} from './lib/sfd'
import { loadDiagram, saveDiagram } from './lib/storage'
import type { Template } from './lib/templates'
import type {
  CausalEdge as CausalEdgeType,
  Diagram,
  DiagramKind,
  DiagramNode,
  FlowSide,
} from './lib/types'
import { pipeHandleSide, useFlowEditing } from './lib/useFlowEditing'

type CanvasEdge = CausalEdgeType | PipeEdgeType

const nodeTypes = { variable: VariableNode, stock: StockNode, flow: FlowNode, cloud: CloudNode }
const edgeTypes = { causal: CausalEdge, pipe: PipeEdge }
const fitViewOptions = { padding: 0.3, maxZoom: 1.25 }
const deleteKeys = ['Delete', 'Backspace']
const SAVE_DELAY = 300

const TEXT: Record<DiagramKind, { empty: string; noLoops: string }> = {
  cld: {
    empty: '在空白處按兩下，新增第一個變數',
    noLoops: '把變數連成一圈，環路就會自動列在這裡。',
  },
  sfd: {
    empty: '在空白處按兩下，新增第一個存量',
    noLoops: '從存量拉出資訊連結，直接或經由輔助變數連回影響它的流量，環路就會自動列在這裡。',
  },
}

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
  const [kind, setKind] = useState(initial.diagram.kind)
  const [nodes, setNodes] = useState(initial.diagram.nodes)
  const [edges, setEdges] = useState(initial.diagram.edges)
  const [title, setTitle] = useState(initial.diagram.title)
  const [message, setMessage] = useState(initial.warning ?? null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [selectedLoop, setSelectedLoop] = useState<string | null>(null)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [pickingTemplate, setPickingTemplate] = useState(false)
  const [choosingKind, setChoosingKind] = useState(false)
  const [exporting, setExporting] = useState(false)
  const canvas = useRef<HTMLDivElement>(null)
  const flow = useReactFlow<DiagramNode, CanvasEdge>()

  useAutosave(kind, title, nodes, edges, setMessage)

  const onNodesChange = useCallback((changes: NodeChangeset<DiagramNode>) => {
    setNodes((current) => {
      const moved = new Set(changes.getByType('position').map((c) => c.id))
      return repairFlows(current, followStocks(current, changes.applyTo(current), moved))
    })
  }, [])
  const onEdgesChange = useCallback((changes: EdgeChangeset<CanvasEdge>) => {
    // 管線由流量推導，不在這份清單裡，針對管線的變更不會有作用
    setEdges((current) => changes.applyTo(current) as CausalEdgeType[])
  }, [])

  const connect = (source: string, target: string) =>
    setEdges((current) => [...current, createEdge(crypto.randomUUID(), source, target, '+')])

  const { dropTarget, startReconnect, createFlow, onConnectEnd, onNodeDrag, onNodeDragStop } =
    useFlowEditing({
      setNodes,
      onMessage: setMessage,
      onCreated: (id) => {
        setSelectedLoop(null)
        setEditingId(id)
      },
      onLink: (source, target) => {
        const problem = linkProblem(flow.getNode(source), flow.getNode(target), edges)
        setMessage(problem)
        if (!problem) connect(source, target)
      },
    })

  const pipes = useMemo(() => layoutPipes(nodes, rectsOf(nodes)), [nodes])
  const canvasEdges = useMemo((): CanvasEdge[] => {
    const byId = new Map(nodes.map((n) => [n.id, n]))
    return [
      ...pipes.map((pipe): PipeEdgeType => {
        const [source, target] =
          pipe.side === 'from' ? [pipe.endId, pipe.flowId] : [pipe.flowId, pipe.endId]
        return {
          id: pipe.id,
          type: 'pipe',
          source,
          target,
          data: {
            pipe,
            active: !!byId.get(pipe.flowId)?.selected,
            detachable: byId.get(pipe.endId)?.type === 'stock',
          },
          selectable: false,
          focusable: false,
          deletable: false,
        }
      }),
      ...edges,
    ]
  }, [nodes, pipes, edges])

  const loopResult = useMemo(() => findLoops(influences(nodes, edges)), [nodes, edges])
  const highlighted = loopResult.loops.find((l) => l.key === selectedLoop) ?? null
  const editor = useMemo(
    () => ({ highlighted, editingId, setEditingId, dropTarget, startReconnect }),
    [highlighted, editingId, dropTarget, startReconnect],
  )
  const delayedEdgeIds = useMemo(
    () => new Set(edges.filter((e) => e.data?.delay).map((e) => e.id)),
    [edges],
  )
  const labels = useMemo(() => new Map(nodes.map((n) => [n.id, labelOf(n)])), [nodes])

  const addNode = (type: 'variable' | 'stock', clientX: number, clientY: number) => {
    const { x, y } = flow.screenToFlowPosition({ x: clientX, y: clientY })
    const id = crypto.randomUUID()
    const node =
      type === 'stock'
        ? createStock(id, '新存量', x - 50, y - 28)
        : createNode(id, '新變數', x - 36, y - 18)
    setNodes((current) => [
      ...current.map((n) => (n.selected ? { ...n, selected: false } : n)),
      { ...node, selected: true },
    ])
    setSelectedLoop(null)
    setEditingId(id)
  }

  const addNodeAtCenter = (type: 'variable' | 'stock') => {
    const box = canvas.current!.getBoundingClientRect()
    // 稍微錯開，連續新增時才不會完全疊在一起
    const shift = (nodes.length % 6) * 28
    addNode(type, box.x + box.width / 2 + shift, box.y + box.height / 3 + shift)
  }

  const isValidConnection = useCallback(
    ({ source, target, sourceHandle }: Connection | CanvasEdge) => {
      const to = flow.getNode(target)
      if (pipeHandleSide(sourceHandle)) return source !== target && to?.type === 'stock'
      return linkProblem(flow.getNode(source), to, edges) === null
    },
    [flow, edges],
  )

  const onConnect = ({ source, target, sourceHandle }: Connection) => {
    const side: FlowSide | undefined = pipeHandleSide(sourceHandle)
    if (side) createFlow(source, side, target)
    else connect(source, target)
  }

  const replaceDiagram = (diagram: Diagram) => {
    setKind(diagram.kind)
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
      `「${file.name}」有 ${result.diagram.nodes.filter((n) => n.type !== 'cloud').length} 個${
        result.diagram.kind === 'cld' ? '變數' : '元素'
      }。`,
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
      const labelRects = flow.getNodes().flatMap(({ id, type, position }) => {
        const label =
          type === 'flow' &&
          canvas.current!.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"] .flow-label`)
        if (!label) return []
        const { offsetWidth: width, offsetHeight: height } = label
        return [
          {
            x: position.x + (VALVE_SIZE.width - width) / 2,
            y: position.y + VALVE_SIZE.height,
            width,
            height,
          },
        ]
      })
      const name = normalizeTitle(title, kind)
      downloadUrl(
        await renderPng(canvas.current!, name, rects, edges, [
          ...pipes.map((pipe) => pipe.bounds),
          ...labelRects,
        ]),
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
          kind={kind}
          title={title}
          onTitleChange={setTitle}
          empty={nodes.length === 0}
          exporting={exporting}
          onAdd={addNodeAtCenter}
          onNew={() => setChoosingKind(true)}
          onPickTemplate={() => setPickingTemplate(true)}
          onImport={importFile}
          onExportJson={() =>
            downloadText(
              serializeDiagram({ kind, title, nodes, edges }),
              datedFilename(normalizeTitle(title, kind), 'json'),
            )
          }
          onExportPng={exportPng}
          onClear={() =>
            setConfirmation({
              title: '清空整張圖？',
              body: '圖上的所有內容都會刪除，無法復原。需要保留的話，請先匯出 JSON。',
              confirmLabel: '清空',
              onConfirm: () => replaceDiagram(emptyDiagram(kind)),
            })
          }
        />
        <main
          className="canvas"
          ref={canvas}
          onDoubleClick={(e) => {
            if ((e.target as Element).classList.contains('react-flow__pane')) {
              addNode(kind === 'cld' ? 'variable' : 'stock', e.clientX, e.clientY)
            }
          }}
          onKeyDown={(e) => {
            const selected = nodes.filter((n) => n.selected && n.type !== 'cloud')
            if (e.key === 'F2' && selected.length === 1) setEditingId(selected[0].id)
          }}
        >
          <ReactFlow
            nodes={nodes}
            edges={canvasEdges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onConnectEnd={kind === 'sfd' ? onConnectEnd : undefined}
            onNodeDrag={onNodeDrag}
            onNodeDragStop={onNodeDragStop}
            onEdgeClick={(_, edge) => {
              if (edge.type !== 'pipe') return
              const id = edge.data?.pipe.flowId
              setNodes((current) => current.map((n) => ({ ...n, selected: n.id === id })))
              setEdges((current) => current.map((e) => ({ ...e, selected: false })))
            }}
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
              <p>{TEXT[kind].empty}</p>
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
          emptyNote={TEXT[kind].noLoops}
          labels={labels}
          delayedEdgeIds={delayedEdgeIds}
          selectedKey={highlighted?.key ?? null}
          onSelect={setSelectedLoop}
        />
      </div>
      {pickingTemplate && (
        <TemplatePicker onPick={applyTemplate} onClose={() => setPickingTemplate(false)} />
      )}
      {choosingKind && (
        <NewDiagramDialog
          replacing={nodes.length > 0}
          onCreate={(next) => replaceDiagram(emptyDiagram(next))}
          onClose={() => setChoosingKind(false)}
        />
      )}
      {confirmation && (
        <ConfirmDialog confirmation={confirmation} onClose={() => setConfirmation(null)} />
      )}
    </EditorContext>
  )
}

function useAutosave(
  kind: DiagramKind,
  title: string,
  nodes: DiagramNode[],
  edges: CausalEdgeType[],
  onError: (message: string) => void,
) {
  const lastSaved = useRef<string | null>(null)

  useEffect(() => {
    const save = () => {
      const text = serializeDiagram({ kind, title, nodes, edges })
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
  }, [kind, title, nodes, edges, onError])
}
