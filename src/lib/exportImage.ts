import { toPng } from 'html-to-image'
import { getEdgeArc, unionRects, type Rect } from './edgeGeometry'
import type { CausalEdge } from './types'

const MARGIN = 32
const MAX_PIXELS_PER_SIDE = 8000

/** 把整張圖轉成 PNG，範圍由節點與弧線決定，與目前的縮放和捲動無關。 */
export async function renderPng(
  container: HTMLElement,
  nodeRects: ReadonlyMap<string, Rect>,
  edges: readonly CausalEdge[],
): Promise<string> {
  const viewport = container.querySelector<HTMLElement>('.react-flow__viewport')
  if (!viewport || nodeRects.size === 0) throw new Error('沒有可匯出的內容')

  const rects = [...nodeRects.values()]
  for (const { source, target } of edges) {
    const arc = getEdgeArc(nodeRects.get(source)!, nodeRects.get(target)!)
    if (arc) rects.push(arc.bounds)
  }
  const bounds = unionRects(rects)
  const width = Math.ceil(bounds.width + MARGIN * 2)
  const height = Math.ceil(bounds.height + MARGIN * 2)

  // toPng 會複製當下的樣式，深色模式時要先換成淺色
  viewport.classList.add('export-light')
  try {
    return await toPng(viewport, {
      width,
      height,
      pixelRatio: Math.min(2, MAX_PIXELS_PER_SIDE / Math.max(width, height)),
      backgroundColor: '#ffffff',
      skipFonts: true,
      filter: (el) => !el.classList?.contains('react-flow__handle'),
      style: {
        width: `${width}px`,
        height: `${height}px`,
        transform: `translate(${MARGIN - bounds.x}px, ${MARGIN - bounds.y}px)`,
      },
    })
  } finally {
    viewport.classList.remove('export-light')
  }
}
