import React, { useEffect, useState } from 'react'
import { Alert, StyleSheet, View, TextInput, Pressable, Text } from 'react-native'
import { supabase } from '@/lib/supabase'
import { Link } from 'expo-router'
import { useAppTheme } from '@/hooks/useColorScheme'
import { Ionicons } from '@expo/vector-icons'
import { loadSavedLoginEmails } from '@/utils/savedLoginEmails'
import SavedEmailSuggestions from '@/components/savedEmailSuggestions'

export default function Signup() {
  const theme = useAppTheme()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [savedEmails, setSavedEmails] = useState<string[]>([])
  const [emailFocused, setEmailFocused] = useState(false)

  function selectSavedEmail(savedEmail: string) {
    setEmail(savedEmail)
    setEmailFocused(false)
  }

  useEffect(() => {
    let active = true

    const loadEmails = async () => {
      try {
        const emails = await loadSavedLoginEmails()
        if (active) setSavedEmails(emails)
      } catch (error) {
        console.error('Unable to load saved login emails:', error)
      }
    }

    void loadEmails()
    return () => {
      active = false
    }
  }, [])
  
  async function signUpWithEmail() {
    setLoading(true)
    const {
      data: { session },
      error,
    } = await supabase.auth.signUp({
      email: email,
      password: password,
      options: {
      // This ensures that when they click "Confirm Email", they land back in your app
      emailRedirectTo: 'mojamobile://',
    },
    })

    if (error) Alert.alert(error.message)
    if (!session && !error) 
      {Alert.alert('Please check your inbox for email verification!')}
    setLoading(false)
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <View style={[styles.verticallySpaced, styles.mt20]}>
        <TextInput
          onChangeText={(text) => setEmail(text)}
          value={email}
          placeholder="email@address.com"
          placeholderTextColor={theme.muted}
          autoComplete="email"
          autoCapitalize="none"
          keyboardType="email-address"
          onFocus={() => setEmailFocused(true)}
          onBlur={() => setEmailFocused(false)}
          selectionColor={theme.primary}
          textContentType="emailAddress"
          style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.accentBorder, color: theme.text }]}
        />
        <SavedEmailSuggestions
          email={email}
          emails={savedEmails}
          focused={emailFocused}
          onSelect={selectSavedEmail}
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
            autoComplete="new-password"
            autoCapitalize={'none'}
            selectionColor={theme.primary}
            textContentType="newPassword"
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
          onPress={signUpWithEmail}
          style={[styles.button, { backgroundColor: theme.primary }, loading && styles.disabled]}
        >
          <Text style={[styles.buttonText, { color: theme.primaryText }]}>{loading ? 'Signing up…' : 'Sign up'}</Text>
        </Pressable>
      </View>
      <Link href="./login" style={[styles.link, { color: theme.secondary }]}>
        <Text style={{ color: theme.secondary }}>Already have an account? Sign in</Text>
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



