import { Link, useRouterState } from '@tanstack/react-router'
import {
  BarChart3,
  Bell,
  ChevronsUpDown,
  CreditCard,
  Hash,
  LogOut,
  MessageSquareText,
  Radio,
  Settings,
  Sparkles,
  Users,
} from 'lucide-react'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Progress } from '@/components/ui/progress'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar'
import { WORKSPACE } from '@/lib/dummy-data'
import { formatNumber, useSubscription } from '@/lib/subscription'

type NavItem = {
  title: string
  icon: React.ComponentType
  to?: '/mentions' | '/billing'
  badge?: string
}

const LISTENING_NAV: NavItem[] = [
  { title: 'Mentions', icon: MessageSquareText, to: '/mentions', badge: '24' },
  { title: 'Keywords', icon: Hash },
  { title: 'Analytics', icon: BarChart3 },
  { title: 'Alerts', icon: Bell },
]

const WORKSPACE_NAV: NavItem[] = [
  { title: 'Team', icon: Users },
  { title: 'Billing', icon: CreditCard, to: '/billing' },
  { title: 'Settings', icon: Settings },
]

function NavGroup({ label, items }: { label: string; items: NavItem[] }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  return (
    <SidebarGroup>
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.title}>
              {item.to ? (
                <SidebarMenuButton
                  tooltip={item.title}
                  isActive={pathname.startsWith(item.to)}
                  render={<Link to={item.to} />}
                >
                  <item.icon />
                  <span>{item.title}</span>
                </SidebarMenuButton>
              ) : (
                // Not part of the demo: shown so the nav reads like a real product.
                <SidebarMenuButton tooltip={`${item.title} (not in demo)`} disabled className="opacity-50">
                  <item.icon />
                  <span>{item.title}</span>
                </SidebarMenuButton>
              )}
              {item.badge && <SidebarMenuBadge>{item.badge}</SidebarMenuBadge>}
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}

function UsageCard() {
  const { plan, status } = useSubscription()
  const used = WORKSPACE.usage.mentionsThisPeriod
  const limit = plan.limits.mentionsPerMonth
  const pct = Math.min(100, Math.round((used / limit) * 100))

  return (
    <div className="rounded-lg border bg-background p-3 text-xs group-data-[collapsible=icon]:hidden">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-medium">{plan.name} plan</span>
        {status !== 'active' ? (
          <Badge variant="destructive" className="capitalize">{status}</Badge>
        ) : (
          <Badge variant="secondary">Active</Badge>
        )}
      </div>
      <Progress value={pct} />
      <p className="mt-2 text-muted-foreground">
        {formatNumber(used)} / {formatNumber(limit)} mentions this month
      </p>
      {plan.id !== 'agency' && (
        <Link
          to="/billing"
          className="mt-2 inline-flex items-center gap-1 font-medium text-primary hover:underline"
        >
          <Sparkles className="size-3" /> Upgrade
        </Link>
      )}
    </div>
  )
}

function UserMenu() {
  const { name, email } = WORKSPACE.user
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .join('')

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<SidebarMenuButton size="lg" className="data-popup-open:bg-sidebar-accent" />}
          >
            <Avatar className="size-8 rounded-lg">
              <AvatarFallback className="rounded-lg">{initials}</AvatarFallback>
            </Avatar>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">{name}</span>
              <span className="truncate text-xs text-muted-foreground">{email}</span>
            </div>
            <ChevronsUpDown className="ml-auto size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-56">
            <DropdownMenuGroup>
              <DropdownMenuLabel>{WORKSPACE.name}</DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={<Link to="/billing" />}>
              <CreditCard /> Billing
            </DropdownMenuItem>
            <DropdownMenuItem disabled>
              <LogOut /> Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}

export function AppSidebar() {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link to="/mentions" />}>
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                <Radio className="size-4" />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">Hearsay</span>
                <span className="truncate text-xs text-muted-foreground">{WORKSPACE.name}</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavGroup label="Listening" items={LISTENING_NAV} />
        <NavGroup label="Workspace" items={WORKSPACE_NAV} />
      </SidebarContent>
      <SidebarFooter>
        <UsageCard />
        <UserMenu />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
