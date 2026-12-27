import { fr, type Result } from './model'

// Chaque page est une image JPEG locale. Aucune saisie ne devient une instruction PDF.
export function assemble(pages: Uint8Array[], width: number, height: number) {
  const encoder = new TextEncoder()
  const chunks: BlobPart[] = []
  const offsets: number[] = []
  let size = 0
  function add(value: string | Uint8Array) {
    const bytes = typeof value === 'string' ? encoder.encode(value) : value
    chunks.push(new Uint8Array(bytes))
    size += bytes.length
  }
  function begin() {
    offsets.push(size)
    add(offsets.length + ' 0 obj\n')
  }
  add('%PDF-1.4\n%éééé\n')
  begin()
  add('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')
  begin()
  add('<< /Type /Pages /Count ' + pages.length + ' /Kids [' +
    pages.map((_, i) => (3 + i * 3) + ' 0 R').join(' ') + '] >>\nendobj\n')
  pages.forEach((page, i) => {
    const id = 3 + i * 3
    begin()
    add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Sheet ' +
      (id + 2) + ' 0 R >> >> /Contents ' + (id + 1) + ' 0 R >>\nendobj\n')
    const draw = 'q 595.28 0 0 841.89 0 0 cm /Sheet Do Q'
    begin()
    add('<< /Length ' + draw.length + ' >>\nstream\n' + draw + '\nendstream\nendobj\n')
    begin()
    add('<< /Type /XObject /Subtype /Image /Width ' + width + ' /Height ' + height +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + page.length + ' >>\nstream\n')
    add(page)
    add('\nendstream\nendobj\n')
  })
  const start = size
  const count = offsets.length + 1
  add('xref\n0 ' + count + '\n0000000000 65535 f \n')
  for (const offset of offsets) add(String(offset).padStart(10, '0') + ' 00000 n \n')
  add('trailer\n<< /Size ' + count + ' /Root 1 0 R >>\nstartxref\n' + start + '\n%%EOF\n')
  return new Blob(chunks, { type: 'application/pdf' })
}

function render(result: Result, date: Date) {
  const canvas = document.createElement('canvas')
  canvas.width = 1785
  canvas.height = 2526
  const ctx = canvas.getContext('2d')!
  ctx.scale(3, 3)
  const pages: Uint8Array[] = []
  const ink = '#10213b'
  const blue = '#225cd9'
  const slate = '#475569'
  function box(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  function text(value: string, x: number, y: number, size = 10, bold = false, color = ink, right = false, max = 510) {
    ctx.font = (bold ? '650 ' : '450 ') + size + 'px "Inter Variable",sans-serif'
    ctx.textAlign = right ? 'right' : 'left'
    ctx.fillStyle = color
    ctx.fillText(value, x, y, max)
  }
  let y = 0
  function header(first: boolean) {
    box(0, 0, 595, 842, 'white')
    const icon = document.querySelector<HTMLImageElement>('.brand img')
    if (icon?.naturalWidth) ctx.drawImage(icon, 38, 31, 24, 24)
    text('GradeFlow', 69, 49, 16, true)
    text('Généré le ' + date.toLocaleDateString('fr-FR'), 557, 48, 10, false, slate, true)
    text('Relevé de moyenne pondérée', 38, 91, 21, true)
    y = 112
    if (first) {
      box(38, y, 519, 96, '#edf4ff')
      text(fr(result.weightedAverage) + ' / 20', 52, y + 37, 23, true, blue)
      text(result.mention, 52, y + 61, 12, true, ink, false, 184)
      text('Barème ' + result.gradingScaleVersion, 52, y + 79, 9, false, slate, false, 184)
      text('Seuil de réussite  ' + fr(result.passingThreshold) + ' / 20', 255, y + 37, 11, false, slate, false, 285)
      text(result.thresholdReached ? 'Seuil de réussite atteint' : 'Seuil de réussite non atteint', 255, y + 61, 11, true)
      y += 116
    }
    box(38, y, 519, 29, ink)
    for (const [i, title] of ['Module', 'Note / 20', 'Coefficient', 'Produit pondéré'].entries())
      text(title, [49, 335, 425, 545][i]!, y + 19, 9, true, 'white', i > 0)
    y += 29
  }
  function finish() {
    box(38, 784, 519, 1, '#dce4f0')
    text('Document indicatif, sans valeur de relevé officiel.', 38, 805, 9, false, slate)
    text('Page ' + (pages.length + 1), 557, 805, 9, true, ink, true)
    const binary = atob(canvas.toDataURL('image/jpeg', 0.93).split(',')[1]!)
    pages.push(Uint8Array.from(binary, c => c.charCodeAt(0)))
  }
  header(true)
  result.items.forEach((row, index) => {
    const lines = ['']
    ctx.font = '450 10px "Inter Variable",sans-serif'
    for (const char of row.moduleName || 'Module ' + (index + 1)) {
      const line = lines.at(-1)! + char
      if (ctx.measureText(line).width > 208) lines.push(char)
      else lines[lines.length - 1] = line
    }
    const h = 15 + lines.length * 13
    if (y + h + (index === result.items.length - 1 ? 40 : 0) > 770) { finish(); header(false) }
    if (index % 2) box(38, y, 519, h, '#f5f8fc')
    lines.forEach((line, i) => text(line, 49, y + 18 + 13 * i))
    text(fr(row.grade), 335, y + 18, 10, false, ink, true)
    text(fr(row.coefficient), 425, y + 18, 10, false, ink, true)
    text(fr(row.weightedValue), 545, y + 18, 10, true, ink, true)
    y += h
  })
  box(38, y, 519, 34, '#edf4ff')
  text('Totaux · ' + result.items.length + ' module(s)', 49, y + 21, 10, true)
  text(fr(result.totalCoefficients), 425, y + 21, 10, true, blue, true)
  text(fr(result.weightedSum), 545, y + 21, 10, true, blue, true)
  finish()
  return assemble(pages, canvas.width, canvas.height)
}

export function downloadPdf(result: Result) {
  const date = new Date()
  const link = document.createElement('a')
  const url = URL.createObjectURL(render(result, date))
  link.href = url
  link.download = 'GradeFlow-calcul-' + date.toLocaleDateString('sv-SE') + '.pdf'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
