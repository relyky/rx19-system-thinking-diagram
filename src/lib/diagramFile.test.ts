import { describe, expect, it } from 'vitest'
import { DEFAULT_TITLE, parseDiagram, serializeDiagram } from './diagramFile'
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
    diagram.nodes[0].data.width = 80
    expect(parseDiagram(serializeDiagram(diagram))).toEqual({ ok: true, diagram })
  })

  it('不寫入執行期欄位', () => {
    const diagram = exampleDiagram()
    const running = {
      title: diagram.title,
      nodes: diagram.nodes.map((n) => ({ ...n, selected: true, measured: { width: 9, height: 9 } })),
      edges: diagram.edges.map((e) => ({ ...e, selected: true })),
    }
    expect(serializeDiagram(running)).toBe(serializeDiagram(diagram))
  })

  it('接受空白的圖', () => {
    expect(parseDiagram(file([]))).toEqual({
      ok: true,
      diagram: { title: DEFAULT_TITLE, nodes: [], edges: [] },
    })
  })

  it('舊檔沒有標題、彎向與延遲時用預設值', () => {
    const result = parseDiagram(file(ab, [edge('e')]))
    expect(result.ok && result.diagram.title).toBe(DEFAULT_TITLE)
    expect(result.ok && result.diagram.edges[0].data?.bend).toBe('cw')
    expect(result.ok && result.diagram.edges[0].data?.delay).toBe(false)
  })

  it('空白標題存成預設標題', () => {
    const result = parseDiagram(serializeDiagram({ title: '  ', nodes: [], edges: [] }))
    expect(result.ok && result.diagram.title).toBe(DEFAULT_TITLE)
  })

  it.each([
    ['不是 JSON', '{', 'JSON'],
    ['null', 'null', '不是系統思考圖'],
    ['版本不符', file([], [], 2), '版本'],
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
