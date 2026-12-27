import { BookOpen, Target } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { fr, threshold, type Scale } from './model'

export function ScalePanel({ scale, mention }: { scale: Scale; mention?: string }) {
  return <Card className="panel scale" id="bareme" tabIndex={-1}>
    <div className="panel-heading">
      <h2><BookOpen/>Barème des mentions</h2>
    </div>
    <ol>
      {scale.mentions.map((rule, i) => {
        const next = scale.mentions[i + 1]
        return <li key={rule.min} data-mention={rule.label} className={rule.label === mention ? 'matched' : ''}>
          <span className="marker" aria-hidden="true"/>
          <div><strong>{rule.label}</strong>
            <div className="interval">{fr(rule.min)} {next ? 'à < ' + fr(next.min) : 'à 20'}</div>
          </div>
        </li>
      })}
    </ol>
    <Accordion type="single" collapsible>
      <AccordionItem value="threshold">
        <AccordionTrigger className="threshold"><Target/>Seuil de réussite <strong>{threshold(scale.passingThreshold)} / 20</strong></AccordionTrigger>
        <AccordionContent>Une moyenne égale au seuil de réussite suffit pour l’atteindre. Chaque mention inclut sa borne basse et exclut la suivante. La dernière inclut 20.</AccordionContent>
      </AccordionItem>
    </Accordion>
  </Card>
}
