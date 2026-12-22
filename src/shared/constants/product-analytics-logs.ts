import 'server-only'
import { after } from 'next/server'
import { SeverityNumber } from '@opentelemetry/api-logs'
import { BatchLogRecordProcessor, LoggerProvider } from '@opentelemetry/sdk-logs'
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http'
import { resourceFromAttributes } from '@opentelemetry/resources'

type LogAttributeValue = string | number | boolean
type LogAttributes = Record<string, LogAttributeValue>

const LOGGER_NAME = 'bulletin-posthog-logs'

let loggerProvider: LoggerProvider | null = null
let warnedMissingConfig = false

function warnMissing(name: string) {
  if (warnedMissingConfig || process.env.NODE_ENV === 'production') return
  warnedMissingConfig = true
  console.warn(
    `${name} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${name} is configured`
  )
}

/**
 * Dedicated PostHog logs provider. Built lazily on first use so boot never waits on PostHog, and
 * it is NOT registered as the global OpenTelemetry logger provider: only lines emitted through
 * `emitProductLog` leave the app. Existing logging and the Sentry tracing setup are untouched.
 */
function getLoggerProvider() {
  if (loggerProvider) return loggerProvider

  const token = process.env.NEXT_PUBLIC_POSTHOG_TOKEN
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST
  if (!token) {
    warnMissing('NEXT_PUBLIC_POSTHOG_TOKEN')
    return null
  }
  if (!host) {
    warnMissing('NEXT_PUBLIC_POSTHOG_HOST')
    return null
  }

  loggerProvider = new LoggerProvider({
    resource: resourceFromAttributes({ 'service.name': 'bulletin' }),
    processors: [
      new BatchLogRecordProcessor(
        new OTLPLogExporter({
          url: `${host.replace(/\/+$/, '')}/i/v1/logs`,
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        })
      ),
    ],
  })
  return loggerProvider
}

/**
 * Emits one purpose-written log line to PostHog Logs. Never throws and never blocks the caller:
 * the batch is flushed after the response is sent. Do not pass secrets, request bodies or PII.
 */
export function emitProductLog(
  severity: 'info' | 'warn' | 'error',
  body: string,
  attributes: LogAttributes = {}
) {
  try {
    const provider = getLoggerProvider()
    if (!provider) return

    provider.getLogger(LOGGER_NAME).emit({
      body,
      severityNumber:
        severity === 'error'
          ? SeverityNumber.ERROR
          : severity === 'warn'
            ? SeverityNumber.WARN
            : SeverityNumber.INFO,
      severityText: severity.toUpperCase(),
      attributes,
    })

    after(async () => {
      await provider.forceFlush().catch(() => {})
    })
  } catch {
    // Logging must never break the app's own work.
  }
}
