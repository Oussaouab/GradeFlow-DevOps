import type { Scale, Result, payload } from './model'

export class Failure extends Error {
  fields: Record<string, string>
  constructor(message: string, fields: Record<string, string> = {}) {
    super(message)
    this.fields = fields
  }
}
export const offline = 'Service indisponible. Vos saisies sont conservées.'
const invalid = 'Réponse du serveur invalide. Réessayez.'
type RecordValue = Record<string, unknown>
const object = (v: unknown): v is RecordValue => !!v && typeof v === 'object' && !Array.isArray(v)
const text = (v: unknown): v is string => typeof v === 'string' && !!v.trim()
const bound = (v: unknown) => typeof v === 'number' && v >= 0 && v <= 20
const fixed = (v: unknown, digits = 2) => text(v) && (digits === 2 ? /^\d+\.\d{2}$/ : /^\d+\.\d{4}$/).test(v) && Number.isFinite(Number(v))

export function isScale(data: unknown): data is Scale {
  if (!object(data) || !text(data.version) || !bound(data.passingThreshold)) return false
  const list = data.mentions
  return Array.isArray(list) && list.length > 0 && list.every((m, i) =>
    object(m) && text(m.label) && bound(m.min) && (i === 0 ? m.min === 0 : Number(m.min) > list[i - 1].min))
}

type RequestData = NonNullable<ReturnType<typeof payload>>
export function isResult(data: unknown, input: RequestData): data is Result {
  if (!object(data) || !Array.isArray(data.items) || data.items.length !== input.items.length) return false
  return fixed(data.weightedAverage) && bound(Number(data.weightedAverage)) &&
    fixed(data.weightedSum, 4) && fixed(data.totalCoefficients) && Number(data.totalCoefficients) > 0 &&
    text(data.mention) && text(data.gradingScaleVersion) && typeof data.thresholdReached === 'boolean' &&
    text(data.passingThreshold) && /^\d+(?:\.\d+)?(?:e-\d+)?$/.test(data.passingThreshold) &&
    bound(Number(data.passingThreshold)) && data.items.every((item, i) => {
      const original = input.items[i]!
      return object(item) && item.grade === original.grade && item.coefficient === original.coefficient &&
        item.moduleName === original.moduleName && fixed(item.weightedValue, 4)
    })
}

export function coherent(result: Result, scale: Scale) {
  return scale.version === result.gradingScaleVersion && Number(result.passingThreshold) === scale.passingThreshold &&
    scale.mentions.some(m => m.label === result.mention)
}

export function httpError(status: number, data: unknown) {
  const fields: Record<string, string> = {}
  if (status === 400 && object(data) && Array.isArray(data.details)) {
    for (const d of data.details) {
      if (object(d) && text(d.field) && /^items\.\d{1,2}\.(grade|coefficient|moduleName)$/.test(d.field) && text(d.message))
        fields[d.field] = d.message
    }
  }
  if (status === 429) return new Failure('Trop de demandes. Réessayez dans un instant.')
  if (status >= 500) return new Failure(offline)
  return new Failure(status === 400 ? 'Vérifiez les valeurs saisies.' : 'Requête refusée par le serveur.', fields)
}

async function request(path: string, signal: AbortSignal, input?: RequestData): Promise<unknown> {
  const deadline = AbortSignal.timeout(8000)
  try {
    const res = await fetch('/api/v1/' + path, {
      signal: AbortSignal.any([signal, deadline]), cache: 'no-store', credentials: 'omit',
      redirect: 'error', ...(input && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }),
    })
    const data: unknown = await res.json().catch(() => null)
    if (!res.ok) throw httpError(res.status, data)
    if (!data) throw new Failure(invalid)
    return data
  } catch (error) {
    if (deadline.aborted) throw new Failure('Délai de réponse dépassé. Réessayez.')
    throw error instanceof Failure ? error : new Failure(offline)
  }
}

export async function getScale(signal: AbortSignal) {
  const data = await request('grading-scale', signal)
  if (!isScale(data)) throw new Failure(invalid)
  return data
}

export async function configure(signal: AbortSignal) {
  const config = await request('config', signal)
  if (!object(config) || config.mode !== 'university' || !object(config.features)) throw new Failure(invalid)
  const flags = config.features
  if (typeof flags.calculator !== 'boolean' || typeof flags.gradingScale !== 'boolean') throw new Failure(invalid)
  return { calculator: flags.calculator, scale: flags.gradingScale ? await getScale(signal) : null }
}

export async function calculate(input: RequestData, scale: Scale, signal: AbortSignal) {
  const result = await request('calculator/calculate', signal, input)
  if (!isResult(result, input)) throw new Failure(invalid)
  const active = coherent(result, scale) ? scale : await getScale(signal)
  if (!coherent(result, active)) throw new Failure('Barème incohérent. Actualisez les données avant de poursuivre.')
  return { result, scale: active }
}
