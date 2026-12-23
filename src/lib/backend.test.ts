import { describe, expect, it } from 'vitest'
import { errorMessage } from './backend'

describe('errorMessage', () => {
  it('maps expected auth errors to friendly copy', () => {
    expect(errorMessage({ code: 'INVALID_EMAIL_OR_PASSWORD' })).toBe(
      'That email and password do not match.',
    )
    expect(errorMessage({ code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL' })).toBe(
      'An account already exists for that email. Sign in instead.',
    )
    expect(errorMessage({ code: 'PASSWORD_TOO_SHORT' })).toBe(
      'That password is too short. Use at least 8 characters.',
    )
  })

  it('maps network and availability failures to readable messages', () => {
    expect(errorMessage(new TypeError('Failed to fetch'))).toBe(
      'Could not reach the server. Check your connection and try again.',
    )
    expect(errorMessage({ code: 'DATABASE_UNAVAILABLE' })).toBe(
      'The service is temporarily unavailable. Please try again in a moment.',
    )
    expect(errorMessage({ name: 'AbortError' })).toBe('The request timed out. Please try again.')
    expect(errorMessage({ code: 'over_request_rate_limit' })).toBe(
      'Too many attempts. Wait a minute and try again.',
    )
  })

  it('keeps useful server messages and has a generic fallback', () => {
    expect(errorMessage({ message: 'A specific backend message.' })).toBe(
      'A specific backend message.',
    )
    expect(errorMessage(null)).toBe('Something went wrong. Please try again.')
    expect(errorMessage('not an object')).toBe('Something went wrong. Please try again.')
  })
})
