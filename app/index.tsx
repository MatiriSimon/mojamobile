import { Link, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { CampaignCard } from '@/components/campaignsCard'
import { Campaign, fetchCampaigns } from '@/lib/campaigns'

const PAGE_SIZE = 3

export default function LandingScreen() {
  const router = useRouter()
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [count, setCount] = useState(0)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    fetchCampaigns({ from: 0, to: PAGE_SIZE - 1 })
      .then((result) => {
        if (!active) return
        setCampaigns(result.campaigns)
        setCount(result.count)
      })
      .catch(() => { if (active) setError('We couldn’t load campaigns. Check your connection and try again.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [retryCount])

  async function loadMoreCampaigns() {
    setLoadingMore(true)
    setError('')
    try {
      const result = await fetchCampaigns({
        from: campaigns.length,
        to: campaigns.length + PAGE_SIZE - 1,
      })
      setCampaigns((current) => {
        const existingIds = new Set(current.map((campaign) => campaign.id))
        return [...current, ...result.campaigns.filter((campaign) => !existingIds.has(campaign.id))]
      })
      setCount(result.count)
    } catch {
      setError('More campaigns could not be loaded. Please try again.')
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.nav}>
        <Text style={styles.brand}>moja<Text style={styles.brandAccent}>give</Text></Text>
        <Link href="/login" style={styles.signIn}>Sign in</Link>
      </View>
      <View style={styles.hero}>
        <Text style={styles.eyebrow}>GIVING THAT BRINGS US TOGETHER</Text>
        <Text style={styles.headline}>Small acts.{'\n'}Big change.</Text>
        <Text style={styles.intro}>Discover trusted community campaigns or start one of your own. Every contribution moves a good idea forward.</Text>
        <View style={styles.heroActions}>
          <Pressable style={styles.primaryButton} onPress={() => router.push('/campaigns')}>
            <Text style={styles.primaryButtonText}>Explore campaigns</Text>
          </Pressable>
          <Link href="/(root)/createCampaign" style={styles.secondaryButton}>Start a campaign</Link>
        </View>
      </View>
      <View style={styles.searchBox}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search campaigns"
          placeholderTextColor="#7A8881"
          returnKeyType="search"
          onSubmitEditing={() => router.push({ pathname: '/campaigns', params: { q: search.trim() } })}
          style={styles.searchInput}
          accessibilityLabel="Search campaigns"
        />
        <Pressable
          onPress={() => router.push({ pathname: '/campaigns', params: { q: search.trim() } })}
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
          <Text style={styles.sectionTitle}>Popular campaigns</Text>
        </View>
        <Link href="/campaigns" style={styles.allLink}>See all</Link>
      </View>
      {loading ? <ActivityIndicator color="#168A67" style={styles.loading} /> : null}
      {!loading && error ? (
        <View style={styles.stateBox}>
          <Text style={styles.stateText}>{error}</Text>
          <Pressable onPress={() => setRetryCount((value) => value + 1)}>
            <Text style={styles.retry}>Try again</Text>
          </Pressable>
        </View>
      ) : null}
      {!loading && !error && campaigns.length === 0 ? (
        <View style={styles.stateBox}><Text style={styles.stateText}>No campaigns yet. Be the first to start one.</Text></View>
      ) : null}
      {campaigns.map((campaign) => <CampaignCard key={campaign.id} campaign={campaign} />)}
      {!loading && !error && campaigns.length > 0 && campaigns.length < count ? (
        <Pressable disabled={loadingMore} style={styles.moreButton} onPress={loadMoreCampaigns}>
          {loadingMore ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.moreButtonText}>Load more campaigns</Text>}
        </Pressable>
      ) : null}
      <View style={styles.footer}>
        <Text style={styles.footerTitle}>Your community can make a difference.</Text>
        <Text style={styles.footerText}>Create a campaign and invite people to be part of something meaningful.</Text>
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
  moreButton: { backgroundColor: '#17382C', padding: 14, alignItems: 'center', borderRadius: 10, marginBottom: 16 },
  moreButtonText: { color: '#FFFFFF', fontWeight: '700' },
  footer: { backgroundColor: '#17382C', padding: 22, borderRadius: 16, marginTop: 12 },
  footerTitle: { color: '#FFFFFF', fontWeight: '700', fontSize: 19 },
  footerText: { color: '#D4E5DC', lineHeight: 22, marginTop: 8 },
  footerLink: { color: '#A8E0C5', fontWeight: '700', marginTop: 15 },
})
