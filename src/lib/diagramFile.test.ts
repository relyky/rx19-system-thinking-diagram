import { describe, expect, it } from 'vitest'
import { createNode, DEFAULT_TITLES, parseDiagram, serializeDiagram } from './diagramFile'
import { exampleDiagram } from './storage'

const node = (id: string, extra = {}) => ({ id, label: id, x: 0, y: 0, ...extra })
const edge = (id: string, extra = {}) => ({ id, source: 'a', target: 'b', polarity: '+', ...extra })
const file = (nodes: unknown, edges: unknown = [], version: unknown = 1) =>
  JSON.stringify({ version, nodes, edges })
const ab = [node('a'), node('b')]

describe('diagramFile', () => {
  it('匯出再匯入結果一致', () => {
    const diagram = { ...exampleDiagram(), title: '人口成長' }
    diagram.edges[0].data!.bend = 'ccw'
    diagram.edges[0].data!.delay = true
    diagram.nodes[0] = createNode('births', '出生人數', 0, 0, 80)
    expect(parseDiagram(serializeDiagram(diagram))).toEqual({ ok: true, diagram })
  })

  it('不寫入執行期欄位', () => {
    const diagram = exampleDiagram()
    const running = {
      kind: diagram.kind,
      title: diagram.title,
      nodes: diagram.nodes.map((n) => ({ ...n, selected: true, measured: { width: 9, height: 9 } })),
      edges: diagram.edges.map((e) => ({ ...e, selected: true })),
    }
    expect(serializeDiagram(running)).toBe(serializeDiagram(diagram))
  })

  it('接受空白的圖', () => {
    expect(parseDiagram(file([]))).toEqual({
      ok: true,
      diagram: { kind: 'cld', title: DEFAULT_TITLES.cld, nodes: [], edges: [] },
    })
  })

  it('舊檔沒有標題、彎向與延遲時用預設值', () => {
    const result = parseDiagram(file(ab, [edge('e')]))
    expect(result.ok && result.diagram.title).toBe(DEFAULT_TITLES.cld)
    expect(result.ok && result.diagram.edges[0].data?.bend).toBe('cw')
    expect(result.ok && result.diagram.edges[0].data?.delay).toBe(false)
  })

  it('空白標題存成預設標題', () => {
    const result = parseDiagram(serializeDiagram({ kind: 'cld', title: '  ', nodes: [], edges: [] }))
    expect(result.ok && result.diagram.title).toBe(DEFAULT_TITLES.cld)
  })

  it.each([
    ['不是 JSON', '{', 'JSON'],
    ['null', 'null', '不是系統思考圖'],
    ['版本不符', file([], [], 3), '版本'],
    ['缺少清單', '{"version":1}', 'nodes 或 edges'],
    ['變數是 null', file([null]), '缺少 id'],
    ['變數沒有名稱', file([node('a', { label: 1 })]), '名稱'],
    ['座標不是數字', file([node('a', { x: '0' })]), '座標'],
    ['寬度不是正數', file([node('a', { width: 0 })]), '寬度'],
    ['寬度不是數字', file([node('a', { width: '80' })]), '寬度'],
    ['變數 id 重複', file([node('a'), node('a')]), '重複'],
    ['連線端點不存在', file(ab, [edge('e', { target: 'z' })]), '不存在'],
    ['極性錯誤', file(ab, [edge('e', { polarity: '?' })]), '極性'],
    ['彎向錯誤', file(ab, [edge('e', { bend: 'left' })]), '彎向'],
    ['延遲不是布林', file(ab, [edge('e', { delay: 'yes' })]), '延遲'],
    ['標題不是文字', '{"version":1,"title":1,"nodes":[],"edges":[]}', '標題'],
    ['自我連線', file(ab, [edge('e', { target: 'a' })]), '相同'],
    ['連線 id 重複', file(ab, [edge('e'), edge('e', { source: 'b', target: 'a' })]), '重複'],
    ['同方向重複連線', file(ab, [edge('e'), edge('f')]), '重複'],
  ])('拒絕：%s', (_, text, message) => {
    const result = parseDiagram(text)
    expect(result.ok).toBe(false)
    expect(!result.ok && result.error).toContain(message)
  })
})

describe('diagramFile：存量流量圖', () => {
  const at = { x: 0, y: 0 }
  const cloud = { cloud: at }
  const stock = (id: string) => node(id, { type: 'stock' })
  const flow = (extra = {}) =>
    node('f', { type: 'flow', from: cloud, to: { stock: 's' }, ...extra })
  const sfd = (nodes: unknown, edges: unknown = [], extra = {}) =>
    JSON.stringify({ version: 2, kind: 'sfd', nodes, edges, ...extra })

  it('流量的雲朵在讀檔時還原', () => {
    const result = parseDiagram(sfd([stock('s'), flow({ from: { cloud: { x: 5, y: 6 } } })]))
    const nodes = result.ok ? result.diagram.nodes : []
    expect(nodes.map((n) => [n.id, n.type])).toEqual([
      ['s', 'stock'],
      ['f', 'flow'],
      ['f:from', 'cloud'],
    ])
    expect(nodes[1].data).toEqual({ label: 'f', from: 'f:from', to: 's' })
    expect(nodes[2].position).toEqual({ x: 5, y: 6 })
  })

  it('因果環路圖仍存成版本 1，舊版程式讀得到', () => {
    expect(JSON.parse(serializeDiagram(exampleDiagram()))).toMatchObject({ version: 1 })
    expect(JSON.parse(serializeDiagram(exampleDiagram()))).not.toHaveProperty('kind')
  })

  it.each([
    ['不明的圖種', sfd([], [], { kind: 'x' }), 'kind'],
    ['不明的元素種類', sfd([node('a')]), 'type'],
    ['流量接到不存在的存量', sfd([flow()]), '流出端'],
    ['流量接到輔助變數', sfd([node('s', { type: 'variable' }), flow()]), '流出端'],
    ['雲朵沒有座標', sfd([stock('s'), flow({ from: { cloud: {} } })]), '流入端'],
    ['流量兩端相同', sfd([stock('s'), flow({ from: { stock: 's' } })]), '同一個存量'],
    ['id 與雲朵相同', sfd([stock('s'), flow(), stock('f:from')]), '保留給雲朵'],
    [
      '資訊連結指向存量',
      sfd([stock('s'), node('a', { type: 'variable' })], [edge('e', { target: 's' })]),
      '指向存量',
    ],
    ['資訊連結接雲朵', sfd([stock('s'), flow()], [edge('e', { source: 'f:from', target: 'f' })]), '不存在'],
  ])('拒絕：%s', (_, text, message) => {
    const result = parseDiagram(text)
    expect(result.ok).toBe(false)
    expect(!result.ok && result.error).toContain(message)
  })
})
