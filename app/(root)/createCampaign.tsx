import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useAuthContext } from '@/hooks/useAuthContext'
import { invokeEdgeFunction } from '@/lib/edgeFunctions'

export default function CreateCampaignScreen() {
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
    if (!title.trim() || !description.trim()) return setError('Add a title and a story for your fundraiser.')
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
      setError(submitError instanceof Error ? submitError.message : 'Your fundraiser could not be created. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (isLoading || !isLoggedIn) return <View style={styles.center}><ActivityIndicator color="#168A67" /></View>

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.kicker}>START SOMETHING GOOD</Text>
      <Text style={styles.heading}>Create a fundraiser</Text>
      <Text style={styles.text}>Tell your community what you’re raising money for. All amounts are in Kenyan shillings.</Text>
      <Text style={styles.label}>Fundraiser title *</Text>
      <TextInput value={title} onChangeText={setTitle} maxLength={100} placeholder="What are you raising money for?" style={styles.input} />
      <Text style={styles.label}>Your story *</Text>
      <TextInput value={description} onChangeText={setDescription} multiline textAlignVertical="top" maxLength={5000} placeholder="Explain why this matters and how funds will be used." style={[styles.input, styles.multiline]} />
      <Text style={styles.label}>Goal amount (KES) *</Text>
      <TextInput value={goal} onChangeText={setGoal} keyboardType="decimal-pad" placeholder="e.g. 50000" style={styles.input} />
      <Text style={styles.label}>End date (optional)</Text>
      <TextInput value={endDate} onChangeText={setEndDate} placeholder="YYYY-MM-DD" style={styles.input} />
      <Text style={styles.label}>Cover image URL (optional)</Text>
      <TextInput value={coverUrl} onChangeText={setCoverUrl} autoCapitalize="none" keyboardType="url" placeholder="https://example.com/image.jpg" style={styles.input} />
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <Pressable disabled={submitting} onPress={submit} style={[styles.button, submitting && styles.disabled]}>
        {submitting ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>Create fundraiser</Text>}
      </Pressable>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F6F8F6' },
  content: { padding: 20, paddingBottom: 48, maxWidth: 720, width: '100%', alignSelf: 'center' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12, padding: 24 },
  kicker: { color: '#398166', fontSize: 11, letterSpacing: 1.4, fontWeight: '700', marginTop: 8 },
  heading: { color: '#17382C', fontSize: 30, fontWeight: '800', marginTop: 4, marginBottom: 8 },
  text: { color: '#5D6A64', lineHeight: 22, marginBottom: 18 },
  label: { color: '#274A3D', fontWeight: '700', marginTop: 14, marginBottom: 7 },
  input: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E0', borderRadius: 9, padding: 13, color: '#17382C' },
  multiline: { minHeight: 140 },
  error: { color: '#A32E2E', backgroundColor: '#FCECEC', padding: 12, borderRadius: 8, lineHeight: 20, marginTop: 16 },
  button: { backgroundColor: '#168A67', padding: 15, alignItems: 'center', borderRadius: 10, marginTop: 20 },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  disabled: { opacity: 0.65 },
})
