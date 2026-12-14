export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

export const cardClass = 'rounded-2xl border border-line bg-coal'

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-full bg-lime px-5 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink transition hover:bg-bone disabled:cursor-not-allowed disabled:opacity-50'

export const btnSecondary =
  'inline-flex items-center justify-center gap-2 rounded-full border border-line px-5 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-bone transition hover:border-bone/40 hover:bg-slate disabled:cursor-not-allowed disabled:opacity-50'

export const btnGhost =
  'inline-flex items-center justify-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-muted transition hover:text-bone disabled:opacity-50'

export const inputClass =
  'w-full rounded-xl border border-line bg-ink px-4 py-3 text-[15px] text-bone placeholder:text-muted/50 outline-none transition focus:border-lime/60 focus:ring-2 focus:ring-lime/15'

export const labelClass = 'font-mono text-[10px] uppercase tracking-[0.18em] text-muted'

export const chipClass =
  'inline-flex items-center gap-1.5 rounded-full border border-line px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-muted'
