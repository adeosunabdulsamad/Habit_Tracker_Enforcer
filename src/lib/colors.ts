import type { HabitColor } from './types'

export const HABIT_COLORS: Record<
  HabitColor,
  { label: string; tile: string; bar: string; dot: string }
> = {
  lime: { label: 'Lime', tile: 'bg-lime/15 text-lime', bar: 'bg-lime', dot: 'bg-lime' },
  amber: { label: 'Amber', tile: 'bg-amber/15 text-amber', bar: 'bg-amber', dot: 'bg-amber' },
  sky: { label: 'Sky', tile: 'bg-sky/15 text-sky', bar: 'bg-sky', dot: 'bg-sky' },
  rose: { label: 'Rose', tile: 'bg-rose/15 text-rose', bar: 'bg-rose', dot: 'bg-rose' },
  violet: { label: 'Violet', tile: 'bg-violet/15 text-violet', bar: 'bg-violet', dot: 'bg-violet' },
  bone: { label: 'Bone', tile: 'bg-bone/10 text-bone', bar: 'bg-bone', dot: 'bg-bone' },
}

export const EMOJI_PRESETS = ['🧠', '🏃', '📚', '💪', '🧘', '💧', '🌙', '✍️', '🎸', '🥗', '🚫', '☀️']

export const PENANCES = [
  { key: '20 push-ups', emoji: '💪' },
  { key: '2-minute cold shower', emoji: '🚿' },
  { key: 'No screens for 1 hour', emoji: '📵' },
  { key: '10-minute walk outside', emoji: '🚶' },
  { key: 'Write 100 words', emoji: '✍️' },
  { key: 'Donate $5', emoji: '💸' },
  { key: 'Call someone you owe', emoji: '📞' },
  { key: 'Clean one surface', emoji: '🧽' },
]
