import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '../lib/ui'

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  eyebrow?: string
  children: ReactNode
  wide?: boolean
}

export function Modal({ open, onClose, title, eyebrow, children, wide }: ModalProps) {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previous
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/85 backdrop-blur-sm sm:items-center sm:p-6"
      onMouseDown={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'animate-rise max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-line bg-coal p-6 shadow-2xl sm:rounded-3xl sm:p-8',
          wide ? 'sm:max-w-2xl' : 'sm:max-w-lg',
        )}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="mb-6 flex items-start justify-between gap-6">
          <div>
            {eyebrow ? (
              <p className="mb-1 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">{eyebrow}</p>
            ) : null}
            <h2 className="font-display text-3xl leading-tight text-bone">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-9 shrink-0 place-items-center rounded-full border border-line text-muted transition hover:border-bone/40 hover:text-bone"
          >
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
