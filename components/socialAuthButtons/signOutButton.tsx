import { supabase } from '@/lib/supabase'
import React from 'react'
import { Pressable, StyleSheet, Text } from 'react-native'
import { useAppTheme } from '@/hooks/useColorScheme'

async function onSignOutButtonPress() {
  const { error } = await supabase.auth.signOut()

  if (error) {
    console.error('Error signing out:', error)
  }
}

export default function SignOutButton() {
  const theme = useAppTheme()

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onSignOutButtonPress}
      style={[styles.button, { backgroundColor: theme.primary }]}
    >
      <Text style={[styles.label, { color: theme.primaryText }]}>Sign out</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: { borderRadius: 8, paddingHorizontal: 14, paddingVertical: 9, marginTop: 12 },
  label: { fontWeight: '700' },
})