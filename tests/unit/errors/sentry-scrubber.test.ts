import type { ErrorEvent } from '@sentry/nextjs'
import { describe, expect, it } from 'vitest'
import { scrubSentryEvent } from '@/shared/errors/sentry-scrubber'

function createEvent(overrides: Partial<ErrorEvent>): ErrorEvent {
  return { type: undefined, event_id: 'event-1', ...overrides }
}

describe('scrubSentryEvent', () => {
  it.each([
    'https://bulletin.test/register?token=s3cret&error=Too+many',
    'GET /register?error=x&token=s3cret',
    'token=s3cret',
    '/login?next=%2Fregister%3Ftoken%3Ds3cret%26a%3D1',
    '/?q=s3cret',
    '/rest/v1/users?select=id&email=eq.s3cret%40inti.test',
    '/rest/v1/announcements?select=id&or=%28title.ilike.%25s3cret%25%2Cbody.ilike.%25s3cret%25%29',
  ])('removes the private value from %s', (url) => {
    const event = createEvent({ breadcrumbs: [{ data: { to: url } }] })

    expect(JSON.stringify(scrubSentryEvent(event))).not.toContain('s3cret')
  })

  it('drops the submitted form and cookies', () => {
    const event = createEvent({
      request: {
        url: 'https://bulletin.test/login',
        data: 'password=hunter2',
        cookies: { session: 'abc' },
        headers: { cookie: 'session=abc', accept: 'text/html' },
      },
    })

    expect(scrubSentryEvent(event).request).toEqual({
      url: 'https://bulletin.test/login',
      headers: { accept: 'text/html' },
    })
  })

  it('keeps ordinary page addresses readable', () => {
    const event = createEvent({ request: { url: 'https://bulletin.test/?category=events&page=2' } })

    expect(scrubSentryEvent(event).request?.url).toBe(
      'https://bulletin.test/?category=events&page=2'
    )
  })

  it('accepts circular internal SDK state', () => {
    const circular: Record<string, unknown> = {}
    circular.self = circular

    expect(
      scrubSentryEvent(createEvent({ sdkProcessingMetadata: circular })).sdkProcessingMetadata
    ).toBe(circular)
  })
})
