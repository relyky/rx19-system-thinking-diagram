import { createEdge, createNode, DEFAULT_TITLES, parseDiagram } from './diagramFile'
import type { Diagram } from './types'

const STORAGE_KEY = 'system-thinking-diagram'
const DAMAGED_KEY = `${STORAGE_KEY}:damaged`

export function exampleDiagram(): Diagram {
  return {
    kind: 'cld',
    title: DEFAULT_TITLES.cld,
    nodes: [
      createNode('births', '出生人數', 0, 0),
      createNode('population', '人口', 280, 0),
      createNode('deaths', '死亡人數', 520, 0),
    ],
    edges: [
      createEdge('births-population', 'births', 'population', '+'),
      createEdge('population-births', 'population', 'births', '+', 'cw', true),
      createEdge('population-deaths', 'population', 'deaths', '+'),
      createEdge('deaths-population', 'deaths', 'population', '-'),
    ],
  }
}

export function loadDiagram(): { diagram: Diagram; warning?: string } {
  let saved: string | null
  try {
    saved = localStorage.getItem(STORAGE_KEY)
  } catch {
    return {
      diagram: exampleDiagram(),
      warning: '瀏覽器不允許儲存資料，請用「匯出 JSON」保留你的圖。',
    }
  }
  if (saved === null) return { diagram: exampleDiagram() }

  const result = parseDiagram(saved)
  if (result.ok) return { diagram: result.diagram }

  // 之後的自動儲存會覆寫原內容，先留一份供救援
  try {
    localStorage.setItem(DAMAGED_KEY, saved)
  } catch {
    // 空間不足時仍要能開啟
  }
  return {
    diagram: exampleDiagram(),
    warning: `上次儲存的圖無法讀取，已改為載入範例。${result.error}`,
  }
}

/** 回傳是否成功寫入。 */
export function saveDiagram(serialized: string): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, serialized)
    return true
  } catch {
    return false
  }
}
