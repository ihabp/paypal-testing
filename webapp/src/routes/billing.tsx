import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { PayPalButtons, PayPalScriptProvider } from '@paypal/react-paypal-js'
import { AlertTriangle, Check, CreditCard, Loader2, Receipt } from 'lucide-react'

import { PageHeader } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Progress } from '@/components/ui/progress'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { KEYWORDS, PLANS, WORKSPACE, type BillingInterval, type Plan, type PlanId } from '@/lib/dummy-data'
import { ApiError, api, formatNumber, useSubscription, type SubscriptionStatus } from '@/lib/subscription'
import { cn } from '@/lib/utils'

type BillingSearch = { highlight?: PlanId }

export const Route = createFileRoute('/billing')({
  validateSearch: (search: Record<string, unknown>): BillingSearch => {
    const h = search.highlight
    return PLANS.some((p) => p.id === h) ? { highlight: h as PlanId } : {}
  },
  component: BillingPage,
})

const usd = (n: number) => `$${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`
const formatDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'

function errorText(e: unknown) {
  if (e instanceof ApiError && e.details) return `${e.message}: ${JSON.stringify(e.details)}`
  return e instanceof Error ? e.message : String(e)
}

function BillingPage() {
  const { loading, error, config } = useSubscription()

  return (
    <>
      <PageHeader title="Billing" />
      <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
        {error && (
          <Notice title="Can't reach the billing server">
            {error}. Start it with <code>pnpm dev</code> in <code>server/</code>.
          </Notice>
        )}
        {config && !config.configured && (
          <Notice title="PayPal isn't configured">
            Add <code>PAYPAL_CLIENT_ID</code> and <code>PAYPAL_CLIENT_SECRET</code> to <code>server/.env</code> (see{' '}
            <code>.env.example</code>), then run <code>pnpm paypal:setup</code>.
          </Notice>
        )}
        {config?.configured && config.availablePlans.length === 0 && (
          <Notice title="No PayPal plans yet">
            Run <code>pnpm paypal:setup</code> in <code>server/</code> to create the billing plans in PayPal.
          </Notice>
        )}
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Loading subscription…
          </div>
        ) : (
          <>
            <div className="grid gap-4 lg:grid-cols-3">
              <CurrentPlanCard />
              <UsageCard />
            </div>
            <PlansSection />
            <InvoicesCard />
          </>
        )}
      </div>
    </>
  )
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="border-amber-500/40 bg-amber-500/5">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertTriangle className="size-4 text-amber-600" /> {title}
        </CardTitle>
        <CardDescription className="[&_code]:rounded [&_code]:bg-muted [&_code]:px-1">{children}</CardDescription>
      </CardHeader>
    </Card>
  )
}

const STATUS_BADGE: Record<SubscriptionStatus, { label: string; variant: 'secondary' | 'destructive' | 'outline' }> = {
  active: { label: 'Active', variant: 'secondary' },
  suspended: { label: 'Suspended', variant: 'destructive' },
  cancelled: { label: 'Cancelled', variant: 'destructive' },
}

function CurrentPlanCard() {
  const { plan, interval, status, subscription, cancel } = useSubscription()
  const [confirmCancel, setConfirmCancel] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const price = plan.price[interval]
  const pp = subscription?.paypal

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardDescription>Current plan</CardDescription>
        <CardTitle className="flex items-center gap-2 text-xl">
          {plan.name}
          <Badge variant={STATUS_BADGE[status].variant}>{STATUS_BADGE[status].label}</Badge>
        </CardTitle>
        <CardAction className="text-right">
          <div className="text-2xl font-semibold tabular-nums">{usd(price)}</div>
          <div className="text-xs text-muted-foreground">
            per month{interval === 'yearly' && price > 0 ? `, billed yearly (${usd(price * 12)})` : ''}
          </div>
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <div className="text-muted-foreground">Next payment</div>
          <div className="font-medium">{status === 'active' ? formatDate(pp?.nextBillingTime) : '—'}</div>
        </div>
        <div>
          <div className="text-muted-foreground">Payment method</div>
          <div className="flex items-center gap-2 font-medium">
            <CreditCard className="size-4" />
            {pp?.payerEmail ? `PayPal · ${pp.payerEmail}` : 'None'}
          </div>
        </div>
        {pp && (
          <div className="sm:col-span-2">
            <div className="text-muted-foreground">PayPal subscription</div>
            <div className="font-mono text-xs">
              {pp.subscriptionId} · {pp.status}
            </div>
          </div>
        )}
        {status === 'suspended' && (
          <p className="text-destructive sm:col-span-2">
            PayPal suspended this subscription, usually after failed payments. Listening is paused.
          </p>
        )}
      </CardContent>
      {pp && status !== 'cancelled' && (
        <CardFooter className="gap-2 border-t">
          <Button variant="destructive" onClick={() => setConfirmCancel(true)}>
            Cancel subscription
          </Button>
        </CardFooter>
      )}

      <Dialog open={confirmCancel} onOpenChange={setConfirmCancel}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel your {plan.name} subscription?</DialogTitle>
            <DialogDescription>
              This cancels the subscription in PayPal (sandbox) and stops listening for all keywords. PayPal
              cancellations are final: to come back you subscribe again.
            </DialogDescription>
          </DialogHeader>
          {error && <p className="text-sm break-all text-destructive">{error}</p>}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>Keep plan</DialogClose>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                setError(null)
                try {
                  await cancel()
                  setConfirmCancel(false)
                } catch (e) {
                  setError(errorText(e))
                } finally {
                  setBusy(false)
                }
              }}
            >
              {busy && <Loader2 className="animate-spin" />} Cancel subscription
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}

function UsageMeter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const pct = Math.min(100, Math.round((used / limit) * 100))
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span className={cn('tabular-nums text-muted-foreground', used > limit && 'text-destructive')}>
          {formatNumber(used)} / {formatNumber(limit)}
        </span>
      </div>
      <Progress value={pct} />
    </div>
  )
}

function UsageCard() {
  const { plan } = useSubscription()
  return (
    <Card>
      <CardHeader>
        <CardTitle>Usage this period</CardTitle>
        <CardDescription>Resets {WORKSPACE.periodEnds}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <UsageMeter label="Mentions" used={WORKSPACE.usage.mentionsThisPeriod} limit={plan.limits.mentionsPerMonth} />
        <UsageMeter label="Keywords" used={KEYWORDS.length} limit={plan.limits.keywords} />
        <UsageMeter label="Seats" used={WORKSPACE.usage.seatsUsed} limit={plan.limits.seats} />
      </CardContent>
    </Card>
  )
}

function PlansSection() {
  const sub = useSubscription()
  const { highlight } = Route.useSearch()
  const [interval, setInterval] = React.useState<BillingInterval>(sub.interval)
  const [pending, setPending] = React.useState<Plan | null>(null)

  const currentIndex = PLANS.findIndex((p) => p.id === sub.planId)
  const available = new Set(sub.config?.availablePlans ?? [])

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Plans</h2>
          <p className="text-sm text-muted-foreground">Upgrade or downgrade at any time.</p>
        </div>
        <Tabs value={interval} onValueChange={(v) => setInterval(v as BillingInterval)}>
          <TabsList>
            <TabsTrigger value="monthly">Monthly</TabsTrigger>
            <TabsTrigger value="yearly">
              Yearly <Badge variant="secondary">-17%</Badge>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {PLANS.map((plan, i) => {
          const isFree = plan.id === 'free'
          const isCurrent =
            plan.id === sub.planId && sub.status === 'active' && (isFree || interval === sub.interval)
          const purchasable = isFree || available.has(`${plan.id}:${interval}`)
          const action = isCurrent
            ? 'Current plan'
            : plan.id === sub.planId
              ? sub.status !== 'active'
                ? 'Resubscribe'
                : `Switch to ${interval}`
              : i > currentIndex
                ? 'Upgrade'
                : 'Downgrade'

          return (
            <Card
              key={plan.id}
              className={cn(
                plan.id === sub.planId && 'ring-2 ring-primary',
                highlight === plan.id && plan.id !== sub.planId && 'ring-2 ring-primary/50',
              )}
            >
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {plan.name}
                  {plan.id === 'pro' && <Badge>Popular</Badge>}
                </CardTitle>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 space-y-4">
                <div>
                  <span className="text-3xl font-semibold tabular-nums">{usd(plan.price[interval])}</span>
                  <span className="text-sm text-muted-foreground"> / month</span>
                  {interval === 'yearly' && plan.price.yearly > 0 && (
                    <div className="text-xs text-muted-foreground">{usd(plan.price.yearly * 12)} billed yearly</div>
                  )}
                </div>
                <ul className="space-y-2 text-sm">
                  {plan.highlights.map((h) => (
                    <li key={h} className="flex gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" /> {h}
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter>
                <Button
                  className="w-full"
                  variant={action === 'Upgrade' || action === 'Resubscribe' ? 'default' : 'outline'}
                  disabled={isCurrent || !purchasable}
                  title={purchasable ? undefined : 'Not set up in PayPal yet'}
                  onClick={() => setPending(plan)}
                >
                  {action}
                </Button>
              </CardFooter>
            </Card>
          )
        })}
      </div>

      {pending && <ChangePlanDialog plan={pending} interval={interval} onClose={() => setPending(null)} />}
    </section>
  )
}

function ChangePlanDialog({ plan, interval, onClose }: { plan: Plan; interval: BillingInterval; onClose: () => void }) {
  const { plan: current, config, subscription, startCheckout, confirmCheckout, cancel } = useSubscription()
  const [error, setError] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)

  const price = plan.price[interval]
  const total = interval === 'yearly' ? price * 12 : price
  const replacing = subscription?.paypal && subscription.status !== 'cancelled'

  async function moveToFree() {
    setBusy(true)
    setError(null)
    try {
      await cancel({ moveToFree: true })
      onClose()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {current.name} → {plan.name}
          </DialogTitle>
          <DialogDescription>
            {plan.id === 'free'
              ? 'Your PayPal subscription will be cancelled and the workspace moves to the Free plan.'
              : `You'll be billed ${usd(total)} ${interval === 'yearly' ? 'per year' : 'per month'} through PayPal.` +
                (replacing ? ' Your current PayPal subscription is cancelled once the new one is approved.' : '')}
          </DialogDescription>
        </DialogHeader>

        {plan.id !== 'free' && config?.configured && (
          // The PayPal SDK is only loaded when someone is actually checking out.
          <PayPalScriptProvider options={{ clientId: config.clientId, vault: true, intent: 'subscription' }}>
            <PayPalButtons
              style={{ layout: 'vertical', label: 'subscribe', height: 40 }}
              forceReRender={[plan.id, interval]}
              createSubscription={async () => {
                setError(null)
                try {
                  return await startCheckout(plan.id, interval)
                } catch (e) {
                  setError(errorText(e))
                  throw e
                }
              }}
              onApprove={async (data) => {
                setBusy(true)
                try {
                  await confirmCheckout(data.subscriptionID!)
                  onClose()
                } catch (e) {
                  setError(errorText(e))
                } finally {
                  setBusy(false)
                }
              }}
              onError={(err) => setError((prev) => prev ?? `PayPal error: ${String(err)}`)}
            />
          </PayPalScriptProvider>
        )}

        {busy && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Updating subscription…
          </p>
        )}
        {error && <p className="text-sm break-all text-destructive">{error}</p>}

        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Back</DialogClose>
          {plan.id === 'free' && (
            <Button variant="destructive" disabled={busy} onClick={moveToFree}>
              Downgrade to Free
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

type Invoice = {
  id: string
  subscriptionId: string
  date: string
  description: string
  amount: number
  currency: string
  status: 'COMPLETED' | 'DECLINED' | 'FAILED' | 'PARTIALLY_REFUNDED' | 'PENDING' | 'REFUNDED'
}

const INVOICE_STATUS: Record<Invoice['status'], 'secondary' | 'outline' | 'destructive'> = {
  COMPLETED: 'secondary',
  PENDING: 'outline',
  REFUNDED: 'outline',
  PARTIALLY_REFUNDED: 'outline',
  DECLINED: 'destructive',
  FAILED: 'destructive',
}

function InvoicesCard() {
  const { subscription } = useSubscription()
  const [invoices, setInvoices] = React.useState<Invoice[] | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  // Refetch whenever the subscription changes (new payment after a checkout, etc.).
  const key = `${subscription?.paypal?.subscriptionId}:${subscription?.paypal?.status}`
  React.useEffect(() => {
    api<Invoice[]>('/invoices').then(setInvoices, (e) => setError(errorText(e)))
  }, [key])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Receipt className="size-4" /> Billing history
        </CardTitle>
        <CardDescription>PayPal transactions for {WORKSPACE.name}, last 12 months</CardDescription>
      </CardHeader>
      <CardContent>
        {error ? (
          <p className="text-sm break-all text-destructive">{error}</p>
        ) : invoices === null ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : invoices.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No payments yet. PayPal can take a few minutes to record the first payment after subscribing.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Transaction</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell className="font-mono text-xs">{inv.id}</TableCell>
                  <TableCell>{formatDate(inv.date)}</TableCell>
                  <TableCell className="capitalize">{inv.description}</TableCell>
                  <TableCell>
                    <Badge variant={INVOICE_STATUS[inv.status]} className="capitalize">
                      {inv.status.toLowerCase().replace('_', ' ')}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {usd(inv.amount)} {inv.currency !== 'USD' && inv.currency}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
