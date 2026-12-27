import { useState } from 'react'
import { CircleCheck, CircleHelp, CircleMinus, Download, Sigma, Scale as ScaleIcon, ListOrdered } from 'lucide-react'
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { fr, isBlank, validate, type Result } from './model'
import type { Calculator } from './useCalculator'
import { downloadPdf } from './pdf'

function Formula({ result }: { result?: Result }) {
  return <Dialog>
    <DialogTrigger asChild><Button variant="ghost" size="icon" aria-label="Comprendre le calcul"><CircleHelp/></Button></DialogTrigger>
    <DialogContent className="sm:max-w-md p-6">
      <DialogTitle>Comment lire la moyenne ?</DialogTitle>
      <DialogDescription>Chaque note est multipliée par son coefficient. Un module de coefficient 2 compte deux fois plus qu’un module de coefficient 1.</DialogDescription>
      <p className="formula">Moyenne pondérée = somme des produits (note × coefficient) / somme des coefficients.</p>
      {result && <strong>{fr(result.weightedSum)} ÷ {fr(result.totalCoefficients)} ≈ {fr(result.weightedAverage)} / 20</strong>}
      <p>La mention dépend de la moyenne arrondie au centième. Le seuil de réussite peut être différent des bornes des mentions.</p>
    </DialogContent>
  </Dialog>
}

function Status({ calc }: { calc: Calculator }) {
  const { result, rows } = calc
  if (calc.error) return <>Calcul indisponible</>
  if (calc.loading || calc.pending) return <><Spinner/>{calc.loading ? 'Chargement…' : 'Calcul en cours…'}</>
  if (calc.disabled) return <>Calcul désactivé</>
  if (result) return <>{result.thresholdReached ? <CircleCheck/> : <CircleMinus/>}
    {result.thresholdReached ? 'Seuil de réussite atteint' : 'Seuil de réussite non atteint'}</>
  if (isBlank(rows)) return <>En attente de notes</>
  const invalid = rows.some(r => Object.entries(validate(r)).some(([k]) => r[k as keyof typeof r].trim()))
  if (invalid) return <>Corrigez les valeurs saisies</>
  return <>{calc.stale ? 'Résultat à actualiser' : 'Saisie incomplète'}</>
}

export function ResultPanel({ calc }: { calc: Calculator }) {
  const { result } = calc
  const [exportError, setExportError] = useState(false)
  function generate() {
    if (!result) return
    setExportError(false)
    try { downloadPdf(result) } catch { setExportError(true) }
  }
  return <Card className="panel result" id="resultat" tabIndex={-1}>
    <section className="score" data-mention={result?.mention}>
      <div className="result-heading"><h2>{result?.mention ?? 'Moyenne pondérée'}</h2><Formula result={result}/></div>
      <div aria-live="polite" aria-atomic="true">
        <div className="gauge">
          <svg viewBox="0 0 240 124" aria-hidden="true">
            <path d="M10 115a110 110 0 0 1 220 0" fill="none" stroke="#ffffff42" strokeWidth="9" strokeLinecap="round"/>
            <path d="M10 115a110 110 0 0 1 220 0" fill="none" stroke="var(--mention-color)" pathLength="20" strokeDasharray={(result?.weightedAverage ?? 0) + ' 20'} strokeWidth="9" strokeLinecap={Number(result?.weightedAverage) ? 'round' : 'butt'}/>
          </svg>
          <div className="average"><strong>{result ? fr(result.weightedAverage) : '—'}</strong> / 20</div>
          <div className="mention">{result && 'Moyenne pondérée'}</div>
        </div>
        <div className="outcome"><Status calc={calc}/></div>
      </div>
    </section>
    <div className="summary">
      <dl>
        <div><dt><ListOrdered/>Modules</dt><dd>{calc.rows.length}</dd></div>
        <div><dt><ScaleIcon/>Somme des coefficients</dt><dd>{result ? fr(result.totalCoefficients) : '—'}</dd></div>
        <div><dt><Sigma/>Somme pondérée</dt><dd>{result ? fr(result.weightedSum) : '—'}</dd></div>
      </dl>
      <Button disabled={!result} onClick={generate} className="export"><Download/>Exporter en PDF</Button>
      {exportError && <p role="alert">Export impossible. Réessayez dans votre navigateur.</p>}
    </div>
  </Card>
}
