import { Link, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { CampaignCard } from '@/components/campaignsCard'
import SignOutButton from '@/components/socialAuthButtons/signOutButton'
import { useAuthContext } from '@/hooks/useAuthContext'
import { Campaign } from '@/lib/campaigns'
import { supabase } from '@/lib/supabase'
import { useAppTheme } from '@/hooks/useColorScheme'

export default function Dashboard() {
  const theme = useAppTheme()
  const { profile, claims, isLoggedIn, isLoading } = useAuthContext()
  const router = useRouter()
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [loadingCampaigns, setLoadingCampaigns] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isLoading && !isLoggedIn) router.replace('/login')
  }, [isLoggedIn, isLoading, router])

  useEffect(() => {
    if (!claims?.sub) return
    let active = true
    supabase.from('campaigns')
      .select('id, creator_id, title, description, goal_amount, current_amount, cover_image_url, end_date, status, created_at')
      .eq('creator_id', claims.sub)
      .order('created_at', { ascending: false })
      .limit(3)
      .then(({ data, error: queryError }) => {
        if (!active) return
        if (queryError) setError(`Your recent campaigns could not be loaded: ${queryError.message}`)
        else setCampaigns((data ?? []) as Campaign[])
        setLoadingCampaigns(false)
      })
    return () => { active = false }
  }, [claims?.sub])

  if (isLoading || !isLoggedIn) return <View style={[styles.center, { backgroundColor: theme.background }]}><ActivityIndicator color={theme.primary} /></View>

  return (
    <ScrollView style={[styles.page, { backgroundColor: theme.background }]} contentContainerStyle={styles.content}>
      <View style={styles.topBar}>
        <Text style={[styles.kicker, { color: theme.secondary }]}>YOUR DASHBOARD</Text>
        <SignOutButton />
      </View>
      <Text style={[styles.heading, { color: theme.text }]}>Welcome{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}</Text>
      <Text style={[styles.intro, { color: theme.muted }]}>Keep your community close and your campaigns moving forward.</Text>
      <View style={styles.actions}>
        <Pressable onPress={() => router.push('/(dashboard)/createCampaign')} style={[styles.primary, { backgroundColor: theme.primary }]}>
          <Text style={[styles.primaryText, { color: theme.primaryText }]}>＋  Create a campaign</Text>
        </Pressable>
        <Link href="/(dashboard)/myCampaigns" style={[styles.secondary, { color: theme.secondary, borderColor: theme.accentBorder }]}>Manage my campaigns</Link>
      </View>
      <View style={styles.sectionHeading}>
        <Text style={[styles.sectionTitle, { color: theme.text }]}>Recent campaigns</Text>
        <Link href="/(dashboard)/myCampaigns" style={[styles.allLink, { color: theme.secondary }]}>See all</Link>
      </View>
      {loadingCampaigns ? <ActivityIndicator color={theme.primary} style={styles.loading} /> : null}
      {!loadingCampaigns && error ? <Text style={[styles.error, { color: theme.danger, backgroundColor: theme.dangerSurface }]}>{error}</Text> : null}
      {!loadingCampaigns && !error && campaigns.length === 0 ? <View style={[styles.empty, { backgroundColor: theme.surface }]}><Text style={[styles.body, { color: theme.muted }]}>Your campaigns will appear here once you create one.</Text></View> : null}
      {campaigns.map((campaign) => <CampaignCard key={campaign.id} campaign={campaign} />)}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: 20, paddingBottom: 48, width: '100%' },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  kicker: { fontSize: 11, letterSpacing: 1.4, fontWeight: '700', marginTop: 8 },
  heading: { fontSize: 30, fontWeight: '800', marginTop: 4 },
  intro: { lineHeight: 22, marginTop: 8 },
  actions: { gap: 10, marginTop: 20, marginBottom: 28 },
  primary: { padding: 14, alignItems: 'center', borderRadius: 10 },
  primaryText: { fontWeight: '700', fontSize: 16 },
  secondary: { textAlign: 'center', fontWeight: '700', borderWidth: 1, borderRadius: 10, padding: 13, overflow: 'hidden' },
  sectionHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  sectionTitle: { fontSize: 21, fontWeight: '800' },
  allLink: { fontWeight: '700', padding: 8 },
  loading: { marginVertical: 28 },
  empty: { padding: 20, borderRadius: 12 },
  body: { textAlign: 'center' },
  error: { padding: 12, borderRadius: 8 },
})
