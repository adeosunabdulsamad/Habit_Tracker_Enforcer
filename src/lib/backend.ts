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
    const candidate = error as { message?: string; code?: string; name?: string }
    if (candidate.code === 'INVALID_EMAIL_OR_PASSWORD') return 'That email and password do not match.'
    if (candidate.code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL')
      return 'An account already exists for that email. Sign in instead.'
    if (candidate.code === 'PASSWORD_TOO_SHORT') return 'That password is too short. Use at least 8 characters.'
    if (candidate.code === 'PASSWORD_TOO_LONG') return 'That password is too long. Use 128 characters or fewer.'
    if (candidate.code === 'INVALID_PASSWORD') return 'That current password is incorrect.'
    if (candidate.code === 'CREDENTIAL_ACCOUNT_NOT_FOUND')
      return 'This account does not have a password to change.'
    if (candidate.code === 'INVALID_TOKEN' || candidate.code === 'TOKEN_EXPIRED')
      return 'This reset link is invalid or has expired. Request a new one.'
    if (candidate.code === 'RESET_PASSWORD_DISABLED')
      return 'Password reset is not available right now.'
    if (candidate.code === 'INVALID_EMAIL') return 'Enter a valid email address.'
    if (candidate.code === 'SAME_PASSWORD' || candidate.code === 'same_password')
      return 'Choose a password different from your current one.'
    if (candidate.code === 'DATABASE_UNAVAILABLE')
      return 'The service is temporarily unavailable. Please try again in a moment.'
    if (candidate.code === 'over_request_rate_limit' || candidate.code === 'RATE_LIMITED')
      return 'Too many attempts. Wait a minute and try again.'
    if (candidate.name === 'AbortError') return 'The request timed out. Please try again.'
    if (candidate.message) {
      if (/failed to fetch|networkerror|network request failed|load failed|fetch failed/i.test(candidate.message)) {
        return 'Could not reach the server. Check your connection and try again.'
      }
      return candidate.message
    }
  }
  return 'Something went wrong. Please try again.'
}
