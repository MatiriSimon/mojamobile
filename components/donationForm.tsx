import { useEffect, useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import * as WebBrowser from 'expo-web-browser'
import { Campaign, formatKES } from '@/lib/campaigns'
import { EdgeFunctionError, invokeEdgeFunction } from '@/lib/edgeFunctions'

type PaymentMethod = 'mpesa' | 'paystack'
type DonationStatus = 'pending' | 'successful' | 'failed'
type DonationAttempt = {
  id: string
  payment_status: DonationStatus
  gateway: PaymentMethod
}
type DonationResponse = {
  donation: DonationAttempt
  payment_url: string | null
  message: string
}

function requestKey() {
  return globalThis.crypto?.randomUUID?.() ??
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
      const random = Math.floor(Math.random() * 16)
      return (character === 'x' ? random : (random & 0x3) | 0x8).toString(16)
    })
}

export function DonationForm({ campaign }: { campaign: Campaign }) {
  const [gateway, setGateway] = useState<PaymentMethod>('mpesa')
  const [amount, setAmount] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [donorName, setDonorName] = useState('')
  const [message, setMessage] = useState('')
  const [attempt, setAttempt] = useState<DonationAttempt | null>(null)
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null)
  const [requestId, setRequestId] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [checking, setChecking] = useState(false)
  const [timedOut, setTimedOut] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const attemptId = attempt?.id
  const attemptStatus = attempt?.payment_status

  async function checkStatus(donationId: string) {
    setChecking(true)
    setError('')
    try {
      const result = await invokeEdgeFunction<{ donation: DonationAttempt }>('donation-status', {
        donation_id: donationId,
      })
      setAttempt(result.donation)
      setTimedOut(false)
      if (result.donation.payment_status === 'successful') {
        setNotice('Payment confirmed. Thank you for supporting this campaign!')
      } else if (result.donation.payment_status === 'failed') {
        setNotice('The payment was not completed. You can try again with the same or another payment method.')
        setPaymentUrl(null)
        setRequestId('')
      } else {
        setNotice('Your payment is still pending. Check again in a moment.')
      }
    } catch (statusError) {
      setError(statusError instanceof Error ? statusError.message : 'Could not check the payment status.')
    } finally {
      setChecking(false)
    }
  }

  useEffect(() => {
    if (!attemptId || attemptStatus !== 'pending') return
    let active = true
    let attempts = 0
    const timer = setInterval(async () => {
      if (attempts >= 24) {
        setTimedOut(true)
        clearInterval(timer)
        return
      }
      attempts += 1
      try {
        const result = await invokeEdgeFunction<{ donation: DonationAttempt }>('donation-status', {
          donation_id: attemptId,
        })
        if (!active) return
        setAttempt(result.donation)
        if (result.donation.payment_status !== 'pending') {
          setNotice(result.donation.payment_status === 'successful'
            ? 'Payment confirmed. Thank you for supporting this campaign!'
            : 'The payment was not completed. You can try again.')
          setPaymentUrl(null)
        }
      } catch {
        if (active) setError('We could not confirm the payment status. You can check again manually.')
      }
    }, 5000)
    return () => { active = false; clearInterval(timer) }
  }, [attemptId, attemptStatus])

  async function submit() {
    setError('')
    setNotice('')
    const amountValue = Number(amount)
    if (!Number.isFinite(amountValue) || amountValue <= 0) {
      setError('Enter an amount greater than zero.')
      return
    }
    if (gateway === 'mpesa' && !Number.isInteger(amountValue)) {
      setError('M-Pesa donations must be a whole amount in KES.')
      return
    }
    if (gateway === 'mpesa' && !/^(?:\+?254|0)?[17]\d{8}$/.test(phone.replace(/[\s()-]/g, ''))) {
      setError('Enter a valid Kenyan mobile number, such as 0712345678.')
      return
    }
    if (gateway === 'paystack' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address for Paystack.')
      return
    }
    if (gateway === 'mpesa' && email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address or leave it blank.')
      return
    }

    const key = requestId || requestKey()
    setRequestId(key)
    setSubmitting(true)
    setTimedOut(false)
    try {
      const result = await invokeEdgeFunction<DonationResponse>('donate', {
        campaign_id: campaign.id,
        gateway,
        amount: amountValue,
        phone_number: gateway === 'mpesa' ? phone : null,
        email: email.trim() || null,
        donor_name: donorName.trim() || null,
        message: message.trim() || null,
        request_key: key,
      })
      setAttempt(result.donation)
      setPaymentUrl(result.payment_url)
      setNotice(result.message || (gateway === 'mpesa'
        ? 'Approve the payment request on your phone to complete your donation.'
        : 'Complete the payment in the secure Paystack checkout.'))
      if (result.donation.payment_status === 'failed') setRequestId('')
      if (result.payment_url) {
        try {
          const browserResult = await WebBrowser.openBrowserAsync(result.payment_url)
          if (browserResult.type !== 'opened') {
            setNotice('Checkout was closed. Your donation is not marked successful; check its status before trying again.')
            await checkStatus(result.donation.id)
          }
        } catch {
          setError('Checkout could not be opened. Your donation is still pending; use Check payment status before retrying.')
        }
      }
    } catch (submitError) {
      if (submitError instanceof EdgeFunctionError && submitError.details &&
        typeof submitError.details === 'object' && 'donation' in submitError.details) {
        const details = submitError.details as { donation?: DonationAttempt }
        if (details.donation) {
          setAttempt(details.donation)
          if (details.donation.payment_status === 'failed') setRequestId('')
        }
      }
      setError(submitError instanceof Error ? submitError.message : 'Could not start the payment. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const pending = attempt?.payment_status === 'pending'
  const completed = attempt?.payment_status === 'successful'
  const failed = attempt?.payment_status === 'failed'

  return (
    <View style={styles.container}>
      {!attempt || failed ? (
        <>
          <Text style={styles.label}>Payment method</Text>
          <View style={styles.methods}>
            {(['mpesa', 'paystack'] as const).map((method) => (
              <Pressable
                key={method}
                accessibilityRole="radio"
                accessibilityState={{ selected: gateway === method }}
                onPress={() => setGateway(method)}
                style={[styles.method, gateway === method && styles.methodSelected]}
              >
                <Text style={[styles.methodText, gateway === method && styles.methodTextSelected]}>
                  {method === 'mpesa' ? 'M-Pesa' : 'Paystack'}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.label}>Amount (KES) *</Text>
          <TextInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="e.g. 500" style={styles.input} />
          {gateway === 'mpesa' ? (
            <>
              <Text style={styles.label}>M-Pesa phone number *</Text>
              <TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="0712345678 or +254712345678" style={styles.input} />
              <Text style={styles.help}>We’ll send a payment prompt to this number. Approve it on your phone.</Text>
              <Text style={styles.label}>Email (optional)</Text>
              <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="you@example.com" style={styles.input} />
            </>
          ) : (
            <>
              <Text style={styles.label}>Email *</Text>
              <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="you@example.com" style={styles.input} />
            </>
          )}
          <Text style={styles.label}>Donor name (optional)</Text>
          <TextInput value={donorName} onChangeText={setDonorName} maxLength={100} placeholder="Leave blank to donate anonymously" style={styles.input} />
          <Text style={styles.label}>Message (optional)</Text>
          <TextInput value={message} onChangeText={setMessage} multiline maxLength={500} placeholder="Leave a note for the campaign" style={[styles.input, styles.multiline]} />
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          <Pressable disabled={submitting || campaign.status !== 'active'} onPress={submit} style={[styles.button, submitting && styles.disabled]}>
            {submitting ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>Donate {amount ? formatKES(Number(amount) || 0) : ''}</Text>}
          </Pressable>
          {failed ? <Text style={styles.help}>Previous attempt failed; this retry will create a new payment attempt.</Text> : null}
        </>
      ) : null}

      {pending ? (
        <View style={styles.statusCard}>
          <ActivityIndicator color="#168A67" />
          <Text style={styles.statusTitle}>Payment pending</Text>
          <Text style={styles.help}>{attempt.gateway === 'mpesa'
            ? 'Approve the M-Pesa prompt on your phone. Your donation will only count after M-Pesa confirms it.'
            : 'Complete checkout in Paystack. Your donation will only count after payment is confirmed.'}</Text>
          {paymentUrl ? <Pressable onPress={() => WebBrowser.openBrowserAsync(paymentUrl)} style={styles.secondaryButton}><Text style={styles.secondaryText}>Open Paystack checkout</Text></Pressable> : null}
          <Pressable disabled={checking} onPress={() => checkStatus(attempt.id)} style={styles.secondaryButton}>
            {checking ? <ActivityIndicator color="#176B52" /> : <Text style={styles.secondaryText}>Check payment status</Text>}
          </Pressable>
          {timedOut ? <Text style={styles.warning}>This is taking longer than expected. It’s still pending—not successful. Check again before retrying to avoid duplicate charges.</Text> : null}
          {notice ? <Text style={styles.help}>{notice}</Text> : null}
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        </View>
      ) : null}
      {completed ? (
        <View style={styles.statusCard}>
          <Text style={styles.successTitle}>Thank you for giving!</Text>
          <Text style={styles.help}>Your payment has been confirmed and is now included in the campaign total.</Text>
        </View>
      ) : null}
      {notice && !pending && !completed && !failed ? <Text style={styles.help}>{notice}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  label: { color: '#274A3D', fontWeight: '700', marginTop: 12, marginBottom: 4 },
  methods: { flexDirection: 'row', gap: 10 },
  method: { flex: 1, padding: 13, borderRadius: 9, borderWidth: 1, borderColor: '#DDE5E0', alignItems: 'center', backgroundColor: '#FFFFFF' },
  methodSelected: { borderColor: '#168A67', backgroundColor: '#E8F3EC' },
  methodText: { color: '#5D6A64', fontWeight: '600' },
  methodTextSelected: { color: '#176B52' },
  input: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DDE5E0', borderRadius: 9, padding: 13, color: '#17382C' },
  multiline: { minHeight: 90, textAlignVertical: 'top' },
  help: { color: '#68756F', lineHeight: 21, marginTop: 4 },
  button: { backgroundColor: '#168A67', padding: 15, alignItems: 'center', borderRadius: 10, marginTop: 14 },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  disabled: { opacity: 0.65 },
  error: { color: '#A32E2E', backgroundColor: '#FCECEC', padding: 12, borderRadius: 8, lineHeight: 20, marginTop: 8 },
  statusCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 20, alignItems: 'center', gap: 11 },
  statusTitle: { color: '#A36C13', fontWeight: '800', fontSize: 20 },
  successTitle: { color: '#176B52', fontWeight: '800', fontSize: 21 },
  secondaryButton: { width: '100%', padding: 12, alignItems: 'center', borderWidth: 1, borderColor: '#B9D8CA', borderRadius: 9, marginTop: 4 },
  secondaryText: { color: '#176B52', fontWeight: '700' },
  warning: { color: '#795916', backgroundColor: '#FFF5D9', padding: 12, borderRadius: 8, lineHeight: 20, textAlign: 'center' },
})