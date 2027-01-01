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

export function datedFilename(title: string, extension: string, now = new Date()): string {
  // Windows 不允許的字元與控制字元
  const name = title.replace(/[\\/:*?"<>|\p{Cc}]/gu, '_')
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${name}-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}.${extension}`
}
