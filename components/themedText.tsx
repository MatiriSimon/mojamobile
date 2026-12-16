
import { useAppTheme } from '@/hooks/useColorScheme'
import { Text, type TextProps, StyleSheet } from 'react-native'

export type ThemedTextProps = TextProps & {
  type?: 'default' | 'title' | 'defaultSemiBold' | 'subtitle' | 'link'
}

export function ThemedText({ style, type = 'default', ...rest }: ThemedTextProps) {
  const theme = useAppTheme()

  return (
    <Text
      style={[
        { color: theme.text },
        type === 'default' ? styles.default : undefined,
        type === 'title' ? styles.title : undefined,
        type === 'subtitle' ? styles.subtitle : undefined,
        style,
      ]}
      {...rest}
    />
  )
}

const styles = StyleSheet.create({
  default: { fontSize: 16, lineHeight: 24 },
  title: { fontSize: 32, fontWeight: 'bold', lineHeight: 32 },
  subtitle: { fontSize: 20, fontWeight: 'bold' },
})
