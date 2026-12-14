import { useState } from 'react'
import { ArrowRight, Scale, ShieldCheck } from 'lucide-react'
import { Modal } from '../components/Modal'
import { PenanceForm } from '../components/PenanceForm'
import { errorMessage } from '../lib/backend'
import { formatShort, relativeDay } from '../lib/dates'
import { cn, btnGhost, cardClass, labelClass } from '../lib/ui'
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
    <div className="space-y-8">
      <header>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">The record</p>
        <h1 className="mt-2 font-display text-[clamp(2.8rem,6vw,4.5rem)] leading-[0.95] tracking-tight text-bone">
          The <span className="italic text-rose">ledger.</span>
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
          Every breach is dated, priced, and kept. Open breaches are the only thing standing between
          you and the Enforcer.
        </p>
      </header>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className={cn(cardClass, 'p-4')}>
          <p className={labelClass}>Breaches</p>
          <p className="mt-1 font-display text-3xl text-bone">{strikes.length}</p>
        </div>
        <div className={cn(cardClass, 'p-4')}>
          <p className={labelClass}>Open</p>
          <p className={cn('mt-1 font-display text-3xl', open.length > 0 ? 'text-rose' : 'text-lime')}>
            {open.length}
          </p>
        </div>
        <div className={cn(cardClass, 'p-4')}>
          <p className={labelClass}>Forfeited</p>
          <p className="mt-1 font-display text-3xl text-bone">{forfeited}</p>
        </div>
        <div className={cn(cardClass, 'p-4')}>
          <p className={labelClass}>Closed</p>
          <p className="mt-1 font-display text-3xl text-bone">{strikes.length - open.length}</p>
        </div>
      </section>

      {error ? (
        <p className="rounded-xl border border-rose/30 bg-rose/10 px-4 py-3 text-sm text-rose">{error}</p>
      ) : null}

      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl leading-none text-bone">Every entry</h2>
          <div className="flex gap-1 rounded-full border border-line p-1">
            {(['all', 'open', 'closed'] as const).map((entry) => (
              <button
                key={entry}
                type="button"
                onClick={() => setFilter(entry)}
                className={cn(
                  'rounded-full px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.14em] transition',
                  filter === entry ? 'bg-bone text-ink' : 'text-muted hover:text-bone',
                )}
              >
                {entry}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className={cn(cardClass, 'mt-4 flex flex-col items-center gap-3 p-10 text-center')}>
            <span className="grid size-12 place-items-center rounded-full bg-lime/10 text-lime">
              <ShieldCheck size={20} />
            </span>
            <p className="font-display text-2xl text-bone">
              {filter === 'open' ? 'No open breaches.' : 'A clean ledger.'}
            </p>
            <p className="max-w-sm text-sm leading-relaxed text-muted">
              {filter === 'open'
                ? 'The Enforcer is standing down. Keep it that way.'
                : 'Nothing has been missed. The record is spotless — for now.'}
            </p>
          </div>
        ) : (
          <ul className="mt-4 space-y-2">
            {filtered.map((strike) => {
              const habit = habitFor(strike)
              return (
                <li
                  key={strike.id}
                  className={cn(
                    cardClass,
                    'flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between',
                    !strike.resolved && 'border-rose/25 bg-rose/[0.03]',
                  )}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate text-lg">
                      {habit?.emoji ?? '◆'}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm text-bone">{habit?.name ?? 'Commitment'}</p>
                      <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
                        {formatShort(strike.missed_date)} · {relativeDay(strike.missed_date)} · −
                        {strike.stake} integrity
                      </p>
                      {strike.resolution_note ? (
                        <p className="mt-1.5 text-xs leading-relaxed text-muted">
                          {strike.resolution_note}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3 sm:pl-4">
                    <span
                      className={cn(
                        'rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.12em]',
                        strike.resolved
                          ? 'border-line text-muted'
                          : 'border-rose/40 bg-rose/10 text-rose',
                      )}
                    >
                      {strike.resolved ? strike.resolution ?? 'closed' : 'open'}
                    </span>
                    {!strike.resolved ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleLate(strike)}
                          disabled={lateBusy === strike.id}
                          className={btnGhost}
                        >
                          {lateBusy === strike.id ? 'Logging…' : 'Log it late'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setTarget(strike)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-bone px-4 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-ink transition hover:bg-lime"
                        >
                          Serve penance <ArrowRight size={12} />
                        </button>
                      </>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <div className={cn(cardClass, 'flex items-start gap-3 p-5')}>
        <Scale size={16} className="mt-0.5 shrink-0 text-muted" />
        <p className="text-xs leading-relaxed text-muted">
          Integrity is calculated from the record, not stored separately: +10 per fulfilled day, half
          the stake lost per planned skip, and the full stake lost per breach. Serving a penance closes
          a breach; it does not refund the points.
        </p>
      </div>

      <Modal
        open={target !== null}
        onClose={() => setTarget(null)}
        eyebrow="Clear a breach"
        title="Pay what you owe."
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
