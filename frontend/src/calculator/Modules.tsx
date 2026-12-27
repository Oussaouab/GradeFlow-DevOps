import { memo, useState } from 'react'
import { Layers3, Plus, RotateCcw, Trash2, HardDrive, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction, AlertDialogHeader } from '@/components/ui/alert-dialog'
import { fr, isBlank, limit, validate, type Row, type Field } from './model'
import type { Calculator } from './useCalculator'

function Reset({ reset }: Pick<Calculator, 'reset'>) {
  return <AlertDialog>
    <AlertDialogTrigger asChild><Button variant="ghost" className="reset"><RotateCcw/>Réinitialiser</Button></AlertDialogTrigger>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Réinitialiser le calculateur ?</AlertDialogTitle>
        <AlertDialogDescription>Les modules, les notes et le brouillon de cet appareil seront effacés. Votre thème sera conservé.</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Annuler</AlertDialogCancel>
        <AlertDialogAction onClick={reset} className="confirm">Tout effacer</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
}

const labels = { moduleName: 'Module', grade: 'Note', coefficient: 'Coefficient' }
type LineProps = Pick<Calculator, 'edit' | 'remove' | 'error'> & {
  row: Row; index: number; single: boolean; product?: string
}
const ModuleLine = memo(function ModuleLine({ row, index, edit, remove, error: failure, single, product }: LineProps) {
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({})
  const errors = validate(row)
  function field(key: Field, placeholder: string) {
    const id = row.id + '-' + key
    const raw = row[key]
    const error = failure?.fields['items.' + index + '.' + key] ??
      (touched[key] || (raw && !/[.,]$/.test(raw)) ? errors[key] : undefined)
    return <div className={'field ' + key}>
      <Label htmlFor={id}>{labels[key]}<span className="sr-only"> {index + 1}</span>
        {key === 'moduleName' && <small>facultatif</small>}
      </Label>
      <div className="control"><Input id={id} value={raw} placeholder={placeholder} autoComplete="off"
        required={key !== 'moduleName'} inputMode={key === 'moduleName' ? 'text' : 'decimal'}
        aria-invalid={!!error} aria-describedby={error ? id + '-err' : undefined}
        onBlur={() => setTouched(prev => ({ ...prev, [key]: true }))}
        onChange={e => edit(row.id, key, e.target.value)}/>
        {key === 'grade' && <span>/ 20</span>}
      </div>
      {error && <small className="err" id={id + '-err'}>{error}</small>}
    </div>
  }
  return <div className="line" role="group" aria-label={'Module ' + (index + 1)}>
    <span className="number">{index + 1}</span>
    {field('moduleName', 'Module ' + (index + 1))}
    {field('grade', '0,00')}
    {field('coefficient', '1')}
    <div className={product ? "product available" : "product"}><span>Produit</span>{product ? fr(product) : '—'}</div>
    <Button variant="ghost" size="icon" className="delete" aria-label={'Supprimer le module ' + (index + 1)}
      disabled={single} onClick={() => remove(index)}><Trash2/></Button>
  </div>
})

export function Modules({ calc }: { calc: Calculator }) {
  return <Card className="panel editor">
    <div className="panel-heading">
      <h2><Layers3/>Mes modules <span className="count">{calc.rows.length}</span></h2>
      <Reset reset={calc.reset}/>
    </div>
    <div className="lines">
      {calc.rows.map((row, index) => <ModuleLine key={row.id} row={row} index={index}
        single={calc.rows.length === 1} edit={calc.edit} remove={calc.remove} error={calc.error}
        product={calc.result?.items[index]?.weightedValue}/>)}
    </div>
    <div className="add-area">
      <Button variant="outline" onClick={calc.add} className="add" disabled={calc.rows.length >= limit}>
        <Plus/>{calc.rows.length >= limit ? 'Limite de 100 modules atteinte' : 'Ajouter un module'}
      </Button>
      {calc.rows.length > 6 && <a href="#resultat">Voir le résultat ↓</a>}
    </div>
    <p className="storage">{calc.warning ? <><TriangleAlert/>{calc.warning}</> :
      <><HardDrive/>{isBlank(calc.rows) ? 'Sauvegarde automatique sur cet appareil' : 'Brouillon enregistré sur cet appareil'}</>}</p>
  </Card>
}
