import { cloudId, createCloud, createFlow, createStock } from './sfd'
import type {
  Bend,
  CausalEdge,
  Diagram,
  DiagramFile,
  DiagramKind,
  DiagramNode,
  FlowEndRecord,
  FlowSide,
  SfdNodeRecord,
  VariableNode,
} from './types'

export type ParseResult = { ok: true; diagram: Diagram } | { ok: false; error: string }

export const DEFAULT_TITLES: Record<DiagramKind, string> = {
  cld: 'Causal Loop Diagram',
  sfd: 'Stock and Flow Diagram',
}

export const normalizeTitle = (title: string, kind: DiagramKind): string =>
  title.trim() || DEFAULT_TITLES[kind]

export const emptyDiagram = (kind: DiagramKind): Diagram => ({
  kind,
  title: DEFAULT_TITLES[kind],
  nodes: [],
  edges: [],
})

export function createNode(
  id: string,
  label: string,
  x: number,
  y: number,
  width?: number,
): VariableNode {
  return { id, type: 'variable', position: { x, y }, data: { label, width } }
}

export function createEdge(
  id: string,
  source: string,
  target: string,
  polarity: '+' | '-',
  bend: Bend = 'cw',
  delay = false,
): CausalEdge {
  return { id, type: 'causal', source, target, data: { polarity, bend, delay } }
}

export function serializeDiagram(diagram: Diagram): string {
  return JSON.stringify(toFile(diagram), null, 2)
}

function toFile({ kind, title, nodes, edges }: Diagram): DiagramFile {
  const common = {
    title: normalizeTitle(title, kind),
    edges: edges.map(({ id, source, target, data }) => ({
      id,
      source,
      target,
      polarity: data?.polarity ?? '+',
      bend: data?.bend ?? 'cw',
      delay: data?.delay ?? false,
    })),
  }
  const place = ({ id, position }: DiagramNode, label: string) => ({
    id,
    label,
    x: position.x,
    y: position.y,
  })

  if (kind === 'cld') {
    return {
      version: 1,
      title: common.title,
      nodes: nodes.flatMap((n) =>
        n.type === 'variable' ? [{ ...place(n, n.data.label), width: n.data.width }] : [],
      ),
      edges: common.edges,
    }
  }

  const clouds = new Map(nodes.flatMap((n) => (n.type === 'cloud' ? [[n.id, n.position]] : [])))
  const endOf = (id: string): FlowEndRecord => {
    const cloud = clouds.get(id)
    return cloud ? { cloud: { x: cloud.x, y: cloud.y } } : { stock: id }
  }
  return {
    version: 2,
    kind,
    title: common.title,
    // 雲朵記在流量的兩端，不單獨列出
    nodes: nodes.flatMap((n): SfdNodeRecord[] => {
      if (n.type === 'cloud') return []
      if (n.type === 'flow') {
        const { label, from, to } = n.data
        return [{ type: n.type, ...place(n, label), from: endOf(from), to: endOf(to) }]
      }
      return [{ type: n.type, ...place(n, n.data.label), width: n.data.width }]
    }),
    edges: common.edges,
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isId = (value: unknown): value is string => typeof value === 'string' && value !== ''

/** 檔案內容不符格式，訊息會顯示給使用者 */
class FormatError extends Error {}

const fail = (error: string): never => {
  throw new FormatError(error)
}

export function parseDiagram(text: string): ParseResult {
  try {
    return { ok: true, diagram: readDiagram(text) }
  } catch (error) {
    if (error instanceof FormatError) return { ok: false, error: error.message }
    throw error
  }
}

function readDiagram(text: string): Diagram {
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    return fail('內容不是有效的 JSON。')
  }
  if (!isRecord(file)) return fail('這不是系統思考圖的檔案。')
  const kind = readKind(file)
  if (!Array.isArray(file.nodes) || !Array.isArray(file.edges)) {
    return fail('檔案缺少 nodes 或 edges 清單。')
  }
  const { title = '' } = file
  if (typeof title !== 'string') return fail('標題（title）不是文字。')

  const nodes = kind === 'cld' ? readVariables(file.nodes) : readSfdNodes(file.nodes)
  return { kind, title: normalizeTitle(title, kind), nodes, edges: readEdges(file.edges, nodes) }
}

function readKind({ version, kind }: Record<string, unknown>): DiagramKind {
  if (version === 1) return 'cld'
  if (version !== 2) return fail('檔案版本不支援，只能讀取版本 1 與 2。')
  return kind === 'sfd' ? kind : fail('不支援這種圖（kind），版本 2 只能是 sfd。')
}

/** 讀取各種節點共有的欄位，並檢查 id 是否重複 */
function readPlace(node: unknown, at: string, ids: Set<string>) {
  if (!isRecord(node) || !isId(node.id)) return fail(`${at}缺少 id。`)
  const { id, label, x, y, width } = node
  if (typeof label !== 'string') return fail(`${at}缺少名稱（label）。`)
  if (!isPoint({ x, y })) return fail(`${at}的座標（x、y）不是數字。`)
  if (width !== undefined && !(typeof width === 'number' && Number.isFinite(width) && width > 0)) {
    return fail(`${at}的寬度（width）必須是正數。`)
  }
  if (ids.has(id)) return fail(`${at}的 id「${id}」重複。`)
  ids.add(id)
  return { id, label, x: x as number, y: y as number, width: width as number | undefined, node }
}

const isPoint = (value: unknown): value is { x: number; y: number } =>
  isRecord(value) && Number.isFinite(value.x) && Number.isFinite(value.y)

function readVariables(list: unknown[]): DiagramNode[] {
  const ids = new Set<string>()
  return list.map((item, i) => {
    const { id, label, x, y, width } = readPlace(item, `第 ${i + 1} 個變數`, ids)
    return createNode(id, label, x, y, width)
  })
}

function readSfdNodes(list: unknown[]): DiagramNode[] {
  const ids = new Set<string>()
  const stocks = new Set(
    list.flatMap((n) => (isRecord(n) && n.type === 'stock' && isId(n.id) ? [n.id] : [])),
  )
  const clouds: DiagramNode[] = []
  const nodes = list.map((item, i): DiagramNode => {
    const at = `第 ${i + 1} 個元素`
    const { id, label, x, y, width, node } = readPlace(item, at, ids)
    if (node.type === 'variable') return createNode(id, label, x, y, width)
    if (node.type === 'stock') return createStock(id, label, x, y, width)
    if (node.type !== 'flow') return fail(`${at}的種類（type）必須是 stock、flow 或 variable。`)

    const readEnd = (side: FlowSide): string => {
      const end = node[side]
      if (isRecord(end) && isId(end.stock) && stocks.has(end.stock)) return end.stock
      if (!isRecord(end) || !isPoint(end.cloud)) {
        return fail(`${at}的${side === 'from' ? '流入' : '流出'}端（${side}）必須是存在的存量或雲朵。`)
      }
      clouds.push(createCloud(id, side, end.cloud.x, end.cloud.y))
      return cloudId(id, side)
    }
    const from = readEnd('from')
    const to = readEnd('to')
    if (from === to) return fail(`${at}的兩端是同一個存量。`)
    return createFlow(id, label, x, y, from, to)
  })
  const taken = clouds.find((c) => ids.has(c.id))
  if (taken) return fail(`id「${taken.id}」保留給雲朵使用。`)
  return [...nodes, ...clouds]
}

function readEdges(list: unknown[], nodes: DiagramNode[]): CausalEdge[] {
  const types = new Map(nodes.map((n) => [n.id, n.type]))
  const edgeIds = new Set<string>()
  const pairs = new Set<string>()
  return list.map((edge, i) => {
    const at = `第 ${i + 1} 條連線`
    if (!isRecord(edge) || !isId(edge.id)) return fail(`${at}缺少 id。`)
    const { id, source, target, polarity, bend = 'cw', delay = false } = edge
    const isEnd = (value: unknown): value is string =>
      isId(value) && types.has(value) && types.get(value) !== 'cloud'
    if (!isEnd(source) || !isEnd(target)) return fail(`${at}的起點或終點不存在。`)
    if (polarity !== '+' && polarity !== '-') return fail(`${at}的極性必須是 + 或 -。`)
    if (bend !== 'cw' && bend !== 'ccw') return fail(`${at}的彎向（bend）必須是 cw 或 ccw。`)
    if (typeof delay !== 'boolean') return fail(`${at}的延遲（delay）必須是 true 或 false。`)
    if (source === target) return fail(`${at}的起點與終點相同。`)
    if (types.get(target) === 'stock') return fail(`${at}指向存量，存量只能由流量改變。`)
    if (edgeIds.has(id)) return fail(`${at}的 id「${id}」重複。`)
    const pair = JSON.stringify([source, target])
    if (pairs.has(pair)) return fail(`${at}與先前的連線重複。`)
    edgeIds.add(id)
    pairs.add(pair)
    return createEdge(id, source, target, polarity, bend, delay)
  })
}
