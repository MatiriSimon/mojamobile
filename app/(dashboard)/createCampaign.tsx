import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useAuthContext } from '@/hooks/useAuthContext'
import { invokeEdgeFunction } from '@/lib/edgeFunctions'
import { useAppTheme } from '@/hooks/useColorScheme'

export default function CreateCampaignScreen() {
  const theme = useAppTheme()
  const { isLoggedIn, isLoading } = useAuthContext()
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [goal, setGoal] = useState('')
  const [endDate, setEndDate] = useState('')
  const [coverUrl, setCoverUrl] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isLoading && !isLoggedIn) router.replace('/login')
  }, [isLoading, isLoggedIn, router])

  async function submit() {
    setError('')
    const goalAmount = Number(goal)
    if (!title.trim() || !description.trim()) return setError('Add a title and a story for your campaign.')
    if (!Number.isFinite(goalAmount) || goalAmount <= 0) return setError('Enter a goal amount greater than zero.')
    if (endDate && (!/^\d{4}-\d{2}-\d{2}$/.test(endDate) || Number.isNaN(Date.parse(`${endDate}T00:00:00`)) || new Date(`${endDate}T00:00:00`) <= new Date(new Date().toDateString()))) {
      return setError('Enter a future end date in YYYY-MM-DD format.')
    }
    if (coverUrl.trim()) {
      try {
        const url = new URL(coverUrl.trim())
        if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error()
      } catch {
        return setError('Cover image must be a valid web URL beginning with https://.')
      }
    }

    setSubmitting(true)
    try {
      const { campaign } = await invokeEdgeFunction<{ campaign: { id: string } }>('create-campaign', {
        title: title.trim(),
        description: description.trim(),
        goal_amount: goalAmount,
        end_date: endDate || null,
        cover_image_url: coverUrl.trim() || null,
      })
      router.replace(`/campaigns/${campaign.id}`)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Your campaign could not be created. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (isLoading || !isLoggedIn) return <View style={[styles.center, { backgroundColor: theme.background }]}><ActivityIndicator color={theme.primary} /></View>

  return (
    <ScrollView style={[styles.page, { backgroundColor: theme.background }]} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={[styles.kicker, { color: theme.secondary }]}>START SOMETHING GOOD</Text>
      <Text style={[styles.heading, { color: theme.text }]}>Create a campaign</Text>
      <Text style={[styles.text, { color: theme.muted }]}>Tell your community what you’re raising money for. All amounts are in Kenyan shillings.</Text>
      <Text style={[styles.label, { color: theme.text }]}>Campaign title *</Text>
      <TextInput value={title} onChangeText={setTitle} maxLength={100} placeholder="What are you raising money for?" placeholderTextColor={theme.muted} selectionColor={theme.primary} style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.accentBorder, color: theme.text }]} />
      <Text style={[styles.label, { color: theme.text }]}>Your story *</Text>
      <TextInput value={description} onChangeText={setDescription} multiline textAlignVertical="top" maxLength={5000} placeholder="Explain why this matters and how funds will be used." placeholderTextColor={theme.muted} selectionColor={theme.primary} style={[styles.input, styles.multiline, { backgroundColor: theme.surface, borderColor: theme.accentBorder, color: theme.text }]} />
      <Text style={[styles.label, { color: theme.text }]}>Goal amount (KES) *</Text>
      <TextInput value={goal} onChangeText={setGoal} keyboardType="decimal-pad" placeholder="e.g. 50000" placeholderTextColor={theme.muted} selectionColor={theme.primary} style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.accentBorder, color: theme.text }]} />
      <Text style={[styles.label, { color: theme.text }]}>End date (optional)</Text>
      <TextInput value={endDate} onChangeText={setEndDate} placeholder="YYYY-MM-DD" placeholderTextColor={theme.muted} selectionColor={theme.primary} style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.accentBorder, color: theme.text }]} />
      <Text style={[styles.label, { color: theme.text }]}>Cover image URL (optional)</Text>
      <TextInput value={coverUrl} onChangeText={setCoverUrl} autoCapitalize="none" keyboardType="url" placeholder="https://example.com/image.jpg" placeholderTextColor={theme.muted} selectionColor={theme.primary} style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.accentBorder, color: theme.text }]} />
      {error ? <Text accessibilityRole="alert" style={[styles.error, { color: theme.danger, backgroundColor: theme.dangerSurface }]}>{error}</Text> : null}
      <Pressable disabled={submitting} onPress={submit} style={[styles.button, { backgroundColor: theme.primary }, submitting && styles.disabled]}>
        {submitting ? <ActivityIndicator color={theme.primaryText} /> : <Text style={[styles.buttonText, { color: theme.primaryText }]}>Create campaign</Text>}
      </Pressable>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: 20, paddingBottom: 48, width: '100%' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12, padding: 24 },
  kicker: { fontSize: 11, letterSpacing: 1.4, fontWeight: '700', marginTop: 8 },
  heading: { fontSize: 30, fontWeight: '800', marginTop: 4, marginBottom: 8 },
  text: { lineHeight: 22, marginBottom: 18 },
  label: { fontWeight: '700', marginTop: 14, marginBottom: 7 },
  input: { borderWidth: 1, borderRadius: 9, padding: 13 },
  multiline: { minHeight: 140 },
  error: { padding: 12, borderRadius: 8, lineHeight: 20, marginTop: 16 },
  button: { padding: 15, alignItems: 'center', borderRadius: 10, marginTop: 20 },
  buttonText: { fontWeight: '700', fontSize: 16 },
  disabled: { opacity: 0.65 },
})
