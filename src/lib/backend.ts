import { createClient } from '@aws-amplifygen3/backend-client-js'

let client: ReturnType<typeof createClient> | undefined

/**
 * One browser client for auth and data. The URL and publishable key are inlined
 * at build time by `vite.config.ts` from the variables `aws amplifygen3 local run`
 * and every deployment set. Never put anything privileged here.
 */
export function backend() {
  if (!client) {
    const url = import.meta.env.AMPLIFY_BACKEND_URL
    const key = import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
    if (!url || !key) {
      throw new Error(
        'Backend is not configured. Start the app with `aws amplifygen3 local run` or deploy it.',
      )
    }
    client = createClient(url, key)
  }
  return client
}

export interface AppUser {
  id: string
  email?: string
  name?: string
}

export function errorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    const candidate = error as { message?: string; code?: string }
    if (candidate.code === 'INVALID_EMAIL_OR_PASSWORD') return 'That email and password do not match.'
    if (candidate.code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL')
      return 'An account already exists for that email. Sign in instead.'
    if (candidate.code === 'PASSWORD_TOO_SHORT') return 'That password is too short. Use at least 8 characters.'
    if (candidate.code === 'INVALID_EMAIL') return 'Enter a valid email address.'
    if (candidate.message) return candidate.message
  }
  return 'Something went wrong. Please try again.'
}
