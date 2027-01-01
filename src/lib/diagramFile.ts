import type { Bend, CausalEdge, Diagram, DiagramFile, VariableNode } from './types'

export type ParseResult = { ok: true; diagram: Diagram } | { ok: false; error: string }

export const DEFAULT_TITLE = 'Causal Loop Diagram'

export const normalizeTitle = (title: string): string => title.trim() || DEFAULT_TITLE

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

export function serializeDiagram({ title, nodes, edges }: Diagram): string {
  const file: DiagramFile = {
    version: 1,
    title: normalizeTitle(title),
    nodes: nodes.map(({ id, data, position }) => ({
      id,
      label: data.label,
      x: position.x,
      y: position.y,
      width: data.width,
    })),
    edges: edges.map(({ id, source, target, data }) => ({
      id,
      source,
      target,
      polarity: data?.polarity ?? '+',
      bend: data?.bend ?? 'cw',
      delay: data?.delay ?? false,
    })),
  }
  return JSON.stringify(file, null, 2)
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isId = (value: unknown): value is string => typeof value === 'string' && value !== ''

const fail = (error: string): ParseResult => ({ ok: false, error })

export function parseDiagram(text: string): ParseResult {
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    return fail('內容不是有效的 JSON。')
  }
  if (!isRecord(file)) return fail('這不是系統思考圖的檔案。')
  if (file.version !== 1) return fail('檔案版本不支援，只能讀取版本 1。')
  if (!Array.isArray(file.nodes) || !Array.isArray(file.edges)) {
    return fail('檔案缺少 nodes 或 edges 清單。')
  }

  const { title = DEFAULT_TITLE } = file
  if (typeof title !== 'string') return fail('標題（title）不是文字。')

  const nodes: VariableNode[] = []
  const nodeIds = new Set<string>()
  for (const [i, node] of (file.nodes as unknown[]).entries()) {
    const at = `第 ${i + 1} 個變數`
    if (!isRecord(node) || !isId(node.id)) return fail(`${at}缺少 id。`)
    if (typeof node.label !== 'string') return fail(`${at}缺少名稱（label）。`)
    if (!Number.isFinite(node.x) || !Number.isFinite(node.y)) {
      return fail(`${at}的座標（x、y）不是數字。`)
    }
    const { width } = node
    if (width !== undefined && !(typeof width === 'number' && Number.isFinite(width) && width > 0)) {
      return fail(`${at}的寬度（width）必須是正數。`)
    }
    if (nodeIds.has(node.id)) return fail(`${at}的 id「${node.id}」重複。`)
    nodeIds.add(node.id)
    nodes.push(createNode(node.id, node.label, node.x as number, node.y as number, width))
  }

  const edges: CausalEdge[] = []
  const edgeIds = new Set<string>()
  const pairs = new Set<string>()
  for (const [i, edge] of (file.edges as unknown[]).entries()) {
    const at = `第 ${i + 1} 條連線`
    if (!isRecord(edge) || !isId(edge.id)) return fail(`${at}缺少 id。`)
    const { id, source, target, polarity, bend = 'cw', delay = false } = edge
    if (!isId(source) || !isId(target) || !nodeIds.has(source) || !nodeIds.has(target)) {
      return fail(`${at}的起點或終點不存在。`)
    }
    if (polarity !== '+' && polarity !== '-') return fail(`${at}的極性必須是 + 或 -。`)
    if (bend !== 'cw' && bend !== 'ccw') return fail(`${at}的彎向（bend）必須是 cw 或 ccw。`)
    if (typeof delay !== 'boolean') return fail(`${at}的延遲（delay）必須是 true 或 false。`)
    if (source === target) return fail(`${at}的起點與終點相同。`)
    if (edgeIds.has(id)) return fail(`${at}的 id「${id}」重複。`)
    const pair = JSON.stringify([source, target])
    if (pairs.has(pair)) return fail(`${at}與先前的連線重複。`)
    edgeIds.add(id)
    pairs.add(pair)
    edges.push(createEdge(id, source, target, polarity, bend, delay))
  }

  return { ok: true, diagram: { title: normalizeTitle(title), nodes, edges } }
}
