import { useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { CampaignCard } from '@/components/campaignsCard'
import { Campaign, fetchCampaigns } from '@/lib/campaigns'
import { useAppTheme } from '@/hooks/useColorScheme'

const PAGE_SIZE = 9

export default function CampaignDiscoveryScreen() {
  const theme = useAppTheme()
  const params = useLocalSearchParams<{ q?: string }>()
  const [query, setQuery] = useState(typeof params.q === 'string' ? params.q : '')
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    setQuery(typeof params.q === 'string' ? params.q : '')
  }, [params.q])

  useEffect(() => {
    let active = true
    const timer = setTimeout(() => {
      setLoading(true)
      setError('')
      setCampaigns([])
      setCount(0)
      fetchCampaigns({ query, from: 0, to: PAGE_SIZE - 1 })
        .then((result) => {
          if (!active) return
          setCampaigns(result.campaigns)
          setCount(result.count)
        })
        .catch(() => { if (active) setError('Could not load campaigns. Please check your connection and try again.') })
        .finally(() => { if (active) setLoading(false) })
    }, 250)
    return () => { active = false; clearTimeout(timer) }
  }, [query, retryCount])

  async function loadMore() {
    setLoadingMore(true)
    setError('')
    try {
      const result = await fetchCampaigns({ query, from: campaigns.length, to: campaigns.length + PAGE_SIZE - 1 })
      setCampaigns((current) => [...current, ...result.campaigns])
      setCount(result.count)
    } catch {
      setError('More campaigns could not be loaded. Please try again.')
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <ScrollView style={[styles.page, { backgroundColor: theme.background }]} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={[styles.kicker, { color: theme.secondary }]}>DISCOVER</Text>
      <Text style={[styles.heading, { color: theme.text }]}>Campaigns</Text>
      <Text style={[styles.intro, { color: theme.muted }]}>Find a cause you care about and help bring it closer to its goal.</Text>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search by campaign title"
        placeholderTextColor={theme.muted}
        selectionColor={theme.primary}
        style={[styles.search, { backgroundColor: theme.surface, borderColor: theme.accentBorder, color: theme.text }]}
        accessibilityLabel="Search by campaign title"
      />
      {loading ? <ActivityIndicator color={theme.primary} style={styles.loading} /> : null}
      {!loading && !error && campaigns.length === 0 ? (
        <View style={[styles.state, { backgroundColor: theme.surface }]}><Text style={[styles.stateText, { color: theme.muted }]}>{query ? 'No campaigns match your search.' : 'There are no active campaigns right now.'}</Text></View>
      ) : null}
      {campaigns.map((campaign) => <CampaignCard key={campaign.id} campaign={campaign} />)}
      {error ? <View style={[styles.state, { backgroundColor: theme.surface }]}><Text style={[styles.stateText, { color: theme.muted }]}>{error}</Text><Pressable onPress={() => setRetryCount((value) => value + 1)}><Text style={[styles.retry, { color: theme.secondary }]}>Try again</Text></Pressable></View> : null}
      {!loading && campaigns.length > 0 && campaigns.length < count ? (
        <Pressable disabled={loadingMore} style={[styles.moreButton, { backgroundColor: theme.primary }]} onPress={loadMore}>
          {loadingMore ? <ActivityIndicator color={theme.primaryText} /> : <Text style={[styles.moreText, { color: theme.primaryText }]}>Load more</Text>}
        </Pressable>
      ) : null}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: 20, paddingBottom: 48, width: '100%' },
  kicker: { fontSize: 11, letterSpacing: 1.4, fontWeight: '700', marginTop: 8 },
  heading: { fontSize: 32, fontWeight: '800', marginTop: 4 },
  intro: { lineHeight: 22, marginTop: 8, marginBottom: 20 },
  search: { borderWidth: 1, borderRadius: 10, padding: 13, marginBottom: 20 },
  loading: { marginVertical: 36 },
  state: { padding: 24, alignItems: 'center', borderRadius: 12, gap: 8 },
  stateText: { textAlign: 'center', lineHeight: 22 },
  retry: { fontWeight: '700', padding: 8 },
  moreButton: { padding: 14, alignItems: 'center', borderRadius: 10, marginTop: 8 },
  moreText: { fontWeight: '700' },
})
