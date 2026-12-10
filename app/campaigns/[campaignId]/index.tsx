import { Image } from 'expo-image'
import { Link, useLocalSearchParams } from 'expo-router'
import * as Linking from 'expo-linking'
import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native'
import { ProgressBar } from '@/components/progressBar'
import { Campaign, Donation, campaignProgress, formatKES, isValidImageUrl } from '@/lib/campaigns'
import { supabase } from '@/lib/supabase'

const SUPPORTERS_PAGE_SIZE = 5

type Summary = { total_amount: number; donor_count: number }

export default function CampaignDetailsScreen() {
  const { campaignId } = useLocalSearchParams<{ campaignId: string }>()
  const [campaign, setCampaign] = useState<Campaign | null>(null)
  const [summary, setSummary] = useState<Summary>({ total_amount: 0, donor_count: 0 })
  const [supporters, setSupporters] = useState<Donation[]>([])
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [imageFailed, setImageFailed] = useState(false)
  const acceptingDonations = campaign?.status === 'active' &&
    (!campaign.end_date || campaign.end_date >= new Date().toISOString().slice(0, 10))

  const loadCampaign = useCallback(async () => {
    const [campaignResult, summaryResult, donationResult] = await Promise.all([
      supabase.from('campaigns')
        .select('id, owner_id, title, description, goal_amount, raised_amount, cover_image_url, end_date, status, created_at')
        .eq('id', campaignId)
        .maybeSingle(),
      supabase.rpc('campaign_support_summary', { p_campaign_id: campaignId }),
      supabase.rpc('campaign_recent_supporters', {
        p_campaign_id: campaignId,
        p_limit: SUPPORTERS_PAGE_SIZE,
        p_offset: 0,
      }),
    ])
    if (campaignResult.error) throw campaignResult.error
    if (summaryResult.error) throw summaryResult.error
    if (donationResult.error) throw donationResult.error
    setCampaign(campaignResult.data as Campaign | null)
    const row = Array.isArray(summaryResult.data) ? summaryResult.data[0] : summaryResult.data
    if (row) setSummary({ total_amount: Number(row.total_amount), donor_count: Number(row.donor_count) })
    setSupporters((donationResult.data ?? []) as Donation[])
    setCount(Number(row?.donor_count ?? 0))
  }, [campaignId])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    loadCampaign()
      .catch(() => { if (active) setError('This fundraiser could not be loaded. Please try again.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [loadCampaign])

  async function loadMoreSupporters() {
    setLoadingMore(true)
    setError('')
    try {
      const { data, error: queryError } = await supabase.rpc('campaign_recent_supporters', {
        p_campaign_id: campaignId,
        p_limit: SUPPORTERS_PAGE_SIZE,
        p_offset: supporters.length,
      })
      if (queryError) setError('More supporters could not be loaded. Please try again.')
      else setSupporters((current) => [...current, ...((data ?? []) as Donation[])])
    } catch {
      setError('More supporters could not be loaded. Please try again.')
    } finally {
      setLoadingMore(false)
    }
  }

  if (loading) return <View style={styles.center}><ActivityIndicator color="#168A67" /></View>
  if (error && !campaign) return <View style={styles.center}><Text style={styles.body}>{error}</Text></View>
  if (!campaign) return <View style={styles.center}><Text style={styles.body}>This fundraiser could not be found.</Text></View>

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      {isValidImageUrl(campaign.cover_image_url) && !imageFailed ? (
        <Image source={{ uri: campaign.cover_image_url! }} style={styles.image} contentFit="cover" onError={() => setImageFailed(true)} />
      ) : <View style={[styles.image, styles.placeholder]}><Text style={styles.placeholderText}>A community-powered fundraiser</Text></View>}
      <Text style={styles.title}>{campaign.title}</Text>
      <View style={styles.amountRow}>
        <Text style={styles.amount}>{formatKES(Number(campaign.raised_amount))}</Text>
        <Text style={styles.goal}>of {formatKES(Number(campaign.goal_amount))}</Text>
      </View>
      <ProgressBar progress={campaignProgress(campaign)} />
      <Text style={styles.percent}>{Math.round(campaignProgress(campaign))}% of goal</Text>
      {campaign.end_date ? <Text style={styles.endDate}>Fundraiser ends {new Date(campaign.end_date).toLocaleDateString()}</Text> : null}
      <View style={styles.actions}>
        {acceptingDonations ? <Link href={`/campaigns/${campaign.id}/donate`} style={styles.donate}>Donate to this fundraiser</Link> : <Text style={styles.closed}>This fundraiser is closed.</Text>}
        <Pressable onPress={() => Share.share({ message: `${campaign.title} — support this fundraiser: ${Linking.createURL(`/campaigns/${campaign.id}`)}` })} style={styles.share}>
          <Text style={styles.shareText}>Share fundraiser</Text>
        </Pressable>
      </View>
      <Text style={styles.sectionTitle}>About this fundraiser</Text>
      <Text style={styles.description}>{campaign.description || 'The organizer has not added a story yet.'}</Text>
      <View style={styles.supportSummary}>
        <Text style={styles.sectionTitle}>Supporters</Text>
        <Text style={styles.summaryAmount}>{formatKES(summary.total_amount)} completed</Text>
        <Text style={styles.summaryCount}>{summary.donor_count} {summary.donor_count === 1 ? 'donation' : 'donations'}</Text>
      </View>
      {supporters.length === 0 ? <Text style={styles.body}>Be the first to support this fundraiser.</Text> : null}
      {supporters.map((donation) => (
        <View key={donation.id} style={styles.supporter}>
          <View style={styles.supporterInfo}>
            <Text style={styles.donor}>{donation.donor_name?.trim() || 'Anonymous donor'}</Text>
            <Text style={styles.donationDate}>{new Date(donation.created_at).toLocaleDateString()}</Text>
          </View>
          <Text style={styles.donationAmount}>{donation.currency || 'KES'} {Number(donation.amount).toLocaleString('en-KE')}</Text>
        </View>
      ))}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {supporters.length < count ? (
        <Pressable disabled={loadingMore} style={styles.loadMore} onPress={loadMoreSupporters}>
          {loadingMore ? <ActivityIndicator color="#176B52" /> : <Text style={styles.loadMoreText}>Load more supporters</Text>}
        </Pressable>
      ) : null}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F6F8F6' },
  content: { padding: 20, paddingBottom: 48, maxWidth: 720, width: '100%', alignSelf: 'center' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  image: { width: '100%', height: 230, borderRadius: 16, backgroundColor: '#EAF3EE', marginBottom: 20 },
  placeholder: { justifyContent: 'center', alignItems: 'center' },
  placeholderText: { color: '#496359', fontSize: 15, fontWeight: '600' },
  title: { color: '#17382C', fontWeight: '800', fontSize: 28, lineHeight: 34 },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', gap: 7, marginTop: 16 },
  amount: { color: '#17382C', fontWeight: '800', fontSize: 24 },
  goal: { color: '#68756F' },
  percent: { color: '#176B52', fontWeight: '700', marginTop: 8 },
  endDate: { color: '#68756F', marginTop: 8 },
  actions: { gap: 10, marginTop: 20, marginBottom: 28 },
  donate: { textAlign: 'center', color: '#FFFFFF', backgroundColor: '#168A67', fontSize: 16, fontWeight: '700', padding: 15, borderRadius: 10, overflow: 'hidden' },
  closed: { textAlign: 'center', color: '#6A736F', padding: 12 },
  share: { padding: 13, alignItems: 'center', borderWidth: 1, borderColor: '#B9D8CA', borderRadius: 10 },
  shareText: { color: '#176B52', fontWeight: '700' },
  sectionTitle: { color: '#17382C', fontSize: 21, fontWeight: '800', marginBottom: 10 },
  description: { color: '#45584E', fontSize: 16, lineHeight: 25 },
  supportSummary: { marginTop: 30, marginBottom: 12 },
  summaryAmount: { color: '#17382C', fontWeight: '700', fontSize: 17 },
  summaryCount: { color: '#68756F', marginTop: 3 },
  supporter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#E4EAE6' },
  supporterInfo: { gap: 3 },
  donor: { color: '#24483A', fontWeight: '700' },
  donationDate: { color: '#75817B', fontSize: 12 },
  donationAmount: { color: '#176B52', fontWeight: '700' },
  body: { color: '#5D6A64', lineHeight: 22, textAlign: 'center' },
  error: { color: '#A32E2E', marginTop: 12 },
  loadMore: { alignItems: 'center', padding: 14, marginTop: 8 },
  loadMoreText: { color: '#176B52', fontWeight: '700' },
})