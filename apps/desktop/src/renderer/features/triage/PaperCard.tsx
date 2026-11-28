import type { ResearchQuestion } from '@strata/core'
import type { TriageCard } from '@shared/api/triage'
import { Slot } from '../../registries/slots'

const authorList = (card: TriageCard) => {
  const names = card.authors.map((a) => (a.given ? `${a.given[0]}. ${a.family}` : a.family))
  return names.length > 4 ? `${names.slice(0, 3).join(', ')} et al.` : names.join(', ')
}

interface Props {
  card: TriageCard
  rqs: readonly ResearchQuestion[]
  onToggle(rq: ResearchQuestion): void
}

/** Title, byline, abstract and the project's RQs; key N toggles the Nth question. */
export function PaperCard({ card, rqs, onToggle }: Props) {
  const meta = [authorList(card), card.year, card.venue].filter(Boolean).join(' · ')
  return (
    <article className="triage-card" aria-label={card.title}>
      <h1>{card.title}</h1>
      {meta && <p className="triage-meta">{meta}</p>}
      <Slot
        name="triage.card"
        paperId={card.id}
        title={card.title}
        text={[card.title, card.abstract].filter(Boolean).join('. ')}
      />
      <p className="triage-abstract">
        {card.abstract ??
          'No abstract was imported for this paper. Open it in the reader to judge it.'}
      </p>
      <h2 className="triage-sub">Research questions</h2>
      {rqs.length === 0 && (
        <p className="triage-meta">Add research questions in Setup to link papers here.</p>
      )}
      <ul className="triage-rqs">
        {rqs.slice(0, 9).map((rq, i) => {
          const linked = card.linked.includes(rq.id)
          const why = card.suggestions.find((s) => s.rq === rq.id)?.reason
          return (
            <li key={rq.id}>
              <button
                className="triage-rq"
                aria-pressed={linked}
                data-suggested={!linked && !!why}
                onClick={() => onToggle(rq)}
              >
                <kbd>{i + 1}</kbd>
                <span>
                  <strong>{rq.code}</strong> {rq.text}
                  {why && !linked && <em className="triage-why">Suggested: {why}</em>}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </article>
  )
}
