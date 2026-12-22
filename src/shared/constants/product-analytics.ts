'use client'

import posthog from 'posthog-js'

type ProductAnalyticsValue = string | number | boolean | null | undefined
type ProductAnalyticsProperties = Record<string, ProductAnalyticsValue>

const SENSITIVE_PROPERTY_KEY = /(authorization|body|cookie|email|key|password|secret|title|token)/i
const REDACTED = '[redacted]'

function productAnalyticsEnabled() {
  return Boolean(process.env.NEXT_PUBLIC_POSTHOG_TOKEN)
}

function sanitizeProductAnalyticsProperties(properties: ProductAnalyticsProperties = {}) {
  return Object.fromEntries(
    Object.entries(properties).map(([key, value]) => [
      key,
      SENSITIVE_PROPERTY_KEY.test(key) ? REDACTED : (value ?? null),
    ])
  )
}

/**
 * Ties the browser to the signed-in user. The distinct id is the Supabase auth user id (uuid);
 * PII such as email belongs on the person, never on event properties.
 */
export function identifyProductUser(
  userId: string,
  personProperties: ProductAnalyticsProperties = {}
) {
  if (!productAnalyticsEnabled() || !userId) return

  // Already identified as this user (page reload, token refresh): nothing to merge.
  if (posthog.get_distinct_id() === userId) return
  // A different user is still identified (account switch): start clean before identifying.
  if (posthog.get_property('$user_state') === 'identified') posthog.reset()

  posthog.identify(userId, personProperties)
}

/**
 * Forget the identified user on logout so the next visitor starts anonymous. Does nothing for an
 * anonymous visitor, so their pre-login history is never discarded.
 */
export function resetProductIdentity() {
  if (!productAnalyticsEnabled()) return
  if (posthog.get_property('$user_state') !== 'identified') return

  posthog.reset()
}

export function captureProductEvent(event: string, properties: ProductAnalyticsProperties = {}) {
  if (!productAnalyticsEnabled()) return

  posthog.capture(event, sanitizeProductAnalyticsProperties(properties))
}
