import { toCanvas } from 'html-to-image'
import { getEdgeArc, needsDeepBend, unionRects, type Rect } from './edgeGeometry'
import type { CausalEdge } from './types'

const MARGIN = 32
const TITLE_SIZE = 24
/** 標題列的高度，含與圖之間的間距 */
const TITLE_HEIGHT = 52
const MAX_PIXELS_PER_SIDE = 8000

/** 把標題與整張圖轉成 PNG，範圍由節點與弧線決定，與目前的縮放和捲動無關。 */
export async function renderPng(
  container: HTMLElement,
  title: string,
  nodeRects: ReadonlyMap<string, Rect>,
  edges: readonly CausalEdge[],
  /** 管線與流量名稱等，不屬於節點或弧線的範圍 */
  extraRects: readonly Rect[] = [],
): Promise<string> {
  const viewport = container.querySelector<HTMLElement>('.react-flow__viewport')
  if (!viewport || nodeRects.size === 0) throw new Error('沒有可匯出的內容')

  const rects = [...nodeRects.values(), ...extraRects]
  for (const edge of edges) {
    const arc = getEdgeArc(
      nodeRects.get(edge.source)!,
      nodeRects.get(edge.target)!,
      edge.data?.bend,
      needsDeepBend(edge, edges),
    )
    if (arc) rects.push(arc.bounds)
  }
  const bounds = unionRects(rects)
  const width = Math.ceil(bounds.width + MARGIN * 2)
  const height = Math.ceil(bounds.height + MARGIN * 2)

  const image = document.createElement('canvas')
  const context = image.getContext('2d')
  if (!context) throw new Error('瀏覽器無法建立畫布')
  const font = `800 ${TITLE_SIZE}px ${getComputedStyle(container).fontFamily}`
  context.font = font
  const fullWidth = Math.max(width, Math.ceil(context.measureText(title).width + MARGIN * 2))
  const fullHeight = height + TITLE_HEIGHT
  const pixelRatio = Math.min(2, MAX_PIXELS_PER_SIDE / Math.max(fullWidth, fullHeight))

  // toCanvas 會複製當下的樣式，深色模式時要先換成淺色
  viewport.classList.add('export-light')
  try {
    const ink = getComputedStyle(viewport).color
    const diagram = await toCanvas(viewport, {
      width,
      height,
      pixelRatio,
      skipFonts: true,
      filter: (el) =>
        !el.classList?.contains('react-flow__handle') && !el.classList?.contains('width-grip'),
      style: {
        width: `${width}px`,
        height: `${height}px`,
        transform: `translate(${MARGIN - bounds.x}px, ${MARGIN - bounds.y}px)`,
      },
    })

    image.width = Math.round(fullWidth * pixelRatio)
    image.height = Math.round(fullHeight * pixelRatio)
    context.scale(pixelRatio, pixelRatio)
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, fullWidth, fullHeight)
    context.drawImage(diagram, 0, TITLE_HEIGHT, width, height)
    // 改變畫布尺寸會重設 font
    context.font = font
    context.fillStyle = ink
    context.textBaseline = 'top'
    context.fillText(title, MARGIN, MARGIN)
    return image.toDataURL('image/png')
  } finally {
    viewport.classList.remove('export-light')
  }
}
