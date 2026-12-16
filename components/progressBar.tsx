import { StyleSheet, View } from 'react-native'
import { useAppTheme } from '@/hooks/useColorScheme'

export function ProgressBar({ progress }: { progress: number }) {
  const theme = useAppTheme()
  const width = `${Math.min(100, Math.max(0, progress))}%` as `${number}%`
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(progress) }}
      style={[styles.track, { backgroundColor: theme.accentSurface }]}
    >
      <View style={[styles.fill, { width, backgroundColor: theme.primary }]} />
    </View>
  )
}

const styles = StyleSheet.create({
  track: { height: 8, overflow: 'hidden', borderRadius: 8 },
  fill: { height: '100%', borderRadius: 8 },
})