import { StyleSheet, View } from 'react-native'

export function ProgressBar({ progress }: { progress: number }) {
  const width = `${Math.min(100, Math.max(0, progress))}%` as `${number}%`
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(progress) }}
      style={styles.track}
    >
      <View style={[styles.fill, { width }]} />
    </View>
  )
}

const styles = StyleSheet.create({
  track: { height: 8, overflow: 'hidden', borderRadius: 8, backgroundColor: '#E5E7EB' },
  fill: { height: '100%', borderRadius: 8, backgroundColor: '#168A67' },
})