import { useState } from 'react'
import { ArrowRight, Scale, ShieldCheck } from 'lucide-react'
import { Modal } from '../components/Modal'
import { PenanceForm } from '../components/PenanceForm'
import { Badge, Button, Card, EmptyState } from '../components/Primitives'
import { HabitMark } from '../components/Marks'
import { errorMessage } from '../lib/backend'
import { formatShort, relativeDay } from '../lib/dates'
import { useApp } from '../state/AppData'
import type { Strike } from '../lib/types'

type Filter = 'all' | 'open' | 'closed'

export function LedgerPage() {
  const { strikes, habits, servePenance, logLate } = useApp()
  const [filter, setFilter] = useState<Filter>('all')
  const [target, setTarget] = useState<Strike | null>(null)
  const [lateBusy, setLateBusy] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const sorted = [...strikes].sort((a, b) => (a.missed_date < b.missed_date ? 1 : -1))
  const open = strikes.filter((strike) => !strike.resolved)
  const filtered = sorted.filter((strike) => {
    if (filter === 'open') return !strike.resolved
    if (filter === 'closed') return strike.resolved
    return true
  })
  const forfeited = strikes.reduce((sum, strike) => sum + strike.stake, 0)
  const habitFor = (strike: Strike) => habits.find((habit) => habit.id === strike.habit_id)

  const handleLate = async (strike: Strike) => {
    setError(null)
    setLateBusy(strike.id)
    try {
      await logLate(strike)
    } catch (caught) {
      setError(errorMessage(caught))
    } finally {
      setLateBusy(null)
    }
  }

  return (
    <div className="page ledger-page">
      <header className="page-header">
        <div>
          <p className="page-kicker">A record of missed days</p>
          <h1 className="page-title">Breach ledger</h1>
          <p className="page-description">
            Each entry remains on record. Close an open breach by logging the work late or serving a penance.
          </p>
        </div>
      </header>

      <section className="ledger-summary" aria-label="Breach totals">
        <div><span>Total breaches</span><strong>{strikes.length}</strong></div>
        <div className={open.length > 0 ? 'ledger-summary-open' : ''}>
          <span>Open</span><strong>{open.length}</strong>
        </div>
        <div><span>Points forfeited</span><strong>{forfeited}</strong></div>
        <div><span>Closed</span><strong>{strikes.length - open.length}</strong></div>
      </section>

      {error ? <p role="alert" className="inline-error">{error}</p> : null}

      <section className="ledger-section" aria-labelledby="ledger-list-title">
        <div className="section-heading ledger-heading">
          <div>
            <p className="section-kicker">Full history</p>
            <h2 id="ledger-list-title" className="section-title">Entries</h2>
          </div>
          <div className="ledger-filters" role="group" aria-label="Filter ledger entries">
            {(['all', 'open', 'closed'] as const).map((entry) => (
              <Button
                key={entry}
                variant={filter === entry ? 'primary' : 'secondary'}
                type="button"
                aria-pressed={filter === entry}
                onClick={() => setFilter(entry)}
              >
                {entry === 'all' ? 'All entries' : entry === 'open' ? 'Open' : 'Closed'}
              </Button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <Card className="ledger-empty">
            <EmptyState
              icon={ShieldCheck}
              title={filter === 'open' ? 'No open breaches' : 'No breaches on record'}
              description={
                filter === 'open'
                  ? 'There is nothing that needs resolving right now.'
                  : 'Scheduled commitments with no check-in will appear here.'
              }
            />
          </Card>
        ) : (
          <ul className="ledger-list">
            {filtered.map((strike) => {
              const habit = habitFor(strike)
              return (
                <Card
                  as="li"
                  key={strike.id}
                  className={strike.resolved ? 'ledger-entry' : 'ledger-entry ledger-entry-open'}
                >
                  <div className="ledger-entry-main">
                    <HabitMark value={habit?.emoji ?? ''} className="ledger-mark" />
                    <div className="ledger-entry-copy">
                      <h3>{habit?.name ?? 'Commitment'}</h3>
                      <p>
                        <time dateTime={strike.missed_date}>{formatShort(strike.missed_date)}</time>
                        <span>{relativeDay(strike.missed_date)}</span>
                        <span>{strike.stake} points forfeited</span>
                      </p>
                      {strike.resolution_note ? (
                        <p className="ledger-resolution-note">{strike.resolution_note}</p>
                      ) : null}
                    </div>
                  </div>
                  <div className="ledger-entry-actions">
                    <Badge variant={strike.resolved ? 'neutral' : 'danger'}>
                      {strike.resolved ? strike.resolution ?? 'Closed' : 'Open'}
                    </Badge>
                    {!strike.resolved ? (
                      <>
                        <Button
                          variant="secondary"
                          type="button"
                          onClick={() => handleLate(strike)}
                          disabled={lateBusy === strike.id}
                        >
                          {lateBusy === strike.id ? 'Logging…' : 'Log work late'}
                        </Button>
                        <Button variant="primary" type="button" onClick={() => setTarget(strike)}>
                          Serve penance <ArrowRight size={15} aria-hidden="true" />
                        </Button>
                      </>
                    ) : null}
                  </div>
                </Card>
              )
            })}
          </ul>
        )}
      </section>

      <Card className="ledger-method">
        <Scale size={18} aria-hidden="true" />
        <p>
          Integrity is derived from the record: on-time check-ins add 10 points, planned skips deduct
          half the stake, and breaches deduct the full stake. Resolving a breach does not restore points.
        </p>
      </Card>

      <Modal
        open={target !== null}
        onClose={() => setTarget(null)}
        eyebrow="Resolve breach"
        title="Choose a penance"
      >
        {target ? (
          <PenanceForm
            strike={target}
            habit={habitFor(target)}
            onSubmit={async (penance, note) => {
              await servePenance(target, penance, note)
              setTarget(null)
            }}
            onLogLate={async () => {
              await logLate(target)
              setTarget(null)
            }}
          />
        ) : null}
      </Modal>
    </div>
  )
}
