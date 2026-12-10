import { Link, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { CampaignCard } from '@/components/campaignsCard'
import SignOutButton from '@/components/socialAuthButtons/signOutButton'
import { useAuthContext } from '@/hooks/useAuthContext'
import { Campaign } from '@/lib/campaigns'
import { supabase } from '@/lib/supabase'

export default function DashboardScreen() {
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
      .select('id, owner_id, title, description, goal_amount, raised_amount, cover_image_url, end_date, status, created_at')
      .eq('owner_id', claims.sub)
      .order('created_at', { ascending: false })
      .limit(3)
      .then(({ data, error: queryError }) => {
        if (!active) return
        if (queryError) setError(`Your recent fundraisers could not be loaded: ${queryError.message}`)
        else setCampaigns((data ?? []) as Campaign[])
        setLoadingCampaigns(false)
      })
    return () => { active = false }
  }, [claims?.sub])

  if (isLoading || !isLoggedIn) return <View style={styles.center}><ActivityIndicator color="#168A67" /></View>

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text style={styles.kicker}>YOUR MOJA DASHBOARD</Text>
      <Text style={styles.heading}>Welcome{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}</Text>
      <Text style={styles.intro}>Keep your community close and your fundraisers moving forward.</Text>
      <View style={styles.actions}>
        <Pressable onPress={() => router.push('/(root)/createCampaign')} style={styles.primary}>
          <Text style={styles.primaryText}>＋  Create a fundraiser</Text>
        </Pressable>
        <Link href="/(root)/myCampaigns" style={styles.secondary}>Manage my fundraisers</Link>
      </View>
      <View style={styles.sectionHeading}>
        <Text style={styles.sectionTitle}>Recent fundraisers</Text>
        <Link href="/(root)/myCampaigns" style={styles.allLink}>See all</Link>
      </View>
      {loadingCampaigns ? <ActivityIndicator color="#168A67" style={styles.loading} /> : null}
      {!loadingCampaigns && error ? <Text style={styles.error}>{error}</Text> : null}
      {!loadingCampaigns && !error && campaigns.length === 0 ? <View style={styles.empty}><Text style={styles.body}>Your fundraisers will appear here once you create one.</Text></View> : null}
      {campaigns.map((campaign) => <CampaignCard key={campaign.id} campaign={campaign} />)}
      <View style={styles.signOut}><SignOutButton /></View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F6F8F6' },
  content: { padding: 20, paddingBottom: 48, maxWidth: 720, width: '100%', alignSelf: 'center' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  kicker: { color: '#398166', fontSize: 11, letterSpacing: 1.4, fontWeight: '700', marginTop: 8 },
  heading: { color: '#17382C', fontSize: 30, fontWeight: '800', marginTop: 4 },
  intro: { color: '#5D6A64', lineHeight: 22, marginTop: 8 },
  actions: { gap: 10, marginTop: 20, marginBottom: 28 },
  primary: { backgroundColor: '#168A67', padding: 14, alignItems: 'center', borderRadius: 10 },
  primaryText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  secondary: { textAlign: 'center', color: '#176B52', fontWeight: '700', borderWidth: 1, borderColor: '#B9D8CA', borderRadius: 10, padding: 13, overflow: 'hidden' },
  sectionHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  sectionTitle: { color: '#17382C', fontSize: 21, fontWeight: '800' },
  allLink: { color: '#176B52', fontWeight: '700', padding: 8 },
  loading: { marginVertical: 28 },
  empty: { padding: 20, backgroundColor: '#FFFFFF', borderRadius: 12 },
  body: { color: '#5D6A64', textAlign: 'center' },
  error: { color: '#A32E2E', backgroundColor: '#FCECEC', padding: 12, borderRadius: 8 },
  signOut: { marginTop: 24 },
})
