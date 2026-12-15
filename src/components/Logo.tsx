import { Link } from 'react-router-dom'

export function Logo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="brand" aria-label="Habit Enforcer home">
      <span className="brand-mark" aria-hidden="true">HE</span>
      <span className="brand-name">Habit Enforcer</span>
    </Link>
  )
}
