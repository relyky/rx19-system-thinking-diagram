import { describe, expect, it } from 'vitest'
import { parseDiagram, serializeDiagram } from './diagramFile'
import { findLoops } from './loops'
import { influences } from './sfd'
import { SFD_TEMPLATES, TEMPLATES } from './templates'

/** 每個環路列出名稱與依序經過的變數 */
const EXPECTED_LOOPS: Record<string, string[]> = {
  反應遲緩的平衡過程: ['B1 差距 修正行動 實際狀態'],
  成長上限: ['R1 成長行動 成長狀況', 'B1 成長狀況 抑制力量'],
  捨本逐末: ['B1 問題症狀 症狀解', 'B2 問題症狀 根本解', 'R1 問題症狀 症狀解 副作用 根本解'],
  轉嫁負擔給介入者: [
    'B1 問題症狀 介入者出手',
    'B2 問題症狀 成員自行解決',
    'R1 問題症狀 介入者出手 對介入者的依賴 成員自行解決',
  ],
  目標侵蝕: ['B1 下修目標的壓力 目標 差距', 'B2 差距 改善行動 現況'],
  // 外圈「8」字會經過「甲的相對優勢」兩次，不是基本環路
  惡性競爭: ['B1 甲的行動 甲的成果 甲的相對優勢', 'B2 甲的相對優勢 乙的行動 乙的成果'],
  富者愈富: ['R1 甲的資源 甲的成功 資源偏向甲', 'R2 資源偏向甲 乙的資源 乙的成功'],
  共同悲劇: [
    'R1 甲的活動 甲的收益',
    'R2 乙的活動 乙的收益',
    'B1 甲的活動 總使用量 單位活動收益 甲的收益',
    'B2 乙的活動 總使用量 單位活動收益 乙的收益',
  ],
  飲鴆止渴: ['B1 問題症狀 救急對策', 'R1 問題症狀 救急對策 非預期後果'],
  成長與投資不足: [
    'R1 成長行動 需求',
    'B1 需求 服務品質',
    'B2 服務品質 投資的必要感 產能投資 產能',
  ],
}

describe('TEMPLATES', () => {
  it('依序是九個基模，變體緊接在原基模之後', () => {
    expect(TEMPLATES.map((t) => t.number)).toEqual([
      '1', '2', '3', '3 變體', '4', '5', '6', '7', '8', '9',
    ])
    expect(TEMPLATES.map((t) => t.name)).toEqual(Object.keys(EXPECTED_LOOPS))
  })

  it.each(TEMPLATES)('$name 匯出後能原樣匯入', ({ diagram }) => {
    expect(parseDiagram(serializeDiagram(diagram))).toEqual({ ok: true, diagram })
  })

  it.each(TEMPLATES)('$name 的環路符合基模', ({ name, diagram }) => {
    const loops = findLoops(influences(diagram.nodes, diagram.edges)).loops.map((l) => [l.name, ...l.nodeIds].join(' '))
    expect(loops).toEqual(EXPECTED_LOOPS[name])
  })
})

describe('SFD_TEMPLATES', () => {
  const expected: Record<string, string[]> = {
    儲蓄帳戶: ['R1 存款餘額 利息收入'],
    庫存補貨: ['B1 庫存 庫存缺口 補貨'],
    口碑傳播: ['B1 潛在用戶 採用', 'R1 採用 已採用用戶'],
  }

  it.each(SFD_TEMPLATES)('$name 匯出後能原樣匯入', ({ diagram }) => {
    expect(parseDiagram(serializeDiagram(diagram))).toEqual({ ok: true, diagram })
  })

  it.each(SFD_TEMPLATES)('$name 的環路', ({ name, diagram }) => {
    const { loops } = findLoops(influences(diagram.nodes, diagram.edges))
    expect(loops.map((l) => [l.name, ...l.nodeIds].join(' '))).toEqual(expected[name])
  })
})
