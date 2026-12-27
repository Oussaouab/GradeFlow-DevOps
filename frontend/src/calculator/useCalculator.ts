import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { calculate, configure, type Failure } from './api'
import { limit, newRow, payload, restore, save, type Row, type Field, type Result, type Scale } from './model'

type Config = Awaited<ReturnType<typeof configure>>
type Snapshot = { source: Row[]; result?: Result; error?: Failure }

export function useCalculator() {
  const [draft] = useState(restore)
  const [rows, setRows] = useState(draft.rows)
  const latest = useRef(draft.rows)
  const [warning, setWarning] = useState(draft.warning)
  const [attempt, setAttempt] = useState(0)
  const [config, setConfig] = useState<Config>()
  const [scale, setScale] = useState<Scale | null>(null)
  const [failure, setFailure] = useState<Failure>()
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const input = useMemo(() => payload(rows), [rows])
  const activeScale = useRef<Scale | null>(null)
  const current = snapshot?.source === rows ? snapshot : undefined

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    configure(signal).then(data => {
      if (signal.aborted) return
      activeScale.current = data.scale
      setScale(data.scale)
      setConfig(data)
    }).catch(error => { if (!signal.aborted) setFailure(error) })
    return () => controller.abort()
  }, [attempt])

  useEffect(() => {
    const previous = activeScale.current
    if (!input || !config?.calculator || !previous) return
    const controller = new AbortController()
    const { signal } = controller
    const timer = window.setTimeout(async () => {
      try {
        const data = await calculate(input, previous, signal)
        if (signal.aborted) return
        activeScale.current = data.scale
        setScale(data.scale)
        setSnapshot({ source: rows, result: data.result })
      } catch (error) {
        if (!signal.aborted) setSnapshot({ source: rows, error: error as Failure })
      }
    }, 380)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [rows, input, config])

  function retry() {
    setFailure(undefined)
    setConfig(undefined)
    setSnapshot(undefined)
    setScale(null)
    setAttempt(n => n + 1)
  }
  const replace = useCallback((next: Row[]) => {
    setWarning(save(next) ? undefined : 'Stockage local indisponible. Les changements ne sont pas sauvegardés.')
    latest.current = next
    setRows(next)
  }, [])
  const edit = useCallback((id: string, field: Field, value: string) =>
    replace(latest.current.map(r => r.id === id ? { ...r, [field]: value } : r)), [replace])
  const focus = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.focus())
  function add() {
    if (rows.length >= limit) return
    const row = newRow()
    replace([...rows, row])
    focus(row.id + '-moduleName')
  }
  const remove = useCallback((index: number) => {
    const rows = latest.current
    if (rows.length < 2) return
    const next = rows.filter((_, i) => i !== index)
    replace(next)
    focus((next[index] ?? next[index - 1])!.id + '-moduleName')
  }, [replace])
  function reset() {
    replace([newRow()])
    setSnapshot(undefined)
  }
  const disabled = !!config && (!config.calculator || !config.scale)
  return {
    rows, edit, add, remove, reset, warning, scale, disabled, retry,
    loading: !config && !failure,
    error: failure ?? current?.error, result: current?.result,
    pending: !!input && !!config && !disabled && !current,
    stale: !!snapshot?.result && !current,
  }
}
export type Calculator = ReturnType<typeof useCalculator>
