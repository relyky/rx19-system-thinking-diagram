import { createEdge, createNode } from './diagramFile'
import type { Point } from './edgeGeometry'
import { CLOUD_SIZE, createFlowBetween, createStock, VALVE_SIZE } from './sfd'
import type { Bend, Diagram, DiagramNode, Polarity } from './types'

export interface Template {
  /** 基模編號，變體沿用原基模的編號；存量流量圖則是由淺入深的順序 */
  number: string
  name: string
  englishName: string
  definition: string
  diagram: Diagram
}

/** 起點、極性、終點、彎向、是否有延遲 */
type Link = [source: string, polarity: Polarity, target: string, bend: Bend, delay?: 'delay']

interface Source extends Omit<Template, 'diagram'> {
  /** 變數名稱與中心點；名稱同時作為 id */
  variables: Record<string, [x: number, y: number]>
  /** 順序會影響環路清單的編號 */
  links: Link[]
}

/** 名稱都是全形字，可由字數推算變數的大小（對應 .variable 的字級、行高與內距） */
export const estimateSize = (label: string) => ({ width: label.length * 16.9 + 20, height: 36 })

const createEdges = (links: Link[]) =>
  links.map(([source, polarity, target, bend, delay]) =>
    createEdge(`${source}-${target}`, source, target, polarity, bend, delay === 'delay'),
  )

function template({ variables, links, ...info }: Source): Template {
  return {
    ...info,
    diagram: {
      kind: 'cld',
      title: info.name,
      nodes: Object.entries(variables).map(([label, [x, y]]) => {
        const { width, height } = estimateSize(label)
        return createNode(label, label, x - width / 2, y - height / 2)
      }),
      edges: createEdges(links),
    },
  }
}

export const TEMPLATES: readonly Template[] = [
  template({
    number: '1',
    name: '反應遲緩的平衡過程',
    englishName: 'Balancing Process with Delay',
    definition: '決策者因忽略行動與結果之間的時間差，反覆做出過度修正的舉動，導致系統震盪失穩。',
    variables: {
      目標水準: [0, 0],
      差距: [240, 0],
      修正行動: [440, 180],
      實際狀態: [240, 360],
    },
    links: [
      ['目標水準', '+', '差距', 'cw'],
      ['差距', '+', '修正行動', 'cw'],
      ['修正行動', '+', '實際狀態', 'cw', 'delay'],
      ['實際狀態', '-', '差距', 'cw'],
    ],
  }),
  template({
    number: '2',
    name: '成長上限',
    englishName: 'Limits to Growth',
    definition: '初期的快速成長在達到某個臨界點後，會觸發隱藏的限制因素而減緩甚至反轉衰退。',
    variables: {
      成長行動: [0, 0],
      成長狀況: [240, 0],
      抑制力量: [480, 0],
      限制條件: [480, 220],
    },
    links: [
      ['成長行動', '+', '成長狀況', 'cw'],
      ['成長狀況', '+', '成長行動', 'cw'],
      ['成長狀況', '+', '抑制力量', 'cw'],
      ['抑制力量', '-', '成長狀況', 'cw', 'delay'],
      ['限制條件', '-', '抑制力量', 'ccw'],
    ],
  }),
  template({
    number: '3',
    name: '捨本逐末',
    englishName: 'Shifting the Burden',
    definition: '過度依賴見效快但治標的短期對策，反而導致真正治本的解決能力逐漸萎縮。',
    variables: {
      症狀解: [0, 0],
      問題症狀: [0, 195],
      根本解: [0, 390],
      副作用: [340, 195],
    },
    links: [
      ['問題症狀', '+', '症狀解', 'cw'],
      ['症狀解', '-', '問題症狀', 'cw'],
      ['問題症狀', '+', '根本解', 'ccw'],
      ['根本解', '-', '問題症狀', 'ccw', 'delay'],
      ['症狀解', '+', '副作用', 'cw'],
      ['副作用', '-', '根本解', 'cw'],
    ],
  }),
  template({
    number: '3 變體',
    name: '轉嫁負擔給介入者',
    englishName: 'Shifting the Burden to the Intervenor',
    definition:
      '「捨本逐末」的變體，指外部專家或管理者頻繁出手救急，使原本的系統成員喪失自行解決問題的能力。',
    variables: {
      介入者出手: [0, 0],
      問題症狀: [0, 195],
      成員自行解決: [0, 390],
      對介入者的依賴: [340, 195],
    },
    links: [
      ['問題症狀', '+', '介入者出手', 'cw'],
      ['介入者出手', '-', '問題症狀', 'cw'],
      ['問題症狀', '+', '成員自行解決', 'ccw'],
      ['成員自行解決', '-', '問題症狀', 'ccw', 'delay'],
      ['介入者出手', '+', '對介入者的依賴', 'cw'],
      ['對介入者的依賴', '-', '成員自行解決', 'cw'],
    ],
  }),
  template({
    number: '4',
    name: '目標侵蝕',
    englishName: 'Eroding Goals',
    definition: '面對績效壓力時，選擇下修原本的目標標準而非努力改善現況，導致長期表現不斷滑落。',
    variables: {
      目標: [0, 0],
      下修目標的壓力: [390, 0],
      差距: [195, 180],
      現況: [0, 360],
      改善行動: [390, 360],
    },
    links: [
      ['下修目標的壓力', '-', '目標', 'ccw'],
      ['目標', '+', '差距', 'ccw'],
      ['差距', '+', '下修目標的壓力', 'ccw'],
      ['差距', '+', '改善行動', 'cw'],
      ['改善行動', '+', '現況', 'cw', 'delay'],
      ['現況', '-', '差距', 'cw'],
    ],
  }),
  template({
    number: '5',
    name: '惡性競爭',
    englishName: 'Escalation',
    definition: '雙方為了維持相對優勢而互相加碼。兩個調節環路彼此推升，結果兩敗俱傷。',
    variables: {
      甲的相對優勢: [220, 180],
      甲的成果: [0, 0],
      甲的行動: [0, 360],
      乙的成果: [440, 0],
      乙的行動: [440, 360],
    },
    links: [
      ['甲的行動', '+', '甲的成果', 'cw'],
      ['甲的成果', '+', '甲的相對優勢', 'cw'],
      ['甲的相對優勢', '-', '甲的行動', 'cw'],
      ['乙的行動', '+', '乙的成果', 'ccw'],
      ['乙的成果', '-', '甲的相對優勢', 'ccw'],
      ['甲的相對優勢', '+', '乙的行動', 'ccw'],
    ],
  }),
  template({
    number: '6',
    name: '富者愈富',
    englishName: 'Success to the Successful',
    definition:
      '兩項活動競爭有限資源時，初期表現較好的一方獲得更多資源，進而擴大優勢並徹底排擠另一方。',
    variables: {
      資源偏向甲: [220, 180],
      甲的成功: [0, 0],
      甲的資源: [0, 360],
      乙的成功: [440, 0],
      乙的資源: [440, 360],
    },
    links: [
      ['甲的資源', '+', '甲的成功', 'cw'],
      ['甲的成功', '+', '資源偏向甲', 'cw'],
      ['資源偏向甲', '+', '甲的資源', 'cw'],
      ['乙的資源', '+', '乙的成功', 'ccw'],
      ['乙的成功', '-', '資源偏向甲', 'ccw'],
      ['資源偏向甲', '-', '乙的資源', 'ccw'],
    ],
  }),
  template({
    number: '7',
    name: '共同悲劇',
    englishName: 'Tragedy of the Commons',
    definition: '每個個體都出於自身利益最大化而過度使用共享資源，最終導致資源耗竭、集體受損。',
    variables: {
      甲的活動: [0, 0],
      甲的收益: [255, 0],
      總使用量: [0, 195],
      單位活動收益: [255, 195],
      資源極限: [495, 195],
      乙的活動: [0, 390],
      乙的收益: [255, 390],
    },
    links: [
      ['甲的活動', '+', '甲的收益', 'cw'],
      ['甲的收益', '+', '甲的活動', 'cw'],
      ['乙的活動', '+', '乙的收益', 'cw'],
      ['乙的收益', '+', '乙的活動', 'cw'],
      ['甲的活動', '+', '總使用量', 'ccw'],
      ['乙的活動', '+', '總使用量', 'cw'],
      ['總使用量', '-', '單位活動收益', 'cw', 'delay'],
      ['單位活動收益', '+', '甲的收益', 'ccw'],
      ['單位活動收益', '+', '乙的收益', 'cw'],
      ['資源極限', '+', '單位活動收益', 'cw'],
    ],
  }),
  template({
    number: '8',
    name: '飲鴆止渴',
    englishName: 'Fixes that Fail',
    definition: '短期內看似有效的救急對策，在經過一段時間滯延後產生負面副作用，使問題變得更嚴重。',
    variables: {
      問題症狀: [0, 0],
      救急對策: [420, 0],
      非預期後果: [210, 290],
    },
    links: [
      ['問題症狀', '+', '救急對策', 'cw'],
      ['救急對策', '-', '問題症狀', 'cw'],
      ['救急對策', '+', '非預期後果', 'cw', 'delay'],
      ['非預期後果', '+', '問題症狀', 'cw'],
    ],
  }),
  template({
    number: '9',
    name: '成長與投資不足',
    englishName: 'Growth and Underinvestment',
    definition:
      '系統成長逼近產能極限時，若未及時投資擴充能力，服務品質下降將反過來扼殺未來的需求與成長。',
    variables: {
      成長行動: [0, 0],
      需求: [240, 0],
      服務品質: [240, 195],
      產能: [240, 390],
      投資的必要感: [480, 195],
      產能投資: [480, 390],
      績效標準: [480, 0],
    },
    links: [
      ['成長行動', '+', '需求', 'cw'],
      ['需求', '+', '成長行動', 'cw'],
      ['需求', '-', '服務品質', 'cw'],
      ['服務品質', '+', '需求', 'cw'],
      ['服務品質', '-', '投資的必要感', 'cw'],
      ['投資的必要感', '+', '產能投資', 'cw'],
      ['產能投資', '+', '產能', 'cw', 'delay'],
      ['產能', '+', '服務品質', 'cw'],
      ['績效標準', '+', '投資的必要感', 'cw'],
    ],
  }),
]

/** 節點在量測前的推估大小；名稱的推算方式同 estimateSize，另加存量的內距與外框 */
export function estimateNodeSize(node: DiagramNode): { width: number; height: number } {
  if (node.type === 'flow') return VALVE_SIZE
  if (node.type === 'cloud') return CLOUD_SIZE
  if (node.type === 'variable') return estimateSize(node.data.label)
  return { width: Math.max(100, node.data.label.length * 16.9 + 33), height: 56 }
}

/** 中心點；流量另有兩端，是存量的名稱或雲朵的中心點 */
type At = [x: number, y: number]
type End = string | At

interface SfdSource extends Omit<Template, 'diagram'> {
  stocks: Record<string, At>
  flows: Record<string, { at: At; from: End; to: End }>
  variables?: Record<string, At>
  links: Link[]
}

function sfdTemplate({ stocks, flows, variables = {}, links, ...info }: SfdSource): Template {
  const point = ([x, y]: At): Point => ({ x, y })
  const end = (value: End) => (typeof value === 'string' ? value : point(value))
  const centered = <T extends DiagramNode>(node: T): T => {
    const { width, height } = estimateNodeSize(node)
    return { ...node, position: { x: node.position.x - width / 2, y: node.position.y - height / 2 } }
  }
  const flowNodes = Object.entries(flows).flatMap(([label, { at, from, to }]) =>
    createFlowBetween(label, label, point(at), end(from), end(to)),
  )
  return {
    ...info,
    diagram: {
      kind: 'sfd',
      title: info.name,
      // 雲朵放在最後，與讀檔後的順序一致
      nodes: [
        ...Object.entries(stocks).map(([label, [x, y]]) => centered(createStock(label, label, x, y))),
        ...Object.entries(variables).map(([label, [x, y]]) =>
          centered(createNode(label, label, x, y)),
        ),
        ...flowNodes.filter((n) => n.type === 'flow'),
        ...flowNodes.filter((n) => n.type === 'cloud'),
      ],
      edges: createEdges(links),
    },
  }
}

export const SFD_TEMPLATES: readonly Template[] = [
  sfdTemplate({
    number: '1',
    name: '儲蓄帳戶',
    englishName: 'Savings Account',
    definition: '餘額愈多，利息愈多，利息又使餘額增加。只有一個增強環路，呈指數成長。',
    stocks: { 存款餘額: [220, 0] },
    flows: { 利息收入: { at: [30, 0], from: [-120, 0], to: '存款餘額' } },
    variables: { 年利率: [-90, -120] },
    links: [
      ['存款餘額', '+', '利息收入', 'ccw'],
      ['年利率', '+', '利息收入', 'cw'],
    ],
  }),
  sfdTemplate({
    number: '2',
    name: '庫存補貨',
    englishName: 'Inventory Control',
    definition: '依庫存與目標的缺口補貨，缺口愈小補得愈少。調節環路使庫存逐漸接近目標。',
    stocks: { 庫存: [210, 0] },
    flows: {
      補貨: { at: [10, 0], from: [-140, 0], to: '庫存' },
      銷售: { at: [400, 0], from: '庫存', to: [550, 0] },
    },
    variables: { 庫存缺口: [110, -160], 目標庫存: [340, -160], 調整時間: [-120, -160] },
    links: [
      ['庫存', '-', '庫存缺口', 'ccw'],
      ['目標庫存', '+', '庫存缺口', 'ccw'],
      ['庫存缺口', '+', '補貨', 'ccw'],
      ['調整時間', '-', '補貨', 'ccw'],
      ['銷售', '+', '補貨', 'cw'],
    ],
  }),
  sfdTemplate({
    number: '3',
    name: '口碑傳播',
    englishName: 'Word of Mouth',
    definition:
      '用戶愈多，口碑帶來的新用戶愈多，但潛在用戶也隨之耗盡。主導的環路由增強轉為調節，形成 S 型成長。',
    stocks: { 潛在用戶: [0, 0], 已採用用戶: [460, 0] },
    flows: { 採用: { at: [230, 0], from: '潛在用戶', to: '已採用用戶' } },
    variables: { 傳播係數: [90, -170], 總人數: [370, -170] },
    links: [
      ['潛在用戶', '+', '採用', 'cw'],
      ['已採用用戶', '+', '採用', 'ccw'],
      ['傳播係數', '+', '採用', 'cw'],
      ['總人數', '-', '採用', 'ccw'],
    ],
  }),
]
