import { useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { CampaignCard } from '@/components/campaignsCard'
import { Campaign, fetchCampaigns } from '@/lib/campaigns'

const PAGE_SIZE = 9

export default function CampaignDiscoveryScreen() {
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
        .catch(() => { if (active) setError('Could not load fundraisers. Please check your connection and try again.') })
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
      setError('More fundraisers could not be loaded. Please try again.')
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.kicker}>DISCOVER</Text>
      <Text style={styles.heading}>Fundraisers</Text>
      <Text style={styles.intro}>Find a cause you care about and help bring it closer to its goal.</Text>
      <TextInput value={query} onChangeText={setQuery} placeholder="Search by fundraiser title" style={styles.search} accessibilityLabel="Search by fundraiser title" />
      {loading ? <ActivityIndicator color="#168A67" style={styles.loading} /> : null}
      {!loading && !error && campaigns.length === 0 ? (
        <View style={styles.state}><Text style={styles.stateText}>{query ? 'No fundraisers match your search.' : 'There are no active fundraisers right now.'}</Text></View>
      ) : null}
      {campaigns.map((campaign) => <CampaignCard key={campaign.id} campaign={campaign} />)}
      {error ? <View style={styles.state}><Text style={styles.stateText}>{error}</Text><Pressable onPress={() => setRetryCount((value) => value + 1)}><Text style={styles.retry}>Try again</Text></Pressable></View> : null}
      {!loading && campaigns.length > 0 && campaigns.length < count ? (
        <Pressable disabled={loadingMore} style={styles.moreButton} onPress={loadMore}>
          {loadingMore ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.moreText}>Load more</Text>}
        </Pressable>
      ) : null}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F6F8F6' },
  content: { padding: 20, paddingBottom: 48, maxWidth: 720, width: '100%', alignSelf: 'center' },
  kicker: { color: '#398166', fontSize: 11, letterSpacing: 1.4, fontWeight: '700', marginTop: 8 },
  heading: { color: '#17382C', fontSize: 32, fontWeight: '800', marginTop: 4 },
  intro: { color: '#5D6A64', lineHeight: 22, marginTop: 8, marginBottom: 20 },
  search: { backgroundColor: '#FFFFFF', borderColor: '#DDE5E0', borderWidth: 1, borderRadius: 10, padding: 13, color: '#17382C', marginBottom: 20 },
  loading: { marginVertical: 36 },
  state: { padding: 24, alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 12, gap: 8 },
  stateText: { color: '#5D6A64', textAlign: 'center', lineHeight: 22 },
  retry: { color: '#176B52', fontWeight: '700', padding: 8 },
  moreButton: { backgroundColor: '#17382C', padding: 14, alignItems: 'center', borderRadius: 10, marginTop: 8 },
  moreText: { color: '#FFFFFF', fontWeight: '700' },
})
