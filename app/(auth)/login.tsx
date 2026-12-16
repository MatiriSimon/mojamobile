import React, { useState } from 'react'
import { Alert, StyleSheet, View, TextInput, Pressable, Text } from 'react-native'
import { supabase } from '@/lib/supabase'
import { Link } from 'expo-router'
import { useAppTheme } from '@/hooks/useColorScheme'


export default function Login() {
  const theme = useAppTheme()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  async function signInWithEmail() {
    setLoading(true)
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (error) Alert.alert('Sign in failed', error.message)
    } catch (error) {
      Alert.alert(
        'Sign in failed',
        error instanceof Error ? error.message : 'Unable to sign in. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={[styles.verticallySpaced, styles.mt20]}>
        <TextInput
          onChangeText={(text) => setEmail(text)}
          value={email}
          placeholder="email@address.com"
          placeholderTextColor={theme.muted}
          autoCapitalize={'none'}
          selectionColor={theme.primary}
          style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.accentBorder, color: theme.text }]}
        />
      </View>
      <View style={styles.verticallySpaced}>
        <TextInput
          onChangeText={(text) => setPassword(text)}
          value={password}
          secureTextEntry={true}
          placeholder="Password"
          placeholderTextColor={theme.muted}
          autoCapitalize={'none'}
          selectionColor={theme.primary}
          style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.accentBorder, color: theme.text }]}
        />
      </View>
      <View style={[styles.verticallySpaced, styles.mt20]}>
        <Pressable
          accessibilityRole="button"
          disabled={loading}
          onPress={signInWithEmail}
          style={[styles.button, { backgroundColor: theme.primary }, loading && styles.disabled]}
        >
          <Text style={[styles.buttonText, { color: theme.primaryText }]}>{loading ? 'Signing in…' : 'Sign in'}</Text>
        </Pressable>
      </View>
      <Link href="./signup" style={[styles.link, { color: theme.secondary }]}>
        <Text style={{ color: theme.secondary }}>Don not have an account? Sign up</Text>
      </Link>
    </View>
  )
}



const styles = StyleSheet.create({
  container: { marginTop: 40, padding: 12 },
  verticallySpaced: { paddingTop: 4, paddingBottom: 4, alignSelf: 'stretch' },
  mt20: { marginTop: 20 },
  input: { borderWidth: 1, borderRadius: 8, padding: 12 },
  button: { alignItems: 'center', borderRadius: 8, padding: 12 },
  buttonText: { fontWeight: '700' },
  disabled: { opacity: 0.6 },
  link: { marginTop: 15, textAlign: 'center' }
})