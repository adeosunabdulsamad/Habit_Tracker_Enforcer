import {
  buildHabitEvent,
  DEFAULT_GOOGLE_CALENDAR_ID,
  GOOGLE_CALENDAR_SCOPE,
  habitEventId,
  localTimeZone,
  type GoogleCalendarEvent,
} from './calendarEvent'
import type { Habit } from './types'

// Standard Google endpoints. No API keys, client IDs, or secrets live here:
// the OAuth client ID comes from import.meta.env.VITE_GOOGLE_CLIENT_ID.
const GOOGLE_IDENTITY_SCRIPT_SRC = 'https://accounts.google.com/gsi/client'
const GOOGLE_IDENTITY_SCRIPT_ID = 'google-identity-services-client'
const GOOGLE_CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3'
const GOOGLE_OAUTH_REVOKE_ENDPOINT = 'https://oauth2.googleapis.com/revoke'

const TOKEN_EXPIRY_SKEW_MS = 30_000
const GIS_LOAD_TIMEOUT_MS = 15_000
const API_TIMEOUT_MS = 20_000
const REVOKE_TIMEOUT_MS = 10_000

export { DEFAULT_GOOGLE_CALENDAR_ID, GOOGLE_CALENDAR_SCOPE, localTimeZone }
export type { GoogleCalendarEvent }

export type GoogleCalendarConnectionStatus = 'disconnected' | 'connected' | 'expired'

export type GoogleCalendarAuthErrorCode =
  | 'not_configured'
  | 'not_connected'
  | 'expired'
  | 'cancelled'
  | 'popup_failed'
  | 'load_failed'
  | 'denied'
  | 'scope'

export class GoogleCalendarAuthError extends Error {
  readonly code: GoogleCalendarAuthErrorCode

  constructor(code: GoogleCalendarAuthErrorCode, message: string) {
    super(message)
    this.name = 'GoogleCalendarAuthError'
    this.code = code
  }
}

export class GoogleCalendarApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'GoogleCalendarApiError'
    this.status = status
  }
}

interface GoogleTokenResponse {
  access_token?: string
  expires_in?: number | string
  scope?: string
  token_type?: string
  error?: string
  error_description?: string
}

interface GoogleTokenClient {
  requestAccessToken(overrideConfig?: { prompt?: string }): void
}

interface GoogleOAuth2Client {
  initTokenClient(config: {
    client_id: string
    scope: string
    callback: (response: GoogleTokenResponse) => void
    error_callback?: (error: { type?: string; message?: string }) => void
  }): GoogleTokenClient
  revoke(
    token: string,
    done: (response: { successful?: boolean; error?: string; error_description?: string }) => void,
  ): void
}

interface GoogleIdentityGlobal {
  accounts?: {
    oauth2?: GoogleOAuth2Client
  }
}

declare global {
  interface Window {
    google?: GoogleIdentityGlobal
  }
}

/** Access tokens live only in this module's memory, never in web storage or the database. */
let tokenSession: { accessToken: string; expiresAt: number; scope: string } | null = null
let gisLoadPromise: Promise<void> | null = null
let connectPromise: Promise<void> | null = null

function googleClientId(): string {
  return String(import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '').trim()
}

export function isGoogleCalendarConfigured(): boolean {
  return googleClientId().length > 0
}

export function googleCalendarConnectionStatus(): GoogleCalendarConnectionStatus {
  if (!tokenSession) return 'disconnected'
  return Date.now() >= tokenSession.expiresAt - TOKEN_EXPIRY_SKEW_MS ? 'expired' : 'connected'
}

/** Drops the in-memory token without calling Google. Used when auth signs out. */
export function clearGoogleCalendarSession(): void {
  tokenSession = null
}

function markTokenExpired(): void {
  if (tokenSession) tokenSession = { ...tokenSession, expiresAt: 0 }
}

function requireAccessToken(): string {
  if (!tokenSession) {
    throw new GoogleCalendarAuthError(
      'not_connected',
      'Connect Google Calendar before syncing events.',
    )
  }
  if (Date.now() >= tokenSession.expiresAt - TOKEN_EXPIRY_SKEW_MS) {
    throw new GoogleCalendarAuthError(
      'expired',
      'Google Calendar session expired. Reconnect to continue syncing.',
    )
  }
  return tokenSession.accessToken
}

function loadGoogleIdentityServices(): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(
      new GoogleCalendarAuthError(
        'load_failed',
        'Google Calendar sign-in is only available in the browser.',
      ),
    )
  }
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  if (gisLoadPromise) return gisLoadPromise

  gisLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[data-google-identity-services="true"]`,
    )
    const script = existing ?? document.createElement('script')
    let settled = false

    const finish = (error?: Error) => {
      if (settled) return
      settled = true
      window.clearTimeout(timeoutId)
      if (error) {
        gisLoadPromise = null
        if (!existing) script.remove()
        reject(error)
      } else {
        resolve()
      }
    }

    const timeoutId = window.setTimeout(() => {
      finish(
        new GoogleCalendarAuthError(
          'load_failed',
          'Google sign-in took too long to load. Check your connection and try again.',
        ),
      )
    }, GIS_LOAD_TIMEOUT_MS)

    script.addEventListener('load', () => {
      if (window.google?.accounts?.oauth2) {
        finish()
      } else {
        finish(
          new GoogleCalendarAuthError(
            'load_failed',
            'Google sign-in loaded but is unavailable. Reload the page and try again.',
          ),
        )
      }
    })
    script.addEventListener('error', () => {
      finish(
        new GoogleCalendarAuthError(
          'load_failed',
          'Could not load Google sign-in. Check your connection or content blocker and try again.',
        ),
      )
    })

    if (!existing) {
      script.id = GOOGLE_IDENTITY_SCRIPT_ID
      script.src = GOOGLE_IDENTITY_SCRIPT_SRC
      script.async = true
      script.defer = true
      script.dataset.googleIdentityServices = 'true'
      document.head.appendChild(script)
    }
  })
  return gisLoadPromise
}

/**
 * Warm up the Google Identity Services script so the Connect click can open
 * its popup inside the user gesture instead of waiting on a script fetch.
 */
export function preloadGoogleIdentityServices(): void {
  if (typeof window === 'undefined' || !isGoogleCalendarConfigured()) return
  if (window.google?.accounts?.oauth2) return
  void loadGoogleIdentityServices().catch(() => undefined)
}

function oauthError(error: string, description?: string): GoogleCalendarAuthError {
  if (error === 'access_denied') {
    return new GoogleCalendarAuthError(
      'denied',
      'Google Calendar access was denied. Grant calendar permission to connect.',
    )
  }
  if (error === 'popup_closed') {
    return new GoogleCalendarAuthError('cancelled', 'Google Calendar connection was cancelled.')
  }
  return new GoogleCalendarAuthError(
    'denied',
    description || 'Google did not complete the sign-in request. Please try again.',
  )
}

/**
 * Opens the Google Identity Services token popup and stores the access token in
 * memory. Requests only the calendar.events scope.
 */
export async function connectGoogleCalendar(): Promise<void> {
  const clientId = googleClientId()
  if (!clientId) {
    throw new GoogleCalendarAuthError(
      'not_configured',
      'Google Calendar is not configured. Set VITE_GOOGLE_CLIENT_ID and rebuild the app.',
    )
  }
  if (connectPromise) return connectPromise

  const attempt = (async () => {
    if (!window.google?.accounts?.oauth2) await loadGoogleIdentityServices()
    const oauth2 = window.google?.accounts?.oauth2
    if (!oauth2) {
      throw new GoogleCalendarAuthError(
        'load_failed',
        'Google sign-in is unavailable right now. Reload the page and try again.',
      )
    }

    const response = await new Promise<GoogleTokenResponse>((resolve, reject) => {
      let settled = false
      const settle = (fn: () => void) => {
        if (settled) return
        settled = true
        fn()
      }
      try {
        const tokenClient = oauth2.initTokenClient({
          client_id: clientId,
          scope: GOOGLE_CALENDAR_SCOPE,
          callback: (tokenResponse) => {
            settle(() => {
              if (tokenResponse.error) {
                reject(oauthError(tokenResponse.error, tokenResponse.error_description))
              } else {
                resolve(tokenResponse)
              }
            })
          },
          error_callback: (error) => {
            settle(() => {
              if (error?.type === 'popup_closed') {
                reject(new GoogleCalendarAuthError('cancelled', 'Google Calendar connection was cancelled.'))
              } else if (error?.type === 'popup_failed_to_open') {
                reject(
                  new GoogleCalendarAuthError(
                    'popup_failed',
                    'The Google sign-in popup could not open. Allow popups for this site and try again.',
                  ),
                )
              } else {
                reject(
                  new GoogleCalendarAuthError(
                    'denied',
                    error?.message || 'Google sign-in was not completed. Please try again.',
                  ),
                )
              }
            })
          },
        })
        tokenClient.requestAccessToken()
      } catch (caught) {
        settle(() => {
          reject(
            caught instanceof Error
              ? caught
              : new GoogleCalendarAuthError('denied', 'Google sign-in could not start. Please try again.'),
          )
        })
      }
    })

    if (!response.access_token) {
      throw new GoogleCalendarAuthError(
        'denied',
        'Google did not return an access token. Please try again.',
      )
    }

    const grantedScopes = response.scope?.split(/\s+/).filter(Boolean) ?? []
    if (grantedScopes.length > 0 && !grantedScopes.includes(GOOGLE_CALENDAR_SCOPE)) {
      throw new GoogleCalendarAuthError(
        'scope',
        'Google Calendar permission was not granted. Reconnect and allow calendar access.',
      )
    }

    const expiresInSeconds = Number(response.expires_in)
    const lifetimeMs =
      Number.isFinite(expiresInSeconds) && expiresInSeconds > 0
        ? expiresInSeconds * 1000
        : 3_600_000

    tokenSession = {
      accessToken: response.access_token,
      expiresAt: Date.now() + lifetimeMs,
      scope: response.scope ?? GOOGLE_CALENDAR_SCOPE,
    }
  })()

  connectPromise = attempt
  try {
    await attempt
  } finally {
    if (connectPromise === attempt) connectPromise = null
  }
}

/** Clears the in-memory token and asks Google to revoke it. */
export async function disconnectGoogleCalendar(): Promise<void> {
  const session = tokenSession
  tokenSession = null
  if (!session) return

  try {
    await revokeGoogleToken(session.accessToken)
  } catch {
    throw new GoogleCalendarApiError(
      0,
      'Google Calendar was disconnected, but Google could not confirm token revocation. You can revoke access from your Google Account security settings.',
    )
  }
}

async function revokeGoogleToken(token: string): Promise<void> {
  try {
    await loadGoogleIdentityServices()
    const oauth2 = window.google?.accounts?.oauth2
    if (oauth2?.revoke) {
      const result = await new Promise<{ successful?: boolean; error?: string }>((resolve, reject) => {
        let settled = false
        const timer = window.setTimeout(() => {
          if (settled) return
          settled = true
          reject(new Error('Revoke timed out.'))
        }, REVOKE_TIMEOUT_MS)
        try {
          oauth2.revoke(token, (response) => {
            if (settled) return
            settled = true
            window.clearTimeout(timer)
            if (response?.error) reject(new Error(response.error))
            else resolve(response ?? {})
          })
        } catch (caught) {
          if (settled) return
          settled = true
          window.clearTimeout(timer)
          reject(caught)
        }
      }).catch(() => ({ successful: false }) as { successful?: boolean })
      if (result.successful !== false) return
    }
  } catch {
    // Fall through to the RFC 7009 revoke endpoint.
  }

  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), REVOKE_TIMEOUT_MS)
  try {
    const response = await fetch(GOOGLE_OAUTH_REVOKE_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token }).toString(),
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`Revoke failed with ${response.status}.`)
  } catch (caught) {
    if (caught instanceof Error && caught.name === 'AbortError') {
      throw new Error('Revoke timed out.')
    }
    throw caught
  } finally {
    window.clearTimeout(timer)
  }
}

function calendarPath(calendarId: string, suffix: string): string {
  return `/calendars/${encodeURIComponent(calendarId)}${suffix}`
}

interface CalendarRequestOptions {
  /** Treat 404/410 as success, e.g. deleting an event the user already removed. */
  allowGone?: boolean
}

async function calendarRequest<T>(
  path: string,
  init: RequestInit = {},
  options: CalendarRequestOptions = {},
): Promise<T> {
  const accessToken = requireAccessToken()
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), API_TIMEOUT_MS)

  let response: Response
  try {
    response = await fetch(`${GOOGLE_CALENDAR_API_BASE}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers ?? {}),
      },
    })
  } catch (caught) {
    window.clearTimeout(timer)
    if (caught instanceof Error && caught.name === 'AbortError') {
      throw new GoogleCalendarApiError(
        0,
        'Google Calendar took too long to respond. Check your connection and try again.',
      )
    }
    throw new GoogleCalendarApiError(
      0,
      'Could not reach Google Calendar. Check your connection and try again.',
    )
  } finally {
    window.clearTimeout(timer)
  }

  if (response.status === 401) {
    markTokenExpired()
    throw new GoogleCalendarAuthError(
      'expired',
      'Google Calendar session expired. Reconnect to continue syncing.',
    )
  }

  if (options.allowGone && (response.status === 404 || response.status === 410)) {
    return undefined as T
  }

  if (!response.ok) {
    let message = `Google Calendar request failed (${response.status}).`
    try {
      const body = (await response.json()) as { error?: { message?: string } }
      if (body?.error?.message) message = `Google Calendar: ${body.error.message}`
    } catch {
      // Keep the status-based message when the error body is not JSON.
    }
    if (response.status === 403) {
      message = `${message} Check that the Google Calendar API is enabled for this OAuth client and that calendar.events access was granted.`
    }
    if (response.status === 404 || response.status === 410) {
      message = 'That Google Calendar event no longer exists.'
    }
    throw new GoogleCalendarApiError(response.status, message)
  }

  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

export async function insertGoogleEvent(
  calendarId: string,
  event: GoogleCalendarEvent,
): Promise<GoogleCalendarEvent> {
  return calendarRequest<GoogleCalendarEvent>(
    `${calendarPath(calendarId, '/events')}?sendUpdates=none`,
    { method: 'POST', body: JSON.stringify(event) },
  )
}

export async function getGoogleEvent(
  calendarId: string,
  eventId: string,
): Promise<GoogleCalendarEvent> {
  return calendarRequest<GoogleCalendarEvent>(
    calendarPath(calendarId, `/events/${encodeURIComponent(eventId)}`),
  )
}

export async function updateGoogleEvent(
  calendarId: string,
  eventId: string,
  event: GoogleCalendarEvent,
): Promise<GoogleCalendarEvent> {
  const body = { ...event }
  delete body.id
  return calendarRequest<GoogleCalendarEvent>(
    `${calendarPath(calendarId, `/events/${encodeURIComponent(eventId)}`)}?sendUpdates=none`,
    { method: 'PUT', body: JSON.stringify(body) },
  )
}

export async function deleteGoogleEvent(calendarId: string, eventId: string): Promise<void> {
  await calendarRequest<void>(
    `${calendarPath(calendarId, `/events/${encodeURIComponent(eventId)}`)}?sendUpdates=none`,
    { method: 'DELETE' },
    { allowGone: true },
  )
}

function randomHex(byteLength = 8): string {
  const bytes = new Uint8Array(byteLength)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export interface SyncedHabitEvent {
  action: 'created' | 'updated'
  eventId: string
}

async function createOrAdoptGoogleEvent(
  habit: Habit,
  calendarId: string,
  timeZone: string,
): Promise<{ eventId: string; adopted: boolean }> {
  const stableId = habitEventId(habit.id)
  const body = buildHabitEvent(habit, { timeZone, eventId: stableId })

  try {
    const created = await insertGoogleEvent(calendarId, body)
    if (!created.id) {
      throw new GoogleCalendarApiError(0, 'Google Calendar returned an event without an id.')
    }
    return { eventId: created.id, adopted: false }
  } catch (caught) {
    if (!(caught instanceof GoogleCalendarApiError) || caught.status !== 409) throw caught
  }

  // A previous insert may have succeeded while saving the link failed. Reuse
  // the event with our stable id instead of creating a duplicate.
  try {
    const existing = await getGoogleEvent(calendarId, stableId)
    const linkedHabitId = existing.extendedProperties?.private?.habitEnforcerHabitId
    const belongsToAnotherHabit = linkedHabitId !== undefined && linkedHabitId !== String(habit.id)
    if (existing.status !== 'cancelled' && !belongsToAnotherHabit) {
      await updateGoogleEvent(calendarId, stableId, body)
      return { eventId: existing.id ?? stableId, adopted: true }
    }
  } catch (caught) {
    if (caught instanceof GoogleCalendarAuthError) throw caught
    if (!(caught instanceof GoogleCalendarApiError) || (caught.status !== 404 && caught.status !== 410)) {
      throw caught
    }
  }

  // The old id belongs to a cancelled/other event. A fresh suffix keeps
  // subsequent syncs deterministic for this new event.
  const freshId = `${stableId}r${randomHex()}`
  const freshEvent = await insertGoogleEvent(
    calendarId,
    buildHabitEvent(habit, { timeZone, eventId: freshId }),
  )
  if (!freshEvent.id) {
    throw new GoogleCalendarApiError(0, 'Google Calendar returned an event without an id.')
  }
  return { eventId: freshEvent.id, adopted: false }
}

/**
 * Creates or updates the recurring event for one habit. If the linked Google
 * event has vanished, a replacement is created and the link is repaired.
 */
export async function syncHabitGoogleEvent(
  habit: Habit,
  existingLink: { calendar_id: string; google_event_id: string } | undefined,
  timeZone = localTimeZone(),
): Promise<SyncedHabitEvent> {
  const calendarId = existingLink?.calendar_id || DEFAULT_GOOGLE_CALENDAR_ID
  const body = buildHabitEvent(habit, { timeZone })

  if (existingLink) {
    try {
      const updated = await updateGoogleEvent(
        existingLink.calendar_id,
        existingLink.google_event_id,
        body,
      )
      return { action: 'updated', eventId: updated.id ?? existingLink.google_event_id }
    } catch (caught) {
      if (
        !(caught instanceof GoogleCalendarApiError) ||
        (caught.status !== 404 && caught.status !== 410)
      ) {
        throw caught
      }
      // Event was deleted in Google Calendar; fall through to recreate it.
    }
  }

  const created = await createOrAdoptGoogleEvent(habit, calendarId, timeZone)
  return { action: created.adopted ? 'updated' : 'created', eventId: created.eventId }
}
