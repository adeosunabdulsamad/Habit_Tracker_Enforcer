import { Link } from 'react-router-dom'

export function Logo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="group flex items-center gap-3">
      <span className="grid size-10 place-items-center rounded-xl bg-lime font-mono text-sm font-bold tracking-tight text-ink transition group-hover:bg-bone">
        HE
      </span>
      <span className="leading-none">
        <span className="block font-mono text-[10px] uppercase tracking-[0.22em] text-muted">
          The tracker
        </span>
        <span className="mt-1 block font-display text-2xl leading-none text-bone">
          Habit <span className="italic">Enforcer</span>
        </span>
      </span>
    </Link>
  )
}
