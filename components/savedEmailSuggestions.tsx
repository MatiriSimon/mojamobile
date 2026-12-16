import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { useAppTheme } from '@/hooks/useColorScheme'

interface SavedEmailSuggestionsProps {
  email: string
  emails: string[]
  focused: boolean
  onSelect: (email: string) => void
}

export default function SavedEmailSuggestions({
  email,
  emails,
  focused,
  onSelect,
}: SavedEmailSuggestionsProps) {
  const theme = useAppTheme()
  const matchingEmails = emails.filter((savedEmail) =>
    savedEmail.toLowerCase().startsWith(email.trim().toLowerCase())
  )

  if (!focused || matchingEmails.length === 0) return null

  return (
    <View style={[styles.suggestions, { backgroundColor: theme.surface, borderColor: theme.accentBorder }]}>
      {matchingEmails.map((savedEmail) =>
        Platform.OS === 'web' ? (
          <button
            key={savedEmail}
            type="button"
            aria-label={`Use ${savedEmail}`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onSelect(savedEmail)}
            style={{
              display: 'block',
              width: '100%',
              padding: 12,
              border: 0,
              background: 'transparent',
              color: theme.text,
              textAlign: 'left',
              cursor: 'pointer',
              fontFamily: 'inherit',
              fontSize: 16,
            }}
          >
            {savedEmail}
          </button>
        ) : (
          <Pressable
            key={savedEmail}
            accessibilityRole="button"
            accessibilityLabel={`Use ${savedEmail}`}
            onPressIn={() => onSelect(savedEmail)}
            style={styles.suggestion}
          >
            <Text style={{ color: theme.text }}>{savedEmail}</Text>
          </Pressable>
        )
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  suggestions: { borderWidth: 1, borderRadius: 8, marginTop: 4, overflow: 'hidden' },
  suggestion: { padding: 12 },
})
