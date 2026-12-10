import { Image } from 'expo-image'
import { Link } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Campaign, campaignProgress, formatKES, isValidImageUrl } from '@/lib/campaigns'
import { ProgressBar } from '@/components/progressBar'

export function CampaignCard({
  campaign,
  onClose,
  closing = false,
}: {
  campaign: Campaign
  onClose?: () => Promise<void>
  closing?: boolean
}) {
  const [imageFailed, setImageFailed] = useState(false)
  const [confirmingClose, setConfirmingClose] = useState(false)
  const progress = campaignProgress(campaign)
  const isOpen = campaign.status === 'active' &&
    (!campaign.end_date || campaign.end_date >= new Date().toISOString().slice(0, 10))
  return (
    <View style={styles.card}>
      {isValidImageUrl(campaign.cover_image_url) && !imageFailed ? (
        <Image
          source={{ uri: campaign.cover_image_url! }}
          style={styles.image}
          contentFit="cover"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <View style={[styles.image, styles.placeholder]}>
          <Text style={styles.placeholderText}>A community-powered fundraiser</Text>
        </View>
      )}
      <View style={styles.content}>
        <Text style={styles.title}>{campaign.title}</Text>
        <Text numberOfLines={3} style={styles.description}>{campaign.description || 'Support this community fundraiser.'}</Text>
        <ProgressBar progress={progress} />
        <View style={styles.amounts}>
          <Text style={styles.raised}>{formatKES(Number(campaign.raised_amount))} raised</Text>
          <Text style={styles.goal}>of {formatKES(Number(campaign.goal_amount))}</Text>
        </View>
        {campaign.end_date ? (
          <Text style={styles.date}>Ends {new Date(campaign.end_date).toLocaleDateString()}</Text>
        ) : null}
        <View style={styles.actions}>
          <Link href={`/campaigns/${campaign.id}`} style={styles.viewLink}>View fundraiser</Link>
          {isOpen ? <Link href={`/campaigns/${campaign.id}/donate`} style={styles.donateLink}>Donate</Link> : <Text style={styles.closed}>Closed</Text>}
        </View>
        {onClose && campaign.status === 'active' ? (
          <View style={styles.closeActions}>
            {confirmingClose ? (
              <>
                <Text style={styles.confirmText}>Close this fundraiser?</Text>
                <Pressable disabled={closing} onPress={() => { void onClose(); setConfirmingClose(false) }}>
                  <Text style={styles.closeLink}>{closing ? 'Closing…' : 'Confirm'}</Text>
                </Pressable>
                <Pressable disabled={closing} onPress={() => setConfirmingClose(false)}>
                  <Text style={styles.cancelLink}>Cancel</Text>
                </Pressable>
              </>
            ) : (
              <Pressable onPress={() => setConfirmingClose(true)}>
                <Text style={styles.closeLink}>Close fundraiser</Text>
              </Pressable>
            )}
          </View>
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, overflow: 'hidden', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E7ECE9', marginBottom: 16 },
  image: { height: 172, width: '100%', backgroundColor: '#EAF3EE' },
  placeholder: { justifyContent: 'center', alignItems: 'center', padding: 20 },
  placeholderText: { color: '#496359', fontSize: 15, fontWeight: '600' },
  content: { padding: 16, gap: 10 },
  title: { color: '#17382C', fontWeight: '700', fontSize: 19 },
  description: { color: '#5D6A64', lineHeight: 21 },
  amounts: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  raised: { color: '#17382C', fontWeight: '700' },
  goal: { color: '#68756F' },
  date: { color: '#68756F', fontSize: 13 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 4 },
  viewLink: { flex: 1, textAlign: 'center', color: '#176B52', paddingVertical: 11, borderWidth: 1, borderColor: '#B9D8CA', borderRadius: 9, overflow: 'hidden', fontWeight: '600' },
  donateLink: { flex: 1, textAlign: 'center', color: 'white', backgroundColor: '#168A67', paddingVertical: 11, borderRadius: 9, overflow: 'hidden', fontWeight: '700' },
  closed: { flex: 1, textAlign: 'center', color: '#75817B', paddingVertical: 11, fontWeight: '600' },
  closeActions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 14, marginTop: 4 },
  confirmText: { color: '#5D6A64', fontSize: 13 },
  closeLink: { color: '#A32E2E', fontWeight: '700', paddingVertical: 6 },
  cancelLink: { color: '#68756F', fontWeight: '600', paddingVertical: 6 },
})