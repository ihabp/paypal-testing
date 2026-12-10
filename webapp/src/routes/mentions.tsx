import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import {
  Download,
  Eye,
  Heart,
  Lock,
  MessageSquareText,
  Newspaper,
  Plus,
  Smile,
  Sparkles,
  CirclePlay,
} from 'lucide-react'

import { PageHeader } from '@/components/page-header'
import { PlanGate, UpgradeLink, minimumPlanFor, useHasFeature } from '@/components/plan-gate'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  KEYWORDS,
  MENTIONS,
  MENTION_VOLUME,
  WORKSPACE,
  type Mention,
  type Platform,
  type Sentiment,
} from '@/lib/dummy-data'
import { formatNumber, useSubscription } from '@/lib/subscription'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/mentions')({ component: MentionsPage })

const PLATFORM_LABEL: Record<Platform, string> = {
  x: 'X',
  reddit: 'Reddit',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  news: 'News',
  youtube: 'YouTube',
}

const PLATFORM_COLOR: Record<Platform, string> = {
  x: 'bg-neutral-900 text-white',
  reddit: 'bg-orange-500 text-white',
  instagram: 'bg-pink-500 text-white',
  tiktok: 'bg-cyan-500 text-white',
  news: 'bg-slate-500 text-white',
  youtube: 'bg-red-600 text-white',
}

const SENTIMENT_STYLE: Record<Sentiment, string> = {
  positive: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  neutral: 'bg-muted text-muted-foreground',
  negative: 'bg-red-500/10 text-red-700 dark:text-red-400',
}

const RANGES = [
  { label: '7 days', days: 7 },
  { label: '30 days', days: 30 },
  { label: '12 months', days: 365 },
]

function MentionsPage() {
  const { plan, status } = useSubscription()
  const active = status === 'active'
  const canExport = useHasFeature('export')
  const [sentimentFilter, setSentimentFilter] = React.useState<'all' | Sentiment>('all')
  const [rangeDays, setRangeDays] = React.useState(7)

  // Keywords beyond the plan limit are paused: their mentions stop being collected.
  const keywordLimit = active ? plan.limits.keywords : 0
  const tracked = KEYWORDS.slice(0, keywordLimit)
  const paused = KEYWORDS.slice(keywordLimit)

  const mentions = MENTIONS.filter(
    (m) => tracked.includes(m.keyword) && (sentimentFilter === 'all' || m.sentiment === sentimentFilter),
  )

  const allTracked = MENTIONS.filter((m) => tracked.includes(m.keyword))
  const totalReach = allTracked.reduce((s, m) => s + m.reach, 0)
  const totalEngagement = allTracked.reduce((s, m) => s + m.engagement, 0)
  const positive = allTracked.filter((m) => m.sentiment === 'positive').length
  const sentimentScore = allTracked.length ? Math.round((positive / allTracked.length) * 100) : 0

  return (
    <>
      <PageHeader title="Mentions">
        <div className="flex rounded-md border p-0.5">
          {RANGES.map((r) => {
            const locked = r.days > plan.limits.historyDays
            return (
              <Tooltip key={r.days}>
                <TooltipTrigger
                  render={
                    <Button
                      size="sm"
                      variant={rangeDays === r.days ? 'secondary' : 'ghost'}
                      disabled={locked}
                      onClick={() => setRangeDays(r.days)}
                    />
                  }
                >
                  {locked && <Lock />}
                  {r.label}
                </TooltipTrigger>
                {locked && <TooltipContent>Your plan keeps {plan.limits.historyDays} days of history</TooltipContent>}
              </Tooltip>
            )
          })}
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={!canExport}
          title={canExport ? 'Export CSV' : `Export requires ${minimumPlanFor('export').name}`}
        >
          {canExport ? <Download /> : <Lock />} Export
        </Button>
      </PageHeader>

      <div className="flex flex-1 flex-col gap-4 p-4 md:p-6">
        {!active && (
          <Card className="border-destructive/40 bg-destructive/5">
            <CardHeader>
              <CardTitle>Your subscription is {status}</CardTitle>
              <CardDescription>
                Listening is paused for all keywords. Subscribe again from Billing to start collecting mentions.
              </CardDescription>
              <CardAction>
                <UpgradeLink label="Go to billing" />
              </CardAction>
            </CardHeader>
          </Card>
        )}

        <KeywordBar tracked={tracked} paused={paused} limit={plan.limits.keywords} />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard icon={MessageSquareText} label="Mentions" value={formatNumber(WORKSPACE.usage.mentionsThisPeriod)} hint="+18% vs last period" />
          <StatCard icon={Eye} label="Estimated reach" value={formatNumber(totalReach)} hint="Across tracked keywords" />
          <StatCard icon={Heart} label="Engagement" value={formatNumber(totalEngagement)} hint="Likes, replies, shares" />
          <PlanGate feature="sentiment" title="Sentiment analysis">
            <StatCard icon={Smile} label="Positive sentiment" value={`${sentimentScore}%`} hint="Share of positive mentions" />
          </PlanGate>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Mention volume</CardTitle>
              <CardDescription>Daily mentions, last 14 days</CardDescription>
            </CardHeader>
            <CardContent>
              <VolumeChart data={active ? MENTION_VOLUME : MENTION_VOLUME.map(() => 0)} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-1.5">
                <Sparkles className="size-4 text-primary" /> AI summary
              </CardTitle>
              <CardDescription>What people are saying today</CardDescription>
            </CardHeader>
            <CardContent>
              <PlanGate feature="aiSummary" title="AI daily summaries">
                <ul className="list-disc space-y-2 pl-4 text-sm">
                  <li>Series A coverage is driving a spike in news reach.</li>
                  <li>Instagram creators are posting positively about the oat cold brew.</li>
                  <li>Recurring complaints about the app&apos;s skip-delivery button and late shipping.</li>
                </ul>
              </PlanGate>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Latest mentions</CardTitle>
            <CardDescription>{mentions.length} results</CardDescription>
            <CardAction>
              <Tabs value={sentimentFilter} onValueChange={(v) => setSentimentFilter(v as typeof sentimentFilter)}>
                <TabsList>
                  <TabsTrigger value="all">All</TabsTrigger>
                  <TabsTrigger value="positive">Positive</TabsTrigger>
                  <TabsTrigger value="neutral">Neutral</TabsTrigger>
                  <TabsTrigger value="negative">Negative</TabsTrigger>
                </TabsList>
              </Tabs>
            </CardAction>
          </CardHeader>
          <CardContent className="divide-y">
            {mentions.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No mentions to show.</p>
            ) : (
              mentions.map((m) => <MentionRow key={m.id} mention={m} />)
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}

function KeywordBar({ tracked, paused, limit }: { tracked: string[]; paused: string[]; limit: number }) {
  const atLimit = tracked.length >= limit
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted-foreground">Tracking</span>
      {tracked.map((k) => (
        <Badge key={k} variant="outline">
          {k}
        </Badge>
      ))}
      {paused.map((k) => (
        <Tooltip key={k}>
          <TooltipTrigger render={<Badge variant="outline" className="opacity-50 line-through" />}>{k}</TooltipTrigger>
          <TooltipContent>Paused: over your plan&apos;s keyword limit</TooltipContent>
        </Tooltip>
      ))}
      <Button size="xs" variant="ghost" disabled={atLimit}>
        <Plus /> Add keyword
      </Button>
      <span className="text-xs text-muted-foreground">
        {tracked.length} / {limit} keywords used
      </span>
      {paused.length > 0 && <UpgradeLink label="Track more keywords" />}
    </div>
  )
}

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: string
  hint: string
}) {
  return (
    <Card>
      <CardHeader>
        <CardDescription className="flex items-center gap-1.5">
          <Icon className="size-3.5" /> {label}
        </CardDescription>
        <CardTitle className="text-2xl tabular-nums">{value}</CardTitle>
      </CardHeader>
      <CardContent className="text-xs text-muted-foreground">{hint}</CardContent>
    </Card>
  )
}

function VolumeChart({ data }: { data: number[] }) {
  const max = Math.max(...data, 1)
  return (
    <div className="flex h-40 items-end gap-1.5">
      {data.map((v, i) => (
        <Tooltip key={i}>
          <TooltipTrigger
            render={
              <div
                className="flex-1 rounded-t-sm bg-primary/80 transition-colors hover:bg-primary"
                style={{ height: `${Math.max(2, (v / max) * 100)}%` }}
              />
            }
          />
          <TooltipContent>
            {14 - i} days ago · {v} mentions
          </TooltipContent>
        </Tooltip>
      ))}
    </div>
  )
}

function PlatformIcon({ platform }: { platform: Platform }) {
  if (platform === 'news') return <Newspaper className="size-4" />
  if (platform === 'youtube') return <CirclePlay className="size-4" />
  return <span className="text-[0.625rem] font-bold">{PLATFORM_LABEL[platform].slice(0, 2)}</span>
}

function MentionRow({ mention: m }: { mention: Mention }) {
  const hasSentiment = useHasFeature('sentiment')
  return (
    <div className="flex gap-3 py-4">
      <Avatar className="size-9">
        <AvatarFallback className={cn(PLATFORM_COLOR[m.platform])}>
          <PlatformIcon platform={m.platform} />
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 text-sm">
          <span className="font-medium">{m.author}</span>
          <span className="text-muted-foreground">{m.handle}</span>
          <span className="text-muted-foreground">· {PLATFORM_LABEL[m.platform]}</span>
          <span className="ml-auto text-xs text-muted-foreground">{m.postedAt}</span>
        </div>
        <p className="mt-1 text-sm">{m.content}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="outline">{m.keyword}</Badge>
          {hasSentiment ? (
            <Badge className={SENTIMENT_STYLE[m.sentiment]}>{m.sentiment}</Badge>
          ) : (
            <Badge variant="outline" className="opacity-60">
              <Lock /> sentiment
            </Badge>
          )}
          <span className="flex items-center gap-1">
            <Eye className="size-3" /> {formatNumber(m.reach)}
          </span>
          <span className="flex items-center gap-1">
            <Heart className="size-3" /> {formatNumber(m.engagement)}
          </span>
        </div>
      </div>
    </div>
  )
}
