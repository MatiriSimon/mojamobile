import 'react-native-url-polyfill/auto'
import { createClient } from '@supabase/supabase-js'
import { deleteItemAsync, getItemAsync, setItemAsync } from 'expo-secure-store'

const SECURE_STORE_CHUNK_SIZE = 512
const CHUNK_METADATA_SUFFIX = '.chunk-meta'
let chunkSequence = 0

function parseChunkMetadata(metadata: string | null) {
  if (metadata === null) return null

  const separator = metadata.lastIndexOf(':')
  const version = metadata.slice(0, separator)
  const count = Number(metadata.slice(separator + 1))

  if (separator <= 0 || !Number.isSafeInteger(count) || count <= 0) {
    throw new Error('Invalid SecureStore auth session metadata')
  }

  return { version, count }
}

function splitIntoSecureStoreChunks(value: string) {
  const chunks: string[] = []
  let start = 0

  while (start < value.length) {
    let end = Math.min(start + SECURE_STORE_CHUNK_SIZE, value.length)
    const lastCodeUnit = value.charCodeAt(end - 1)
    if (end < value.length && lastCodeUnit >= 0xd800 && lastCodeUnit <= 0xdbff) {
      end--
    }
    chunks.push(value.slice(start, end))
    start = end
  }

  return chunks.length > 0 ? chunks : ['']
}

const ExpoSecureStoreAdapter = {
  async getItem(key: string) {
    const metadata = parseChunkMetadata(await getItemAsync(`${key}${CHUNK_METADATA_SUFFIX}`))
    if (!metadata) return getItemAsync(key)

    const chunks = await Promise.all(
      Array.from({ length: metadata.count }, (_, index) =>
        getItemAsync(`${key}.chunk.${metadata.version}.${index}`)
      )
    )
    if (chunks.some((chunk) => chunk === null)) {
      throw new Error('SecureStore auth session is incomplete')
    }
    return chunks.join('')
  },
  async setItem(key: string, value: string) {
    const metadataKey = `${key}${CHUNK_METADATA_SUFFIX}`
    const previousMetadata = parseChunkMetadata(await getItemAsync(metadataKey))
    const version = `${Date.now()}-${++chunkSequence}`
    const chunks = splitIntoSecureStoreChunks(value)

    await Promise.all(
      chunks.map((chunk, index) =>
        setItemAsync(`${key}.chunk.${version}.${index}`, chunk)
      )
    )
    await setItemAsync(metadataKey, `${version}:${chunks.length}`)
    await deleteItemAsync(key)

    if (previousMetadata) {
      await Promise.all(
        Array.from({ length: previousMetadata.count }, (_, index) =>
          deleteItemAsync(`${key}.chunk.${previousMetadata.version}.${index}`)
        )
      )
    }
  },
  async removeItem(key: string) {
    const metadataKey = `${key}${CHUNK_METADATA_SUFFIX}`
    const metadata = parseChunkMetadata(await getItemAsync(metadataKey))
    await deleteItemAsync(metadataKey)
    await deleteItemAsync(key)

    if (metadata) {
      await Promise.all(
        Array.from({ length: metadata.count }, (_, index) =>
          deleteItemAsync(`${key}.chunk.${metadata.version}.${index}`)
        )
      )
    }
  },
}


export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '',
  {
    auth: {
      storage: ExpoSecureStoreAdapter,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
)






/*
// Mostly needed when your app needs alot of offline susage
//  and you want to use SQLite for storage instead of SecureStore.
//  This is a more advanced setup and may require additional configuration.

import 'react-native-url-polyfill/auto'
import { createClient } from '@supabase/supabase-js'
import { Platform } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? ''
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ''

// Initialize SQLite storage for native platforms
if (Platform.OS !== 'web') {
  try {
    require('expo-sqlite/localStorage/install');
  } catch (e) {
    console.warn('SQLite localStorage not available:', e);
  }
}

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    storage: Platform.OS !== 'web' ? AsyncStorage : typeof localStorage !== 'undefined' ? localStorage : undefined,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
})
  */