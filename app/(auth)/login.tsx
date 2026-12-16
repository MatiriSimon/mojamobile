import React, { useState } from 'react'
import { Alert, StyleSheet, View, TextInput, Pressable, Text } from 'react-native'
import { supabase } from '@/lib/supabase'
import { Link } from 'expo-router'
import { useAppTheme } from '@/hooks/useColorScheme'
import { Ionicons } from '@expo/vector-icons'


export default function Login() {
  const theme = useAppTheme()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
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
        <View style={[styles.passwordInput, { backgroundColor: theme.surface, borderColor: theme.accentBorder }]}>
          <TextInput
            onChangeText={(text) => setPassword(text)}
            value={password}
            secureTextEntry={!showPassword}
            placeholder="Password"
            placeholderTextColor={theme.muted}
            autoCapitalize={'none'}
            selectionColor={theme.primary}
            style={[styles.passwordTextInput, { color: theme.text }]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            onPress={() => setShowPassword(!showPassword)}
            hitSlop={8}
            style={styles.visibilityToggle}
          >
            <Ionicons name={showPassword ? 'eye-off' : 'eye'} size={22} color={theme.muted} />
          </Pressable>
        </View>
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
  passwordInput: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8, paddingLeft: 12, paddingRight: 8 },
  passwordTextInput: { flex: 1, paddingVertical: 12 },
  visibilityToggle: { padding: 4 },
  button: { alignItems: 'center', borderRadius: 8, padding: 12 },
  buttonText: { fontWeight: '700' },
  disabled: { opacity: 0.6 },
  link: { marginTop: 15, textAlign: 'center' }
})