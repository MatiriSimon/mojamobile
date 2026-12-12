import { Image } from 'expo-image'
import { Link, useLocalSearchParams } from 'expo-router'
import * as Linking from 'expo-linking'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native'
import { ProgressBar } from '@/components/progressBar'
import { Campaign, Donation, campaignProgress, formatKES, isValidImageUrl } from '@/lib/campaigns'
import { invokeEdgeFunction } from '@/lib/edgeFunctions'
import { supabase } from '@/lib/supabase'

type Summary = { total_amount: number; donor_count: number }
type SupportersPage = { supporters: Donation[]; count: number }

export default function CampaignDetailsScreen() {
  const { campaignId } = useLocalSearchParams<{ campaignId: string }>()
  const [campaign, setCampaign] = useState<Campaign | null>(null)
  const [summary, setSummary] = useState<Summary>({ total_amount: 0, donor_count: 0 })
  const [supporters, setSupporters] = useState<Donation[]>([])
  const [count, setCount] = useState(0)
  const [donorsLoaded, setDonorsLoaded] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingDonors, setLoadingDonors] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [campaignError, setCampaignError] = useState('')
  const [donorError, setDonorError] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  const [imageFailed, setImageFailed] = useState(false)
  const acceptingDonations = campaign?.status === 'active' &&
    (!campaign.end_date || campaign.end_date >= new Date().toISOString().slice(0, 10))

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadingDonors(true)
    setCampaign(null)
    setSupporters([])
    setCount(0)
    setDonorsLoaded(false)
    setCampaignError('')
    setDonorError('')

    async function loadCampaign() {
      try {
        const { data, error } = await supabase.from('campaigns')
          .select('id, creator_id, title, description, goal_amount, current_amount, cover_image_url, end_date, status, created_at')
          .eq('id', campaignId)
          .maybeSingle()
        if (error) throw error
        if (!active) return

        setCampaign(data as Campaign | null)
        setSummary({ total_amount: Number(data?.current_amount ?? 0), donor_count: 0 })
        setLoading(false)
        if (!data) return

        try {
          const result = await invokeEdgeFunction<SupportersPage>('campaign-supporters', {
            campaign_id: campaignId,
            p_offset: 0,
          })
          if (!active) return
          setSupporters(result.supporters)
          setCount(result.count)
          setDonorsLoaded(true)
          setSummary((current) => ({ ...current, donor_count: result.count }))
        } catch {
          if (active) setDonorError('The donor list could not be loaded. Please try again.')
        } finally {
          if (active) setLoadingDonors(false)
        }
      } catch {
        if (active) setCampaignError('This campaign could not be loaded. Please try again.')
      } finally {
        if (active) {
          setLoading(false)
          setLoadingDonors(false)
        }
      }
    }

    void loadCampaign()
    return () => { active = false }
  }, [campaignId, retryCount])

  async function loadDonors(offset: number, append: boolean) {
    if (append) setLoadingMore(true)
    else setLoadingDonors(true)
    setDonorError('')
    try {
      const result = await invokeEdgeFunction<SupportersPage>('campaign-supporters', {
        campaign_id: campaignId,
        p_offset: offset,
      })
      setSupporters((current) => {
        if (!append) return result.supporters
        const existingIds = new Set(current.map((donation) => donation.id))
        return [...current, ...result.supporters.filter((donation) => !existingIds.has(donation.id))]
      })
      setCount(result.count)
      setDonorsLoaded(true)
      setSummary((current) => ({ ...current, donor_count: result.count }))
    } catch {
      setDonorError('The donor list could not be loaded. Please try again.')
    } finally {
      setLoadingDonors(false)
      setLoadingMore(false)
    }
  }

  if (loading) return <View style={styles.center}><ActivityIndicator color="#168A67" /></View>
  if (campaignError) {
    return (
      <View style={styles.center}>
        <Text style={styles.body}>{campaignError}</Text>
        <Pressable onPress={() => setRetryCount((value) => value + 1)}>
          <Text style={styles.retry}>Try again</Text>
        </Pressable>
      </View>
    )
  }
  if (!campaign) return <View style={styles.center}><Text style={styles.body}>This campaign could not be found.</Text></View>

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      {isValidImageUrl(campaign.cover_image_url) && !imageFailed ? (
        <Image source={{ uri: campaign.cover_image_url! }} style={styles.image} contentFit="cover" onError={() => setImageFailed(true)} />
      ) : <View style={[styles.image, styles.placeholder]}><Text style={styles.placeholderText}>A community-powered campaign</Text></View>}
      <Text style={styles.title}>{campaign.title}</Text>
      <View style={styles.amountRow}>
        <Text style={styles.amount}>{formatKES(Number(campaign.current_amount))}</Text>
        <Text style={styles.goal}>of {formatKES(Number(campaign.goal_amount))}</Text>
      </View>
      <ProgressBar progress={campaignProgress(campaign)} />
      <Text style={styles.percent}>{Math.round(campaignProgress(campaign))}% of goal</Text>
      {campaign.end_date ? <Text style={styles.endDate}>Campaign ends {new Date(campaign.end_date).toLocaleDateString()}</Text> : null}
      <View style={styles.actions}>
        {acceptingDonations ? <Link href={`/campaigns/${campaign.id}/donate`} style={styles.donate}>Donate to this campaign</Link> : <Text style={styles.closed}>This campaign is closed.</Text>}
        <Pressable onPress={() => Share.share({ message: `${campaign.title} — support this campaign: ${Linking.createURL(`/campaigns/${campaign.id}`)}` })} style={styles.share}>
          <Text style={styles.shareText}>Share campaign</Text>
        </Pressable>
      </View>
      <Text style={styles.sectionTitle}>About this campaign</Text>
      <Text style={styles.description}>{campaign.description || 'The organizer has not added a story yet.'}</Text>
      <View style={styles.supportSummary}>
        <Text style={styles.sectionTitle}>Donors</Text>
        <Text style={styles.summaryAmount}>{formatKES(summary.total_amount)} completed</Text>
        <Text style={styles.summaryCount}>
          {donorsLoaded
            ? `${summary.donor_count} ${summary.donor_count === 1 ? 'donation' : 'donations'}`
            : loadingDonors ? 'Loading donation details…' : 'Donation details unavailable'}
        </Text>
      </View>
      {loadingDonors && supporters.length === 0 ? <ActivityIndicator color="#168A67" style={styles.donorsLoading} /> : null}
      {!loadingDonors && !donorError && supporters.length === 0 ? <Text style={styles.body}>Be the first to support this campaign.</Text> : null}
      {supporters.map((donation) => (
        <View key={donation.id} style={styles.supporter}>
          <View style={styles.supporterInfo}>
            <Text style={styles.donor}>{donation.donor_name?.trim() || 'Anonymous donor'}</Text>
            <Text style={styles.donationDate}>{new Date(donation.created_at).toLocaleDateString()}</Text>
          </View>
          <Text style={styles.donationAmount}>{donation.currency || 'KES'} {Number(donation.amount).toLocaleString('en-KE')}</Text>
        </View>
      ))}
      {donorError ? (
        <View style={styles.donorError}>
          <Text style={styles.error}>{donorError}</Text>
          <Pressable disabled={loadingDonors} onPress={() => loadDonors(0, false)}>
            <Text style={styles.retry}>{loadingDonors ? 'Loading…' : 'Try again'}</Text>
          </Pressable>
        </View>
      ) : null}
      {supporters.length < count ? (
        <Pressable disabled={loadingMore} style={styles.loadMore} onPress={() => loadDonors(supporters.length, true)}>
          {loadingMore ? <ActivityIndicator color="#176B52" /> : <Text style={styles.loadMoreText}>Load more donors</Text>}
        </Pressable>
      ) : null}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F6F8F6' },
  content: { padding: 20, paddingBottom: 48, maxWidth: 720, width: '100%', alignSelf: 'center' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  retry: { color: '#176B52', fontWeight: '700', padding: 8 },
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
  donorsLoading: { marginVertical: 16 },
  donorError: { alignItems: 'center', marginTop: 12 },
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