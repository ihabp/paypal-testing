import * as React from 'react'
import { getPlan, type BillingInterval, type Plan, type PlanId } from './dummy-data'

// Subscription state lives on the server (server/src/routes/billing.ts), which
// owns the PayPal integration. This context loads it and exposes the actions.

export type SubscriptionStatus = 'active' | 'suspended' | 'cancelled'

export type WorkspaceSubscription = {
  planId: PlanId
  interval: BillingInterval
  status: SubscriptionStatus
  paypal: {
    subscriptionId: string
    status: string
    payerEmail?: string
    nextBillingTime?: string
  } | null
}

export type BillingConfig = {
  configured: boolean
  clientId: string
  availablePlans: `${PlanId}:${BillingInterval}`[]
}

export class ApiError extends Error {
  constructor(
    message: string,
    public details?: unknown,
  ) {
    super(message)
  }
}

export async function api<T>(path: string, init?: { method?: 'GET' | 'POST'; body?: unknown }): Promise<T> {
  const res = await fetch(`/api/billing${path}`, {
    method: init?.method ?? 'GET',
    headers: init?.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
  })
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(json?.error ?? `Request failed (${res.status})`, json?.paypal)
  return json as T
}

type SubscriptionContextValue = {
  loading: boolean
  error: string | null
  config: BillingConfig | null
  subscription: WorkspaceSubscription | null
  // Convenience fields, falling back to Free while loading.
  planId: PlanId
  interval: BillingInterval
  status: SubscriptionStatus
  plan: Plan
  refresh: () => Promise<void>
  /** Creates the PayPal subscription; returns its id for the PayPal button. */
  startCheckout: (planId: PlanId, interval: BillingInterval) => Promise<string>
  /** Verifies the approved PayPal subscription on the server and makes it current. */
  confirmCheckout: (subscriptionId: string) => Promise<void>
  cancel: (opts?: { moveToFree?: boolean }) => Promise<void>
}

const SubscriptionContext = React.createContext<SubscriptionContextValue | null>(null)

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const [subscription, setSubscription] = React.useState<WorkspaceSubscription | null>(null)
  const [config, setConfig] = React.useState<BillingConfig | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)

  const refresh = React.useCallback(async () => {
    try {
      const [cfg, sub] = await Promise.all([
        api<BillingConfig>('/config'),
        api<WorkspaceSubscription>('/subscription'),
      ])
      setConfig(cfg)
      setSubscription(sub)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    void refresh()
  }, [refresh])

  const value = React.useMemo<SubscriptionContextValue>(() => {
    const planId = subscription?.planId ?? 'free'
    return {
      loading,
      error,
      config,
      subscription,
      planId,
      interval: subscription?.interval ?? 'monthly',
      status: subscription?.status ?? 'active',
      plan: getPlan(planId),
      refresh,
      startCheckout: async (planId, interval) =>
        (await api<{ subscriptionId: string }>('/subscription/checkout', { method: 'POST', body: { planId, interval } }))
          .subscriptionId,
      confirmCheckout: async (subscriptionId) => {
        setSubscription(await api('/subscription/confirm', { method: 'POST', body: { subscriptionId } }))
      },
      cancel: async (opts) => {
        setSubscription(await api('/subscription/cancel', { method: 'POST', body: opts ?? {} }))
      },
    }
  }, [loading, error, config, subscription, refresh])

  return <SubscriptionContext.Provider value={value}>{children}</SubscriptionContext.Provider>
}

export function useSubscription() {
  const ctx = React.useContext(SubscriptionContext)
  if (!ctx) throw new Error('useSubscription must be used inside SubscriptionProvider')
  return ctx
}

export const formatNumber = (n: number) =>
  n >= 1000 ? `${(n / 1000).toFixed(n >= 10_000 ? 0 : 1)}k` : String(n)
