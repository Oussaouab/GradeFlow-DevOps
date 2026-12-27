import { CircleAlert, RefreshCw } from 'lucide-react'
import { Header } from './components/Header'
import { Alert, AlertTitle } from './components/ui/alert'
import { Button } from './components/ui/button'
import { Modules } from './calculator/Modules'
import { ResultPanel } from './calculator/ResultPanel'
import { ScalePanel } from './calculator/ScalePanel'
import { useCalculator } from './calculator/useCalculator'

export default function App() {
  const calc = useCalculator()
  return <>
    <Header/>
    <main className="wrap" id="calculateur">
      <div className="intro">
        <div><h1>Calculateur de moyenne</h1>
          <p>Saisissez vos notes et coefficients pour obtenir votre moyenne pondérée et votre mention.</p>
        </div>
        <img width="330" height="145" src="/assets/study.svg" alt=""/>
      </div>
      {(calc.error || calc.disabled) && <Alert className="notice">
        <CircleAlert/><AlertTitle>{calc.error?.message ?? 'Le calcul ou le barème est désactivé.'}</AlertTitle>
        <Button variant="outline" onClick={calc.retry}><RefreshCw/>Réessayer</Button>
      </Alert>}
      <div className="workspace">
        {!calc.disabled && <Modules calc={calc}/>}
        {!calc.disabled && <ResultPanel calc={calc}/>}
        {calc.scale && <ScalePanel scale={calc.scale} mention={calc.result?.mention}/>}
      </div>
    </main>
    <footer><div className="wrap"><span>GradeFlow <b>·</b> DevOps II <b>·</b> Groupe 11</span><span>Calculs fournis à titre indicatif.</span></div></footer>
  </>
}
