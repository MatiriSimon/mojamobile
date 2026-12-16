import { useAppTheme } from '@/hooks/useColorScheme'
import { View, type ViewProps } from 'react-native'

export function ThemedView({ style, ...otherProps }: ViewProps) {
  const theme = useAppTheme()

  return <View style={[{ backgroundColor: theme.background }, style]} {...otherProps} />
}
