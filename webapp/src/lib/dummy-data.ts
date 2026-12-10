// All data in this app is fake. It exists to show how a social listening
// product would gate features and usage behind a billing plan.

export type PlanId = 'free' | 'starter' | 'pro' | 'agency'
export type BillingInterval = 'monthly' | 'yearly'

export type Plan = {
  id: PlanId
  name: string
  description: string
  price: { monthly: number; yearly: number } // USD per month
  limits: {
    keywords: number
    mentionsPerMonth: number
    seats: number
    historyDays: number
  }
  features: {
    sentiment: boolean
    export: boolean
    aiSummary: boolean
  }
  highlights: string[]
}

export const PLANS: Plan[] = [
  {
    id: 'free',
    name: 'Free',
    description: 'Try listening on a single brand.',
    price: { monthly: 0, yearly: 0 },
    limits: { keywords: 2, mentionsPerMonth: 500, seats: 1, historyDays: 7 },
    features: { sentiment: false, export: false, aiSummary: false },
    highlights: ['2 tracked keywords', '500 mentions / month', '7 days of history'],
  },
  {
    id: 'starter',
    name: 'Starter',
    description: 'For small teams watching their brand.',
    price: { monthly: 29, yearly: 24 },
    limits: { keywords: 5, mentionsPerMonth: 5_000, seats: 2, historyDays: 30 },
    features: { sentiment: true, export: false, aiSummary: false },
    highlights: ['5 tracked keywords', '5,000 mentions / month', 'Sentiment analysis', '2 seats'],
  },
  {
    id: 'pro',
    name: 'Pro',
    description: 'Full listening suite for growing brands.',
    price: { monthly: 79, yearly: 66 },
    limits: { keywords: 20, mentionsPerMonth: 50_000, seats: 5, historyDays: 365 },
    features: { sentiment: true, export: true, aiSummary: true },
    highlights: ['20 tracked keywords', '50,000 mentions / month', 'CSV export', 'AI daily summaries', '5 seats'],
  },
  {
    id: 'agency',
    name: 'Agency',
    description: 'Many brands, many clients.',
    price: { monthly: 249, yearly: 207 },
    limits: { keywords: 100, mentionsPerMonth: 250_000, seats: 25, historyDays: 730 },
    features: { sentiment: true, export: true, aiSummary: true },
    highlights: ['100 tracked keywords', '250,000 mentions / month', 'Everything in Pro', '25 seats'],
  },
]

export const getPlan = (id: PlanId) => PLANS.find((p) => p.id === id)!

export type Platform = 'x' | 'reddit' | 'instagram' | 'tiktok' | 'news' | 'youtube'
export type Sentiment = 'positive' | 'neutral' | 'negative'

export type Mention = {
  id: string
  platform: Platform
  author: string
  handle: string
  content: string
  keyword: string
  sentiment: Sentiment
  reach: number
  engagement: number
  postedAt: string // relative label, keeps the dummy data static
}

export const KEYWORDS = ['Brewly', '#brewlycoffee', 'Brewly app', 'cold brew subscription']

export const MENTIONS: Mention[] = [
  {
    id: 'm1',
    platform: 'x',
    author: 'Maya Chen',
    handle: '@mayabrews',
    content: 'Switched to the Brewly subscription last month and honestly my mornings are better. The oat cold brew is unreal.',
    keyword: 'Brewly',
    sentiment: 'positive',
    reach: 12_400,
    engagement: 342,
    postedAt: '12m ago',
  },
  {
    id: 'm2',
    platform: 'reddit',
    author: 'u/caffeine_dad',
    handle: 'r/Coffee',
    content: 'Anyone else having trouble skipping a delivery in the Brewly app? Button just spins forever.',
    keyword: 'Brewly app',
    sentiment: 'negative',
    reach: 3_100,
    engagement: 57,
    postedAt: '38m ago',
  },
  {
    id: 'm3',
    platform: 'instagram',
    author: 'Lena Ortiz',
    handle: '@lena.eats',
    content: 'Sunday setup ☕️ featuring #brewlycoffee and a very cooperative croissant.',
    keyword: '#brewlycoffee',
    sentiment: 'positive',
    reach: 48_900,
    engagement: 2_810,
    postedAt: '1h ago',
  },
  {
    id: 'm4',
    platform: 'news',
    author: 'The Daily Grind',
    handle: 'dailygrind.news',
    content: 'Brewly raises Series A to expand its cold brew subscription into three new markets.',
    keyword: 'cold brew subscription',
    sentiment: 'neutral',
    reach: 210_000,
    engagement: 1_120,
    postedAt: '2h ago',
  },
  {
    id: 'm5',
    platform: 'tiktok',
    author: 'Sam K',
    handle: '@samtastes',
    content: 'Ranking every cold brew subscription so you don’t have to. Brewly at #2, the packaging is too much plastic though.',
    keyword: 'cold brew subscription',
    sentiment: 'neutral',
    reach: 96_300,
    engagement: 7_450,
    postedAt: '3h ago',
  },
  {
    id: 'm6',
    platform: 'x',
    author: 'Jordan Pike',
    handle: '@jpike',
    content: 'Third order from Brewly arrived late again. Support was nice but this is getting old.',
    keyword: 'Brewly',
    sentiment: 'negative',
    reach: 1_870,
    engagement: 23,
    postedAt: '5h ago',
  },
  {
    id: 'm7',
    platform: 'youtube',
    author: 'Bean There',
    handle: 'Bean There (channel)',
    content: 'Full review: Brewly vs. making cold brew at home. Cost breakdown inside.',
    keyword: 'Brewly',
    sentiment: 'neutral',
    reach: 31_200,
    engagement: 940,
    postedAt: '8h ago',
  },
  {
    id: 'm8',
    platform: 'reddit',
    author: 'u/latte_lover',
    handle: 'r/BuyItForLife',
    content: 'Brewly’s reusable bottle program is the only reason I picked them over the others. Love it.',
    keyword: 'Brewly',
    sentiment: 'positive',
    reach: 5_600,
    engagement: 188,
    postedAt: '11h ago',
  },
]

// Mentions per day over the last 14 days, oldest first.
export const MENTION_VOLUME = [
  182, 204, 197, 231, 260, 244, 219, 238, 301, 356, 322, 298, 340, 389,
]

export const WORKSPACE = {
  name: 'Brewly Coffee Co.',
  user: { name: 'Alex Rivera', email: 'alex@brewly.example' },
  usage: {
    mentionsThisPeriod: 4_310,
    seatsUsed: 2,
  },
  periodEnds: 'Jan 1, 2027', // usage reset date (dummy)
}
