import { Image } from 'expo-image'
import { Link } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Campaign, campaignProgress, formatKES, isValidImageUrl } from '@/lib/campaigns'
import { ProgressBar } from '@/components/progressBar'
import { useAppTheme } from '@/hooks/useColorScheme'

export function CampaignCard({
  campaign,
  onClose,
  closing = false,
}: {
  campaign: Campaign
  onClose?: () => Promise<void>
  closing?: boolean
}) {
  const theme = useAppTheme()
  const [imageFailed, setImageFailed] = useState(false)
  const [confirmingClose, setConfirmingClose] = useState(false)
  const progress = campaignProgress(campaign)
  const isOpen = campaign.status === 'active' &&
    (!campaign.end_date || campaign.end_date >= new Date().toISOString().slice(0, 10))
  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.accentBorder }]}>
      {isValidImageUrl(campaign.cover_image_url) && !imageFailed ? (
        <Image
          source={{ uri: campaign.cover_image_url! }}
          style={styles.image}
          contentFit="cover"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <View style={[styles.image, styles.placeholder, { backgroundColor: theme.surfaceMuted }]}>
          <Text style={[styles.placeholderText, { color: theme.muted }]}>A community-powered campaign</Text>
        </View>
      )}
      <View style={styles.content}>
        <Text style={[styles.title, { color: theme.text }]}>{campaign.title}</Text>
        <Text numberOfLines={3} style={[styles.description, { color: theme.muted }]}>{campaign.description || 'Support this community campaign.'}</Text>
        <ProgressBar progress={progress} />
        <View style={styles.amounts}>
          <Text style={[styles.raised, { color: theme.text }]}>{formatKES(Number(campaign.current_amount))} raised</Text>
          <Text style={{ color: theme.muted }}>of {formatKES(Number(campaign.goal_amount))}</Text>
        </View>
        {campaign.end_date ? (
          <Text style={[styles.date, { color: theme.muted }]}>Ends {new Date(campaign.end_date).toLocaleDateString()}</Text>
        ) : null}
        <View style={styles.actions}>
          <Link href={`/campaigns/${campaign.id}`} style={[styles.viewLink, { color: theme.secondary, borderColor: theme.accentBorder }]}>View campaign</Link>
          {isOpen ? <Link href={`/campaigns/${campaign.id}/donate`} style={[styles.donateLink, { backgroundColor: theme.primary, color: theme.primaryText }]}>Donate</Link> : <Text style={[styles.closed, { color: theme.muted }]}>Closed</Text>}
        </View>
        {onClose && campaign.status === 'active' ? (
          <View style={styles.closeActions}>
            {confirmingClose ? (
              <>
                <Text style={[styles.confirmText, { color: theme.muted }]}>Close this campaign?</Text>
                <Pressable disabled={closing} onPress={() => { void onClose(); setConfirmingClose(false) }}>
                  <Text style={[styles.closeLink, { color: theme.secondary }]}>{closing ? 'Closing…' : 'Confirm'}</Text>
                </Pressable>
                <Pressable disabled={closing} onPress={() => setConfirmingClose(false)}>
                  <Text style={[styles.cancelLink, { color: theme.secondary }]}>Cancel</Text>
                </Pressable>
              </>
            ) : (
              <Pressable onPress={() => setConfirmingClose(true)}>
                <Text style={[styles.closeLink, { color: theme.secondary }]}>Close campaign</Text>
              </Pressable>
            )}
          </View>
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, overflow: 'hidden', borderWidth: 1, marginBottom: 16 },
  image: { height: 172, width: '100%' },
  placeholder: { justifyContent: 'center', alignItems: 'center', padding: 20 },
  placeholderText: { fontSize: 15, fontWeight: '600' },
  content: { padding: 16, gap: 10 },
  title: { fontWeight: '700', fontSize: 19 },
  description: { lineHeight: 21 },
  amounts: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  raised: { fontWeight: '700' },
  date: { fontSize: 13 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 4 },
  viewLink: { flex: 1, textAlign: 'center', paddingVertical: 11, borderWidth: 1, borderRadius: 9, overflow: 'hidden', fontWeight: '600' },
  donateLink: { flex: 1, textAlign: 'center', paddingVertical: 11, borderRadius: 9, overflow: 'hidden', fontWeight: '700' },
  closed: { flex: 1, textAlign: 'center', paddingVertical: 11, fontWeight: '600' },
  closeActions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 14, marginTop: 4 },
  confirmText: { fontSize: 13 },
  closeLink: { fontWeight: '700', paddingVertical: 6 },
  cancelLink: { fontWeight: '600', paddingVertical: 6 },
})