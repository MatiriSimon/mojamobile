import { supabase } from '@/lib/supabase'

export type Campaign = {
  id: string
  creator_id: string
  title: string
  description: string
  goal_amount: number
  current_amount: number
  cover_image_url: string | null
  end_date: string | null
  status: 'active' | 'closed'
  created_at: string
}

export type Donation = {
  id: string
  donor_name: string | null
  amount: number
  currency: string
  created_at: string
}

export function formatKES(amount: number) {
  return `KES ${Number(amount || 0).toLocaleString('en-KE', {
    maximumFractionDigits: 0,
  })}`
}

export function campaignProgress(campaign: Pick<Campaign, 'current_amount' | 'goal_amount'>) {
  return Math.min(100, Math.max(0, (Number(campaign.current_amount) / Number(campaign.goal_amount)) * 100))
}

export async function fetchCampaigns({
  query = '',
  from = 0,
  to = 8,
}: {
  query?: string
  from?: number
  to?: number
} = {}) {
  let request = supabase
    .from('campaigns')
    .select('id, creator_id, title, description, goal_amount, current_amount, cover_image_url, end_date, status, created_at', { count: 'exact' })
    .eq('status', 'active')
    .or(`end_date.is.null,end_date.gte.${new Date().toISOString().slice(0, 10)}`)
    .order('current_amount', { ascending: false })
    .range(from, to)

  if (query.trim()) request = request.ilike('title', `%${query.trim()}%`)

  const { data, error, count } = await request
  if (error) throw error

  return { campaigns: (data ?? []) as Campaign[], count: count ?? 0 }
}

export function isValidImageUrl(value: string | null | undefined) {
  if (!value) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}
