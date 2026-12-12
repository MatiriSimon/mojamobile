import { AuthContext, Profile } from '@/hooks/useAuthContext'
import { supabase } from '@/lib/supabase'
import { PropsWithChildren, useEffect, useState } from 'react'

export default function AuthProvider({ children }: PropsWithChildren) {
  const [claims, setClaims] = useState<Record<string, any> | undefined | null>()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [isAuthLoading, setIsAuthLoading] = useState(true)
  const [isProfileLoading, setIsProfileLoading] = useState(false)
  const isLoading = isAuthLoading || isProfileLoading

  // Fetch the claims once, and subscribe to auth state changes
  useEffect(() => {
    let claimsRequestId = 0

    const fetchClaims = async (requestId: number) => {
      try {
        const { data, error } = await supabase.auth.getClaims()
        if (requestId !== claimsRequestId) return
        if (error) console.error('Error fetching claims:', error)
        setClaims(data?.claims ?? null)
      } catch (error) {
        if (requestId !== claimsRequestId) return
        console.error('Error fetching claims:', error)
        setClaims(null)
      } finally {
        if (requestId === claimsRequestId) setIsAuthLoading(false)
      }
    }

    void fetchClaims(++claimsRequestId)

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, _session) => {
      console.log('Auth state changed:', { event: _event })
      if (_event === 'SIGNED_OUT') {
        claimsRequestId++
        setClaims(null)
        setIsAuthLoading(false)
      } else {
        const requestId = ++claimsRequestId
        setTimeout(() => {
          if (requestId === claimsRequestId) {
            void fetchClaims(requestId)
          }
        }, 0)
      }
    })

    // Cleanup subscription on unmount
    return () => {
      subscription.unsubscribe()
    }
  }, [])

  // Fetch the profile when the claims change
  // NOTE: sub in full is subject, which is the unique identifier for the user in Supabase
  // _event and _session with underscores means even if they are not used, will not throw an error for unused variables
  // even without the underscore, it will not throw an error for unused variables, but it's a convention to indicate that they are intentionally unused
  // in fact __session is used in the onAuthStateChange callback, but we don't need it here, so we can ignore it
  useEffect(() => {
    let active = true
    const fetchProfile = async () => {
      if (!claims?.sub) {
        setProfile(null)
        setIsProfileLoading(false)
        return
      }

      setIsProfileLoading(true)
      setProfile(null)
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', claims.sub)
          .single()

        if (error) throw error
        if (active) setProfile(data)
      } catch (err) {
        if (active) {
          console.error('Error fetching profile:', err)
          setProfile(null)
        }
      } finally {
        if (active) setIsProfileLoading(false)
      }
    }

    void fetchProfile()
    return () => { active = false }
  }, [claims])

  // Debug log for authentication state
  console.log('[AuthProvider]', { claims, isLoggedIn: !!claims?.sub, isLoading });

  return (
    <AuthContext.Provider
      value={{
        claims,
        isLoading,
        profile,
        isLoggedIn: !!claims?.sub,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}