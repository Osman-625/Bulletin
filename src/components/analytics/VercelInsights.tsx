'use client'

import { Analytics } from '@vercel/analytics/next'
import { SpeedInsights } from '@vercel/speed-insights/next'

// Query strings can hold invite tokens and search text, so only the path is reported.
function dropQueryString<T extends { url: string }>(event: T): T {
  return { ...event, url: event.url.split('?')[0] }
}

export function VercelInsights() {
  return (
    <>
      <Analytics beforeSend={dropQueryString} />
      <SpeedInsights beforeSend={dropQueryString} />
    </>
  )
}
