import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'expo-router'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { CampaignCard } from '@/components/campaignsCard'
import { useAuthContext } from '@/hooks/useAuthContext'
import { Campaign } from '@/lib/campaigns'
import { invokeEdgeFunction } from '@/lib/edgeFunctions'
import { supabase } from '@/lib/supabase'
import { useAppTheme } from '@/hooks/useColorScheme'

export default function MyCampaignsScreen() {
  const theme = useAppTheme()
  const { claims, isLoggedIn, isLoading } = useAuthContext()
  const router = useRouter()
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [closingId, setClosingId] = useState<string | null>(null)

  const loadCampaigns = useCallback(async () => {
    if (!claims?.sub) return
    setLoading(true)
    setError('')
    const { data, error: queryError } = await supabase
      .from('campaigns')
      .select('id, creator_id, title, description, goal_amount, current_amount, cover_image_url, end_date, status, created_at')
      .eq('creator_id', claims.sub)
      .order('created_at', { ascending: false })
    if (queryError) setError(`Your campaigns could not be loaded: ${queryError.message}`)
    else setCampaigns((data ?? []) as Campaign[])
    setLoading(false)
  }, [claims?.sub])

  async function closeCampaign(campaignId: string) {
    setClosingId(campaignId)
    setError('')
    try {
      await invokeEdgeFunction('close-campaign', { campaign_id: campaignId })
      await loadCampaigns()
    } catch (closeError) {
      setError(closeError instanceof Error ? closeError.message : 'Could not close the campaign.')
    } finally {
      setClosingId(null)
    }
  }

  useEffect(() => {
    if (!isLoading && !isLoggedIn) router.replace('/login')
    if (!isLoading && isLoggedIn) void loadCampaigns()
  }, [claims?.sub, isLoggedIn, isLoading, router, loadCampaigns])

  if (isLoading) return <View style={[styles.center, { backgroundColor: theme.background }]}><ActivityIndicator color={theme.primary} /></View>
  if (!isLoggedIn) return <View style={[styles.center, { backgroundColor: theme.background }]}><ActivityIndicator color={theme.primary} /></View>

  return (
    <ScrollView style={[styles.page, { backgroundColor: theme.background }]} contentContainerStyle={styles.content}>
      <Text style={[styles.kicker, { color: theme.secondary }]}>YOUR IMPACT</Text>
      <Text style={[styles.heading, { color: theme.text }]}>My campaigns</Text>
      {loading ? <ActivityIndicator color={theme.primary} style={styles.loading} /> : null}
      {error ? <View style={[styles.state, { backgroundColor: theme.surface }]}><Text style={[styles.body, { color: theme.muted }]}>{error}</Text><Pressable onPress={loadCampaigns}><Text style={[styles.retry, { color: theme.secondary }]}>Try again</Text></Pressable></View> : null}
      {!loading && !error && campaigns.length === 0 ? <View style={[styles.state, { backgroundColor: theme.surface }]}><Text style={[styles.body, { color: theme.muted }]}>You haven’t created a campaign yet.</Text></View> : null}
      {campaigns.map((campaign) => (
        <CampaignCard
          key={campaign.id}
          campaign={campaign}
          closing={closingId === campaign.id}
          onClose={() => closeCampaign(campaign.id)}
        />
      ))}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: 20, paddingBottom: 48, width: '100%' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  kicker: { fontSize: 11, letterSpacing: 1.4, fontWeight: '700', marginTop: 8 },
  heading: { fontSize: 30, fontWeight: '800', marginBottom: 20, marginTop: 4 },
  loading: { marginVertical: 36 },
  state: { padding: 24, alignItems: 'center', borderRadius: 12, gap: 8 },
  body: { textAlign: 'center', lineHeight: 22 },
  retry: { fontWeight: '700', padding: 8 },
})
