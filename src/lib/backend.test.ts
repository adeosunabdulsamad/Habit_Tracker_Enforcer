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
    expect(errorMessage({ code: 'PASSWORD_TOO_LONG' })).toBe(
      'That password is too long. Use 128 characters or fewer.',
    )
  })

  it('maps password reset and change failures to readable messages', () => {
    expect(errorMessage({ code: 'INVALID_PASSWORD' })).toBe('That current password is incorrect.')
    expect(errorMessage({ code: 'CREDENTIAL_ACCOUNT_NOT_FOUND' })).toBe(
      'This account does not have a password to change.',
    )
    expect(errorMessage({ code: 'INVALID_TOKEN' })).toBe(
      'This reset link is invalid or has expired. Request a new one.',
    )
    expect(errorMessage({ code: 'TOKEN_EXPIRED' })).toBe(
      'This reset link is invalid or has expired. Request a new one.',
    )
    expect(errorMessage({ code: 'RESET_PASSWORD_DISABLED' })).toBe(
      'Password reset is not available right now.',
    )
    expect(errorMessage({ code: 'SAME_PASSWORD' })).toBe(
      'Choose a password different from your current one.',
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
