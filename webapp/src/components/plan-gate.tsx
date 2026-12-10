import { Link } from '@tanstack/react-router'
import { Lock } from 'lucide-react'

import { buttonVariants } from '@/components/ui/button'
import { PLANS, type Plan, type PlanId } from '@/lib/dummy-data'
import { useSubscription } from '@/lib/subscription'

/** Cheapest plan that unlocks the given feature. */
export function minimumPlanFor(feature: keyof Plan['features']): Plan {
  return PLANS.find((p) => p.features[feature])!
}

/** True when the workspace's plan (and subscription status) allows the feature. */
export function useHasFeature(feature: keyof Plan['features']) {
  const { plan, status } = useSubscription()
  return status === 'active' && plan.features[feature]
}

export function UpgradeLink({ planId, label }: { planId?: PlanId; label?: string }) {
  return (
    <Link
      to="/billing"
      search={planId ? { highlight: planId } : undefined}
      className={buttonVariants({ size: 'sm' })}
    >
      {label ?? 'Upgrade'}
    </Link>
  )
}

/**
 * Renders children blurred behind an upgrade prompt when the current plan
 * does not include `feature`.
 */
export function PlanGate({
  feature,
  title,
  children,
}: {
  feature: keyof Plan['features']
  title: string
  children: React.ReactNode
}) {
  const allowed = useHasFeature(feature)
  if (allowed) return <>{children}</>

  const required = minimumPlanFor(feature)
  return (
    <div className="relative">
      <div aria-hidden className="pointer-events-none select-none blur-sm">
        {children}
      </div>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-lg bg-background/60 p-4 text-center">
        <Lock className="size-4 text-muted-foreground" />
        <p className="text-sm font-medium">{title}</p>
        <p className="text-xs text-muted-foreground">Available on {required.name} and above.</p>
        <UpgradeLink planId={required.id} label={`Upgrade to ${required.name}`} />
      </div>
    </div>
  )
}
