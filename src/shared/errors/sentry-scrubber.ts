import type { Event } from '@sentry/nextjs'

// `email`, `display_name` and `or` (search filters) appear in the Supabase query URLs Sentry traces.
// Matched against JSON text, so a value also ends at a quote or an escape.
const PRIVATE_URL_PARAM =
  /((?:["?&]|%3F|%26)(?:token|q|search|email|display_name|or)(?:=|%3D))(?:(?!%26)[^&"#\\\s])+/gi

/**
 * Sentry attaches submitted form bodies (passwords), cookies and full URLs (invite tokens, search
 * text) by default, so every event has to pass through here before it is sent.
 */
export function scrubSentryEvent<T extends Event>(event: T): T {
  // Internal SDK state: never sent, and it can contain cycles that JSON cannot represent.
  const { sdkProcessingMetadata, ...payload } = event
  const scrubbed = JSON.parse(
    JSON.stringify(payload).replace(PRIVATE_URL_PARAM, '$1[redacted]')
  ) as T

  if (scrubbed.request) {
    delete scrubbed.request.data
    delete scrubbed.request.cookies
    delete scrubbed.request.headers?.cookie
    delete scrubbed.request.headers?.Cookie
  }

  return { ...scrubbed, sdkProcessingMetadata }
}
