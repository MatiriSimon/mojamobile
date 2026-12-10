import { Link, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native'
import { DonationForm } from '@/components/donationForm'
import { Campaign, formatKES } from '@/lib/campaigns'
import { supabase } from '@/lib/supabase'

export default function DonateScreen() {
  const { campaignId } = useLocalSearchParams<{ campaignId: string }>()
  const [campaign, setCampaign] = useState<Campaign | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    supabase.from('campaigns')
      .select('id, owner_id, title, description, goal_amount, raised_amount, cover_image_url, end_date, status, created_at')
      .eq('id', campaignId)
      .maybeSingle()
      .then(({ data, error: queryError }) => {
        if (!active) return
        if (queryError) setError(`Could not load fundraiser: ${queryError.message}`)
        else if (!data) setError('This fundraiser could not be found.')
        else setCampaign(data as Campaign)
        setLoading(false)
      })
    return () => { active = false }
  }, [campaignId])

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Link href={`/campaigns/${campaignId}`} style={styles.back}>‹  Back to fundraiser</Link>
      {loading ? <ActivityIndicator color="#168A67" style={styles.loading} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {campaign ? (
        <>
          <Text style={styles.kicker}>MAKE A DIFFERENCE</Text>
          <Text style={styles.heading}>Support this fundraiser</Text>
          <View style={styles.campaignSummary}>
            <Text style={styles.campaignTitle}>{campaign.title}</Text>
            <Text style={styles.campaignRaised}>{formatKES(Number(campaign.raised_amount))} raised of {formatKES(Number(campaign.goal_amount))}</Text>
          </View>
          {campaign.status === 'active' && (!campaign.end_date || campaign.end_date >= new Date().toISOString().slice(0, 10))
            ? <DonationForm campaign={campaign} />
            : <Text style={styles.error}>This fundraiser is not accepting donations.</Text>}
          <Text style={styles.security}>Payments are securely processed by M-Pesa or Paystack. We only count confirmed payments.</Text>
        </>
      ) : null}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F6F8F6' },
  content: { padding: 20, paddingBottom: 48, maxWidth: 720, width: '100%', alignSelf: 'center' },
  back: { color: '#176B52', fontWeight: '700', paddingVertical: 10, marginBottom: 12 },
  loading: { marginVertical: 36 },
  kicker: { color: '#398166', fontSize: 11, letterSpacing: 1.4, fontWeight: '700' },
  heading: { color: '#17382C', fontSize: 28, fontWeight: '800', marginTop: 4, marginBottom: 14 },
  campaignSummary: { backgroundColor: '#E8F3EC', padding: 16, borderRadius: 12, marginBottom: 12 },
  campaignTitle: { color: '#17382C', fontWeight: '700', fontSize: 17 },
  campaignRaised: { color: '#50635A', marginTop: 6 },
  error: { color: '#A32E2E', backgroundColor: '#FCECEC', padding: 12, borderRadius: 8, lineHeight: 20, marginVertical: 8 },
  security: { color: '#68756F', fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 18 },
})