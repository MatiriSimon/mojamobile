import { Link, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native'
import { DonationForm } from '@/components/donationForm'
import { Campaign, formatKES } from '@/lib/campaigns'
import { supabase } from '@/lib/supabase'
import { useAppTheme } from '@/hooks/useColorScheme'

export default function DonateScreen() {
  const theme = useAppTheme()
  const { campaignId } = useLocalSearchParams<{ campaignId: string }>()
  const [campaign, setCampaign] = useState<Campaign | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    supabase.from('campaigns')
      .select('id, creator_id, title, description, goal_amount, current_amount, cover_image_url, end_date, status, created_at')
      .eq('id', campaignId)
      .maybeSingle()
      .then(({ data, error: queryError }) => {
        if (!active) return
        if (queryError) setError(`Could not load campaign: ${queryError.message}`)
        else if (!data) setError('This campaign could not be found.')
        else setCampaign(data as Campaign)
        setLoading(false)
      })
    return () => { active = false }
  }, [campaignId])

  return (
    <ScrollView style={[styles.page, { backgroundColor: theme.background }]} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Link href={`/campaigns/${campaignId}`} style={[styles.back, { color: theme.secondary }]}>‹  Back to campaign</Link>
      {loading ? <ActivityIndicator color={theme.primary} style={styles.loading} /> : null}
      {error ? <Text style={[styles.error, { color: theme.danger, backgroundColor: theme.dangerSurface }]}>{error}</Text> : null}
      {campaign ? (
        <>
          <Text style={[styles.kicker, { color: theme.secondary }]}>MAKE A DIFFERENCE</Text>
          <Text style={[styles.heading, { color: theme.text }]}>Support this campaign</Text>
          <View style={[styles.campaignSummary, { backgroundColor: theme.accentSurface }]}>
            <Text style={[styles.campaignTitle, { color: theme.text }]}>{campaign.title}</Text>
            <Text style={[styles.campaignRaised, { color: theme.muted }]}>{formatKES(Number(campaign.current_amount))} raised of {formatKES(Number(campaign.goal_amount))}</Text>
          </View>
          {campaign.status === 'active' && (!campaign.end_date || campaign.end_date >= new Date().toISOString().slice(0, 10))
            ? <DonationForm campaign={campaign} />
            : <Text style={[styles.error, { color: theme.danger, backgroundColor: theme.dangerSurface }]}>This campaign is not accepting donations.</Text>}
          <Text style={[styles.security, { color: theme.muted }]}>Payments are securely processed by M-Pesa or Paystack. We only count confirmed payments.</Text>
        </>
      ) : null}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: 20, paddingBottom: 48, width: '100%' },
  back: { fontWeight: '700', paddingVertical: 10, marginBottom: 12 },
  loading: { marginVertical: 36 },
  kicker: { fontSize: 11, letterSpacing: 1.4, fontWeight: '700' },
  heading: { fontSize: 28, fontWeight: '800', marginTop: 4, marginBottom: 14 },
  campaignSummary: { padding: 16, borderRadius: 12, marginBottom: 12 },
  campaignTitle: { fontWeight: '700', fontSize: 17 },
  campaignRaised: { marginTop: 6 },
  error: { padding: 12, borderRadius: 8, lineHeight: 20, marginVertical: 8 },
  security: { fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 18 },
})