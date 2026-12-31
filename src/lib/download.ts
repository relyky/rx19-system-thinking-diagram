export function downloadUrl(url: string, filename: string) {
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
}

export function downloadText(text: string, filename: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  downloadUrl(url, filename)
  // 立刻釋放會讓部分瀏覽器的下載中斷
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export function datedFilename(extension: string): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `系統思考圖-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}.${extension}`
}
