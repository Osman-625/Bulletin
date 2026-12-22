import * as Sentry from '@sentry/nextjs'
import posthog from 'posthog-js'
import { scrubSentryEvent } from '@/shared/errors/sentry-scrubber'

const sentryDsn = process.env.NEXT_PUBLIC_SENTRY_DSN
const posthogToken = process.env.NEXT_PUBLIC_POSTHOG_TOKEN

if (sentryDsn) {
  Sentry.init({
    dsn: sentryDsn,
    environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
    tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
    sendDefaultPii: false,
    beforeSend: scrubSentryEvent,
    beforeSendTransaction: scrubSentryEvent,
  })
}

if (posthogToken) {
  posthog.init(posthogToken, {
    api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com',
    defaults: '2026-01-30',
    capture_pageleave: true,
    autocapture: false,
    // Hide invite tokens and search text in the page addresses PostHog records.
    mask_personal_data_properties: true,
    custom_personal_data_properties: ['token', 'q', 'search'],
    disable_session_recording: process.env.NEXT_PUBLIC_POSTHOG_SESSION_REPLAY !== '1',
  })
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart
