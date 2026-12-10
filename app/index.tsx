import { Link, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { CampaignCard } from '@/components/campaignsCard'
import { Campaign, fetchCampaigns } from '@/lib/campaigns'

export default function LandingScreen() {
  const router = useRouter()
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    fetchCampaigns({ to: 2 })
      .then(({ campaigns: popular }) => { if (active) setCampaigns(popular) })
      .catch(() => { if (active) setError('We couldn’t load fundraisers. Check your connection and try again.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.nav}>
        <Text style={styles.brand}>moja<Text style={styles.brandAccent}>give</Text></Text>
        <Link href="/login" style={styles.signIn}>Sign in</Link>
      </View>
      <View style={styles.hero}>
        <Text style={styles.eyebrow}>GIVING THAT BRINGS US TOGETHER</Text>
        <Text style={styles.headline}>Small acts.{'\n'}Big change.</Text>
        <Text style={styles.intro}>Discover trusted community fundraisers or start one of your own. Every contribution moves a good idea forward.</Text>
        <View style={styles.heroActions}>
          <Pressable style={styles.primaryButton} onPress={() => router.push('/campaigns/index')}>
            <Text style={styles.primaryButtonText}>Explore fundraisers</Text>
          </Pressable>
          <Link href="/(root)/createCampaign" style={styles.secondaryButton}>Start a fundraiser</Link>
        </View>
      </View>
      <View style={styles.searchBox}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search fundraisers"
          placeholderTextColor="#7A8881"
          returnKeyType="search"
          onSubmitEditing={() => router.push({ pathname: '/campaigns/index', params: { q: search.trim() } })}
          style={styles.searchInput}
          accessibilityLabel="Search fundraisers"
        />
        <Pressable
          onPress={() => router.push({ pathname: '/campaigns/index', params: { q: search.trim() } })}
          style={styles.searchButton}
          accessibilityRole="button"
          accessibilityLabel="Search"
        >
          <Text style={styles.searchButtonText}>Search</Text>
        </Pressable>
      </View>
      <View style={styles.sectionHeading}>
        <View>
          <Text style={styles.sectionLabel}>MAKING AN IMPACT</Text>
          <Text style={styles.sectionTitle}>Popular fundraisers</Text>
        </View>
        <Link href="/campaigns/index" style={styles.allLink}>See all</Link>
      </View>
      {loading ? <ActivityIndicator color="#168A67" style={styles.loading} /> : null}
      {!loading && error ? (
        <View style={styles.stateBox}>
          <Text style={styles.stateText}>{error}</Text>
          <Pressable onPress={() => { setLoading(true); setError(''); fetchCampaigns({ to: 2 }).then(({ campaigns: rows }) => setCampaigns(rows)).catch(() => setError('We couldn’t load fundraisers. Check your connection and try again.')).finally(() => setLoading(false)) }}>
            <Text style={styles.retry}>Try again</Text>
          </Pressable>
        </View>
      ) : null}
      {!loading && !error && campaigns.length === 0 ? (
        <View style={styles.stateBox}><Text style={styles.stateText}>No fundraisers yet. Be the first to start one.</Text></View>
      ) : null}
      {campaigns.map((campaign) => <CampaignCard key={campaign.id} campaign={campaign} />)}
      <View style={styles.footer}>
        <Text style={styles.footerTitle}>Your community can make a difference.</Text>
        <Text style={styles.footerText}>Create a fundraiser and invite people to be part of something meaningful.</Text>
        <Link href="/signup" style={styles.footerLink}>Create an account</Link>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F6F8F6' },
  content: { padding: 20, paddingBottom: 48, maxWidth: 720, width: '100%', alignSelf: 'center' },
  nav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 26 },
  brand: { fontSize: 24, fontWeight: '800', color: '#17382C', letterSpacing: -1 },
  brandAccent: { color: '#168A67' },
  signIn: { color: '#176B52', fontWeight: '700', padding: 10 },
  hero: { backgroundColor: '#E8F3EC', borderRadius: 22, padding: 24, marginBottom: 16 },
  eyebrow: { fontSize: 11, letterSpacing: 1.5, fontWeight: '700', color: '#398166', marginBottom: 14 },
  headline: { color: '#17382C', fontWeight: '800', fontSize: 40, lineHeight: 44, letterSpacing: -1 },
  intro: { fontSize: 16, lineHeight: 24, color: '#50635A', marginTop: 14 },
  heroActions: { gap: 10, marginTop: 22 },
  primaryButton: { backgroundColor: '#168A67', padding: 14, alignItems: 'center', borderRadius: 10 },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  secondaryButton: { textAlign: 'center', color: '#176B52', fontWeight: '700', borderWidth: 1, borderColor: '#9DCAB5', borderRadius: 10, padding: 13, overflow: 'hidden' },
  searchBox: { flexDirection: 'row', borderWidth: 1, borderColor: '#DDE5E0', backgroundColor: '#FFFFFF', borderRadius: 12, padding: 5, marginBottom: 30 },
  searchInput: { flex: 1, paddingHorizontal: 10, color: '#17382C', minWidth: 0 },
  searchButton: { backgroundColor: '#17382C', paddingHorizontal: 18, justifyContent: 'center', borderRadius: 8 },
  searchButtonText: { color: '#FFFFFF', fontWeight: '700' },
  sectionHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 14 },
  sectionLabel: { color: '#398166', fontSize: 11, fontWeight: '700', letterSpacing: 1.2 },
  sectionTitle: { color: '#17382C', fontSize: 24, fontWeight: '800', marginTop: 3 },
  allLink: { color: '#176B52', fontWeight: '700', paddingVertical: 8 },
  loading: { marginVertical: 28 },
  stateBox: { padding: 20, backgroundColor: '#FFFFFF', borderRadius: 12, marginBottom: 16, alignItems: 'center', gap: 8 },
  stateText: { color: '#5D6A64', textAlign: 'center', lineHeight: 22 },
  retry: { color: '#176B52', fontWeight: '700' },
  footer: { backgroundColor: '#17382C', padding: 22, borderRadius: 16, marginTop: 12 },
  footerTitle: { color: '#FFFFFF', fontWeight: '700', fontSize: 19 },
  footerText: { color: '#D4E5DC', lineHeight: 22, marginTop: 8 },
  footerLink: { color: '#A8E0C5', fontWeight: '700', marginTop: 15 },
})
