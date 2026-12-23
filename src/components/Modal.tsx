import type { ReactNode } from 'react'
import { Dialog } from './Primitives'

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  eyebrow?: string
  children: ReactNode
  wide?: boolean
}

export function Modal(props: ModalProps) {
  return <Dialog {...props} />
}
