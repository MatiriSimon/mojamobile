import AsyncStorage from '@react-native-async-storage/async-storage'

const SAVED_EMAILS_KEY = '@mojamobile/saved-login-emails'

export async function loadSavedLoginEmails(): Promise<string[]> {
  const storedEmails = await AsyncStorage.getItem(SAVED_EMAILS_KEY)
  if (!storedEmails) return []

  const parsedEmails: unknown = JSON.parse(storedEmails)
  if (!Array.isArray(parsedEmails) || !parsedEmails.every((item) => typeof item === 'string')) {
    throw new Error('Saved login emails have an invalid format.')
  }

  return parsedEmails
}

export async function saveLoginEmail(email: string): Promise<string[]> {
  const savedEmails = await loadSavedLoginEmails()
  const updatedEmails = [
    email,
    ...savedEmails.filter((savedEmail) => savedEmail.toLowerCase() !== email.toLowerCase()),
  ]

  await AsyncStorage.setItem(SAVED_EMAILS_KEY, JSON.stringify(updatedEmails))
  return updatedEmails
}
