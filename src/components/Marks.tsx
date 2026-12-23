import {
  Ban,
  BookOpen,
  Brain,
  Dumbbell,
  Droplets,
  Footprints,
  Flower2,
  Guitar,
  HandCoins,
  Moon,
  PenLine,
  Phone,
  Salad,
  ShowerHead,
  Smartphone,
  Sparkles,
  Sun,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '../lib/ui'

const HABIT_MARKS: Record<string, LucideIcon> = {
  '🧠': Brain,
  '🏃': Footprints,
  '📚': BookOpen,
  '💪': Dumbbell,
  '🧘': Flower2,
  '💧': Droplets,
  '🌙': Moon,
  '✍️': PenLine,
  '🎸': Guitar,
  '🥗': Salad,
  '🚫': Ban,
  '☀️': Sun,
}

const HABIT_MARK_NAMES: Record<string, string> = {
  '🧠': 'Focus',
  '🏃': 'Movement',
  '📚': 'Reading',
  '💪': 'Strength',
  '🧘': 'Mindfulness',
  '💧': 'Hydration',
  '🌙': 'Sleep',
  '✍️': 'Writing',
  '🎸': 'Music',
  '🥗': 'Nutrition',
  '🚫': 'Screen limit',
  '☀️': 'Morning',
}

const PENANCE_MARKS: Record<string, LucideIcon> = {
  '20 push-ups': Dumbbell,
  '2-minute cold shower': ShowerHead,
  'No screens for 1 hour': Smartphone,
  '10-minute walk outside': Footprints,
  'Write 100 words': PenLine,
  'Donate $5': HandCoins,
  'Call someone you owe': Phone,
  'Clean one surface': Sparkles,
}

export function HabitMark({
  value,
  className,
}: {
  value: string
  className?: string
}) {
  const Icon = HABIT_MARKS[value] ?? Sparkles
  return (
    <span aria-hidden="true" className={cn('ui-mark', className)}>
      <Icon size={20} strokeWidth={1.8} />
    </span>
  )
}

export function habitMarkName(value: string) {
  return HABIT_MARK_NAMES[value] ?? 'General habit'
}

export function PenanceMark({
  value,
  className,
}: {
  value: string
  className?: string
}) {
  const Icon = PENANCE_MARKS[value] ?? Sparkles
  return (
    <span aria-hidden="true" className={cn('ui-mark', className)}>
      <Icon size={18} strokeWidth={1.8} />
    </span>
  )
}
