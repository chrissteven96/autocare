import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Profile } from '../types'

interface AuthContextValue {
  session: Session | null
  user: User | null
  profile: Profile | null
  loading: boolean
  callbackError: string | null
  clearCallbackError: () => void
  signInWithEmail: (email: string, password: string) => Promise<{ error: string | null }>
  signUpWithEmail: (email: string, password: string, fullName: string) => Promise<{ error: string | null; needsConfirmation: boolean }>
  signInWithGoogle: () => Promise<{ error: string | null }>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<{ error: string | null }>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

const ERROR_KEYS = ['error', 'error_code', 'error_description']

/**
 * Si el proveedor OAuth devuelve un error (p. ej. el usuario cancela Google),
 * Supabase redirige con parámetros ?error=... en la URL y no emite ningún evento
 * de sesión. los detectamos, mostramos un mensaje genérico y limpiamos solo esos
 * parámetros, sin tocar `code`, `access_token` ni `refresh_token`.
 */
function readAndClearOAuthCallbackError(): string | null {
  if (typeof window === 'undefined') return null
  const url = new URL(window.location.href)
  const search = new URLSearchParams(url.search)
  const hash = new URLSearchParams(url.hash.replace(/^#/, ''))
  const searchHasError = ERROR_KEYS.some((k) => search.has(k))
  const hashHasError = ERROR_KEYS.some((k) => hash.has(k))
  if (!searchHasError && !hashHasError) return null

  const code = search.get('error_code') || search.get('error') || hash.get('error_code') || hash.get('error')
  if (searchHasError) ERROR_KEYS.forEach((k) => search.delete(k))
  if (hashHasError) ERROR_KEYS.forEach((k) => hash.delete(k))
  url.search = search.toString()
  if (hashHasError) url.hash = hash.toString()
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)

  if (code === 'access_denied' || code === 'otp_expired') {
    return 'Cancelaste o expiró el acceso con Google. Inténtalo de nuevo.'
  }
  return 'No se pudo completar el inicio de sesión con Google. Inténtalo de nuevo.'
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [callbackError, setCallbackError] = useState<string | null>(null)

  // Contadores para evitar carreras entre consultas de perfil y eventos de sesión.
  const profileSeqRef = useRef(0)
  const profileLoadedForRef = useRef<string | null>(null)
  const stateEventCountRef = useRef(0)

  const loadProfile = useCallback(async (userId: string, force = false) => {
    if (!force && profileLoadedForRef.current === userId) return
    const seq = ++profileSeqRef.current
    profileLoadedForRef.current = userId
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle()
    if (seq !== profileSeqRef.current) return
    if (!error && data) setProfile(data as Profile)
  }, [])

  const clearProfile = useCallback(() => {
    profileSeqRef.current++
    profileLoadedForRef.current = null
    setProfile(null)
  }, [])

  useEffect(() => {
    let active = true
    const callbackErr = readAndClearOAuthCallbackError()
    if (callbackErr) setCallbackError(callbackErr)

    // Fallback si no llega ningún evento INITIAL_SESSION.
    supabase.auth.getSession().then(({ data }) => {
      if (!active || stateEventCountRef.current > 0) return
      setSession(data.session)
      setUser(data.session?.user ?? null)
      if (data.session?.user) loadProfile(data.session.user.id)
      else clearProfile()
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (!active) return
      stateEventCountRef.current++
      setSession(newSession)
      setUser(newSession?.user ?? null)
      if (event === 'SIGNED_OUT' || !newSession?.user) {
        clearProfile()
      } else {
        loadProfile(newSession.user.id)
      }
      setLoading(false)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [loadProfile, clearProfile])

  const signInWithEmail = async (email: string, password: string) => {
    setCallbackError(null)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return { error: error?.message ?? null }
  }

  const signUpWithEmail = async (email: string, password: string, fullName: string) => {
    setCallbackError(null)
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: `${window.location.origin}/auth`,
      },
    })
    const needsConfirmation = !error && !!data.user && !data.session
    return { error: error?.message ?? null, needsConfirmation }
  }

  const signInWithGoogle = async () => {
    setCallbackError(null)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    return { error: error?.message ?? null }
  }

  const signOut = async () => {
    // scope 'local': cierra la sesión de este dispositivo de forma fiable
    // incluso sin conexión, sin cerrar otras sesiones del usuario.
    await supabase.auth.signOut({ scope: 'local' })
    clearProfile()
  }

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    return { error: error?.message ?? null }
  }

  const refreshProfile = async () => {
    if (user) await loadProfile(user.id, true)
  }

  const value = useMemo(
    () => ({
      session, user, profile, loading, callbackError,
      clearCallbackError: () => setCallbackError(null),
      signInWithEmail, signUpWithEmail, signInWithGoogle, signOut, resetPassword, refreshProfile,
    }),
    [session, user, profile, loading, callbackError, loadProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
