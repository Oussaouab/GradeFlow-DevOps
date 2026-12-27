export type Entry = { moduleName: string; grade: string; coefficient: string }
export type Row = Entry & { id: string }
export type Field = keyof Entry
export type Errors = Partial<Record<Field, string>>
export type Scale = { version: string; passingThreshold: number; mentions: { min: number; label: string }[] }
export type Result = {
  items: (Omit<Entry, 'moduleName'> & { moduleName?: string; weightedValue: string })[]
  weightedAverage: string
  weightedSum: string
  totalCoefficients: string
  gradingScaleVersion: string
  passingThreshold: string
  thresholdReached: boolean
  mention: string
}

export const draftKey = 'gradeflow.draft'
export const limit = 100
// Identifiants de rendu limités à cette page, y compris sur HTTP sans randomUUID.
let rowSequence = 0
const nextRowId = () => `module-${++rowSequence}`
export const newRow = (): Row => ({ id: nextRowId(), moduleName: '', grade: '', coefficient: '1' })
export const fr = (value: string | number) => String(value).replace('.', ',')
export function threshold(value: number) {
  const raw = String(value)
  if (raw.includes('e')) return fr(raw)
  const [whole, fraction = ''] = raw.split('.')
  return whole + ',' + fraction.padEnd(2, '0')
}

export function decimal(raw: string, field: 'grade' | 'coefficient') {
  const value = raw.trim().replace(',', '.')
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) return null
  const n = Number(value)
  if (field === 'grade' ? n < 0 || n > 20 : n < 0.01 || n > 100) return null
  return n.toFixed(2)
}

export function validate(row: Entry): Errors {
  const errors: Errors = {}
  if (Array.from(row.moduleName).length > 100) errors.moduleName = '100 caractères maximum.'
  for (const key of ['grade', 'coefficient'] as const) {
    if (decimal(row[key], key) !== null) continue
    errors[key] = !row[key].trim() ? 'Champ requis.' :
      /[.,]\d{3}/.test(row[key]) ? 'Deux décimales maximum.' :
      key === 'grade' ? 'De 0 à 20.' : 'De 0,01 à 100.'
  }
  return errors
}

export function payload(rows: Entry[]) {
  if (!rows.length || rows.length > limit || rows.some(r => Object.keys(validate(r)).length)) return null
  return { items: rows.map(r => ({
    ...(r.moduleName.trim() ? { moduleName: r.moduleName.trim() } : {}),
    grade: decimal(r.grade, 'grade')!, coefficient: decimal(r.coefficient, 'coefficient')!,
  })) }
}

export function isBlank(rows: Entry[]) {
  const r = rows[0]
  return rows.length === 1 && r?.grade === '' && !r.moduleName && r.coefficient === '1'
}

export function restore(): { rows: Row[]; warning?: string } {
  try {
    const raw = localStorage.getItem(draftKey)
    if (!raw) return { rows: [newRow()] }
    const data = JSON.parse(raw)
    // Les chaînes incomplètes restent éditables. Seules les lignes validées partent vers l’API.
    if (data?.version === 1 && Array.isArray(data.rows) && data.rows.length >= 1 && data.rows.length <= limit &&
      data.rows.every((r: Entry) => r && [r.moduleName, r.grade, r.coefficient].every(v =>
        typeof v === 'string' && v.length <= 512 && !/[\r\n]/.test(v)))) {
      return { rows: data.rows.map(({ moduleName, grade, coefficient }: Entry) =>
        ({ id: nextRowId(), moduleName, grade, coefficient })) }
    }
  } catch { /* Stockage interdit ou contenu illisible. */ }
  return { rows: [newRow()], warning: 'Brouillon indisponible ou incompatible.' }
}

export function save(rows: Entry[]) {
  try {
    if (isBlank(rows)) localStorage.removeItem(draftKey)
    else localStorage.setItem(draftKey, JSON.stringify({
      version: 1, rows: rows.map(({ moduleName, grade, coefficient }) => ({ moduleName, grade, coefficient })),
    }))
    return true
  } catch { return false }
}
