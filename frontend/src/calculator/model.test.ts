import { afterEach, describe, expect, it, vi } from 'vitest'
import { decimal, draftKey, fr, newRow, payload, restore, save, threshold, validate, type Result } from './model'
import { calculate, coherent, configure, getScale, httpError, isResult, isScale } from './api'
import { assemble } from './pdf'

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); localStorage.removeItem(draftKey) })
const row = { ...newRow(), grade: '12,50' }
const data = payload([row])!
const scale = { version: 'A', passingThreshold: 10, mentions: [{ min: 0, label: 'Test' }] }
const result: Result = { items: [{ ...data.items[0]!, weightedValue: '12.5000' }], totalCoefficients: '1.00',
  weightedSum: '12.5000', weightedAverage: '12.50', mention: 'Test', passingThreshold: '10.00',
  thresholdReached: true, gradingScaleVersion: 'A' }
const signal = new AbortController().signal

describe('Saisie', () => {
  it.each([['12,5','12.50'],['12.50','12.50'],['0','0.00'],[' 00020,0 ','20.00']])('normalise %s', (input, output) =>
    expect(decimal(input, 'grade')).toBe(output))
  it.each(['', ' ', '-1', '20.01', '20.000', '12,345', '1e1', 'NaN', 'Infinity', '2,', '1 2', 'abc'])('rejette %s', input =>
    expect(decimal(input, 'grade')).toBeNull())
  it.each(['0,01', '100.00', '0001'])('accepte le poids %s', input => expect(decimal(input, 'coefficient')).not.toBeNull())
  it.each(['0', '-2', '100.01','0.001'])('rejette le poids %s', input => expect(decimal(input, 'coefficient')).toBeNull())
  it('contrôle les noms et les limites de lignes', () => {
    expect(validate({ ...row, moduleName: 'é'.repeat(101) }).moduleName).toBeTruthy()
    expect(payload([])).toBeNull()
    expect(payload(Array(101).fill(row))).toBeNull()
    expect(payload(Array(100).fill(row))?.items).toHaveLength(100)
  })
  it('ne transmet que les champs du contrat', () => {
    expect(payload([row, { ...row, moduleName: ' Éthique ' }])).toEqual({ items: [
      {grade:'12.50',coefficient:'1.00'}, {moduleName:'Éthique',grade:'12.50',coefficient:'1.00'},
    ] })
  })
  it('préserve la précision à l’affichage', () => {
    expect(fr('72.0000')).toBe('72,0000')
    expect(threshold(9.995)).toBe('9,995')
    expect(threshold(10)).toBe('10,00')
  })
})
describe('Brouillon', () => {
  it('crée et restaure des lignes distinctes sur HTTP sans randomUUID', () => {
    vi.stubGlobal('crypto', {})
    const first = newRow()
    const second = newRow()
    expect(first.id).not.toBe(second.id)
    save([{ ...first, grade: '12' }, { ...second, grade: '16' }])
    const draft = restore()
    expect(draft.warning).toBeUndefined()
    expect(draft.rows.map(r => r.grade)).toEqual(['12', '16'])
    expect(new Set([...draft.rows, newRow()].map(r => r.id)).size).toBe(3)
  })
  it('ne conserve ni résultat ni identifiant', () => {
    save([{ ...row }])
    expect(localStorage.getItem(draftKey)).not.toContain(row.id)
    expect(restore().rows[0]?.grade).toBe('12,50')
    save([newRow()])
    expect(localStorage.getItem(draftKey)).toBeNull()
  })
  it.each(['{','null','{"version":2}', '{"version":1,"rows":[{}]}', '{"version":1,"rows":[]}'])('ignore %s', raw => {
    localStorage.setItem(draftKey, raw)
    expect(restore().rows[0]?.grade).toBe('')
    expect(restore().warning).toBeDefined()
  })
  it('supporte le stockage bloqué', () => {
    vi.stubGlobal('localStorage', null)
    expect(save([row])).toBe(false)
    expect(restore().rows).toHaveLength(1)
  })
})
describe('Contrats et cohérence', () => {
  it('vérifie l’ordre et les bornes du barème', () => {
    expect(isScale(scale)).toBe(true)
    expect(isScale({ ...scale, mentions: [...scale.mentions, ...scale.mentions] })).toBe(false)
    expect(isScale({ ...scale, passingThreshold: '10' })).toBe(false)
    expect(isScale({ ...scale, mentions: [] })).toBe(false)
  })
  it('refuse un calcul pour une autre saisie ou hors domaine', () => {
    expect(isResult(result, data)).toBe(true)
    expect(isResult(result, payload([{ ...row, grade: '4' }])!)).toBe(false)
    expect(isResult({ ...result, weightedAverage: '21.00' }, data)).toBe(false)
    expect(isResult({ ...result, items: [] }, data)).toBe(false)
    expect(coherent(result, { ...scale, passingThreshold: 9.999 })).toBe(false)
  })
  it('associe les erreurs ciblées uniquement', () => {
    const failure = httpError(400, {details:[{field:'items.0.grade',message:'Note invalide'}, {field:'__proto__',message:'x'}]})
    expect(failure.fields).toEqual({'items.0.grade':'Note invalide'})
    expect(httpError(429, null).message).toContain('Trop')
    expect(httpError(500, null).message).toContain('indisponible')
  })
  it('actualise une seule fois si la version change', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(Response.json(result)).mockResolvedValueOnce(Response.json(scale))
    vi.stubGlobal('fetch', fetcher)
    expect((await calculate(data, { ...scale,version:'B' }, signal)).scale).toEqual(scale)
    expect(fetcher).toHaveBeenCalledTimes(2)
  })
  it('rejette une incohérence persistante', async () => {
    const other = { ...scale,version:'B' }
    const fetcher = vi.fn().mockResolvedValueOnce(Response.json(result)).mockResolvedValueOnce(Response.json(other))
    vi.stubGlobal('fetch', fetcher)
    await expect(calculate(data, other, signal)).rejects.toThrow('incohérent')
    expect(fetcher).toHaveBeenCalledTimes(2)
  })
  it('rejette une page HTML, un barème corrompu et une configuration vide', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('<html>')).mockResolvedValueOnce(Response.json({})).mockResolvedValueOnce(Response.json({})))
    await expect(getScale(signal)).rejects.toThrow('invalide')
    await expect(getScale(signal)).rejects.toThrow('invalide')
    await expect(configure(signal)).rejects.toThrow('invalide')
  })
  it('traduit la panne et les erreurs HTTP', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(Error()).mockResolvedValueOnce(new Response(null, { status: 429 })))
    await expect(configure(signal)).rejects.toThrow('indisponible')
    await expect(getScale(signal)).rejects.toThrow('Trop')
  })
  it('produit un conteneur PDF', () => {
    const file = assemble([new Uint8Array([255,216,255,217])], 1, 1)
    expect(file.type).toBe('application/pdf')
    expect(file.size).toBeGreaterThan(500)
  })
})

it('pagine un relevé long et répète les colonnes avant le téléchargement', async () => {
  const { downloadPdf } = await import('./pdf')
  const draw = vi.fn()
  const fake = { scale:vi.fn(), fillRect:vi.fn(), fillText:draw, measureText:(s:string)=>({width:s.length*6}) }
  vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue(fake as unknown as CanvasRenderingContext2D)
  vi.spyOn(HTMLCanvasElement.prototype,'toDataURL').mockReturnValue('data:image/jpeg;base64,/9j/2Q==')
  vi.stubGlobal('URL',{ createObjectURL:()=> 'blob:test', revokeObjectURL:vi.fn() })
  const click = vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{})
  vi.useFakeTimers()
  try {
    downloadPdf({...result, items:Array.from({length:100}, (_,i)=>({ ...result.items[0]!, moduleName:i ? 'Module '+(i+1) : 'é'.repeat(100) }))})
    const strings = draw.mock.calls.map(c=>c[0])
    expect(strings.filter(x=>x==='Produit pondéré').length).toBeGreaterThan(1)
    expect(strings).toContain('Module 100')
    expect(strings.filter(x=>x.startsWith('Totaux'))).toHaveLength(1)
    expect(click).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(30000)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test')
  } finally { vi.useRealTimers() }
})
