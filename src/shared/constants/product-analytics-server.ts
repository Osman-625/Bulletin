import 'server-only'
import { PostHog } from 'posthog-node'

type ServerAnalyticsValue = string | number | boolean | null | undefined
type ServerAnalyticsProperties = Record<string, ServerAnalyticsValue>

let client: PostHog | null = null
let warnedMissingToken = false

function getClient() {
  const token = process.env.NEXT_PUBLIC_POSTHOG_TOKEN
  if (!token) {
    if (!warnedMissingToken && process.env.NODE_ENV !== 'production') {
      warnedMissingToken = true
      console.warn(
        'NEXT_PUBLIC_POSTHOG_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_TOKEN is configured'
      )
    }
    return null
  }

  client ??= new PostHog(token, {
    host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
    flushAt: 1,
    flushInterval: 0,
    requestTimeout: 2000,
    fetchRetryCount: 0,
    enableExceptionAutocapture: true,
  })
  return client
}

/**
 * Server-side product event for server actions. The distinct id is the Supabase auth user id, the
 * same id the browser identifies with. PII never goes in properties. Analytics failures never
 * affect the action, so errors are swallowed.
 */
export async function captureServerEvent(
  distinctId: string,
  event: string,
  properties: ServerAnalyticsProperties = {}
) {
  try {
    const posthog = getClient()
    if (!posthog || !distinctId) return

    posthog.capture({ distinctId, event, properties })
    await posthog.flush().catch(() => {})
  } catch {
    // Analytics must never break the action.
  }
}
