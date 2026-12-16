import { Link, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { CampaignCard } from '@/components/campaignsCard'
import { Campaign, fetchCampaigns } from '@/lib/campaigns'
import { useAppTheme } from '@/hooks/useColorScheme'

const PAGE_SIZE = 3

export default function LandingScreen() {
  const theme = useAppTheme()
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
    <ScrollView style={[styles.page, { backgroundColor: theme.background }]} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.nav}>
        <Text style={[styles.brand, { color: theme.text }]}>moja<Text style={{ color: theme.primary }}>give</Text></Text>
          <Link href="/login" style={[styles.signIn, { color: theme.secondary }]}>Sign in</Link>
      </View>
      <View style={[styles.hero, { backgroundColor: theme.accentSurface }]}>
        <Text style={[styles.eyebrow, { color: theme.secondary }]}>GIVING THAT BRINGS US TOGETHER</Text>
        <Text style={[styles.headline, { color: theme.text }]}>Small acts.{'\n'}Big change.</Text>
        <Text style={[styles.intro, { color: theme.muted }]}>Discover trusted community campaigns or start one of your own. Every contribution moves a good idea forward.</Text>
        <View style={styles.heroActions}>
          <Pressable style={[styles.primaryButton, { backgroundColor: theme.primary }]} onPress={() => router.push('/campaigns')}>
            <Text style={[styles.primaryButtonText, { color: theme.primaryText }]}>Explore campaigns</Text>
          </Pressable>
          <Link href="/(dashboard)/createCampaign" style={[styles.secondaryButton, { color: theme.secondary, borderColor: theme.accentBorder }]}>Start a campaign</Link>
        </View>
      </View>
      <View style={[styles.searchBox, { backgroundColor: theme.surface, borderColor: theme.accentBorder }]}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search campaigns"
          placeholderTextColor={theme.muted}
          returnKeyType="search"
          onSubmitEditing={() => router.push({ pathname: '/campaigns', params: { q: search.trim() } })}
          style={[styles.searchInput, { color: theme.text }]}
          accessibilityLabel="Search campaigns"
        />
        <Pressable
          onPress={() => router.push({ pathname: '/campaigns', params: { q: search.trim() } })}
          style={[styles.searchButton, { backgroundColor: theme.primary }]}
          accessibilityRole="button"
          accessibilityLabel="Search"
        >
          <Text style={[styles.searchButtonText, { color: theme.primaryText }]}>Search</Text>
        </Pressable>
      </View>
      <View style={styles.sectionHeading}>
        <View>
          <Text style={[styles.sectionLabel, { color: theme.secondary }]}>MAKING AN IMPACT</Text>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Popular campaigns</Text>
        </View>
        <Link href="/campaigns" style={[styles.allLink, { color: theme.secondary }]}>See all</Link>
      </View>
      {loading ? <ActivityIndicator color={theme.primary} style={styles.loading} /> : null}
      {!loading && error ? (
        <View style={[styles.stateBox, { backgroundColor: theme.surface }]}>
          <Text style={[styles.stateText, { color: theme.muted }]}>{error}</Text>
          <Pressable onPress={() => setRetryCount((value) => value + 1)}>
            <Text style={[styles.retry, { color: theme.secondary }]}>Try again</Text>
          </Pressable>
        </View>
      ) : null}
      {!loading && !error && campaigns.length === 0 ? (
        <View style={[styles.stateBox, { backgroundColor: theme.surface }]}><Text style={[styles.stateText, { color: theme.muted }]}>No campaigns yet. Be the first to start one.</Text></View>
      ) : null}
      {campaigns.map((campaign) => <CampaignCard key={campaign.id} campaign={campaign} />)}
      {!loading && !error && campaigns.length > 0 && campaigns.length < count ? (
        <Pressable disabled={loadingMore} style={[styles.moreButton, { backgroundColor: theme.primary }]} onPress={loadMoreCampaigns}>
          {loadingMore ? <ActivityIndicator color={theme.primaryText} /> : <Text style={[styles.moreButtonText, { color: theme.primaryText }]}>Load more campaigns</Text>}
        </Pressable>
      ) : null}
      <View style={[styles.footer, { backgroundColor: theme.accentSurface }]}>
        <Text style={[styles.footerTitle, { color: theme.text }]}>Your community can make a difference.</Text>
        <Text style={[styles.footerText, { color: theme.muted }]}>Create a campaign and invite people to be part of something meaningful.</Text>
        <Link href="/signup" style={[styles.footerLink, { color: theme.secondary }]}>Create an account</Link>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: 20, paddingBottom: 48, width: '100%' },
  nav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 26 },
  brand: { fontSize: 24, fontWeight: '800', letterSpacing: -1 },
  signIn: { fontWeight: '700', padding: 10 },
  hero: { borderRadius: 22, padding: 24, marginBottom: 16 },
  eyebrow: { fontSize: 11, letterSpacing: 1.5, fontWeight: '700', marginBottom: 14 },
  headline: { fontWeight: '800', fontSize: 40, lineHeight: 44, letterSpacing: -1 },
  intro: { fontSize: 16, lineHeight: 24, marginTop: 14 },
  heroActions: { gap: 10, marginTop: 22 },
  primaryButton: { padding: 14, alignItems: 'center', borderRadius: 10 },
  primaryButtonText: { fontWeight: '700', fontSize: 16 },
  secondaryButton: { textAlign: 'center', fontWeight: '700', borderWidth: 1, borderRadius: 10, padding: 13, overflow: 'hidden' },
  searchBox: { flexDirection: 'row', borderWidth: 1, borderRadius: 12, padding: 5, marginBottom: 30 },
  searchInput: { flex: 1, paddingHorizontal: 10, minWidth: 0 },
  searchButton: { paddingHorizontal: 18, justifyContent: 'center', borderRadius: 8 },
  searchButtonText: { fontWeight: '700' },
  sectionHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 14 },
  sectionLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2 },
  sectionTitle: { fontSize: 24, fontWeight: '800', marginTop: 3 },
  allLink: { fontWeight: '700', paddingVertical: 8 },
  loading: { marginVertical: 28 },
  stateBox: { padding: 20, borderRadius: 12, marginBottom: 16, alignItems: 'center', gap: 8 },
  stateText: { textAlign: 'center', lineHeight: 22 },
  retry: { fontWeight: '700' },
  moreButton: { padding: 14, alignItems: 'center', borderRadius: 10, marginBottom: 16 },
  moreButtonText: { fontWeight: '700' },
  footer: { padding: 22, borderRadius: 16, marginTop: 12 },
  footerTitle: { fontWeight: '700', fontSize: 19 },
  footerText: { lineHeight: 22, marginTop: 8 },
  footerLink: { fontWeight: '700', marginTop: 15 },
})
