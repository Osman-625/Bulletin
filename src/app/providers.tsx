'use client'

import { ThemeProvider } from 'next-themes'
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import type { Session } from '@supabase/supabase-js'
import { IdleLogout } from '@/components/auth/IdleLogout'
import { createClient } from '@/infrastructure/database/client'
import { identifyProductUser, resetProductIdentity } from '@/shared/constants/product-analytics'

// Sign-in and sign-out happen in server actions, so the browser auth client is not notified of
// them. Sync PostHog identity with the Supabase session on load, on every navigation (the login
// and logout actions redirect) and on auth state events (idle sign-out, other tabs). The distinct
// id is the auth user id (uuid); email and display name are person properties only.
function syncAnalyticsIdentity(session: Session | null) {
  const user = session?.user
  if (!user?.id) {
    resetProductIdentity()
    return
  }

  const displayName = user.user_metadata?.display_name
  identifyProductUser(user.id, {
    ...(user.email ? { email: user.email } : {}),
    ...(typeof displayName === 'string' && displayName ? { name: displayName } : {}),
  })
}

function AnalyticsIdentity() {
  const pathname = usePathname()

  useEffect(() => {
    const supabase = createClient()
    let disposed = false
    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (!disposed) syncAnalyticsIdentity(session)
      })
      .catch(() => {})
    return () => {
      disposed = true
    }
  }, [pathname])

  useEffect(() => {
    const supabase = createClient()
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (session || event === 'SIGNED_OUT') syncAnalyticsIdentity(session)
    })
    return () => subscription.unsubscribe()
  }, [])

  return null
}

export function Providers({ children, nonce }: { children: React.ReactNode; nonce?: string }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem nonce={nonce}>
      <AnalyticsIdentity />
      <IdleLogout />
      {children}
    </ThemeProvider>
  )
}
