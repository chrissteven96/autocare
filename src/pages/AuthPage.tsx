import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AlertCircle, Car, CheckCircle2, KeyRound, Mail, Wrench } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Button, Card, FieldError, Input, Label, Spinner } from '../components/ui'
import { supabaseConfigured } from '../lib/supabase'

const loginSchema = z.object({
  email: z.string().email('Introduce un correo válido'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
})
const registerSchema = loginSchema.extend({
  fullName: z.string().min(2, 'Introduce tu nombre'),
})
const recoverSchema = z.object({
  email: z.string().email('Introduce un correo válido'),
})

type LoginForm = z.infer<typeof loginSchema>
type RegisterForm = z.infer<typeof registerSchema>
type RecoverForm = z.infer<typeof recoverSchema>

type Mode = 'login' | 'register' | 'recover'

export function AuthPage() {
  const { signInWithEmail, signUpWithEmail, signInWithGoogle, resetPassword, callbackError, clearCallbackError } = useAuth()
  const [mode, setMode] = useState<Mode>('login')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const loginForm = useForm<LoginForm>({ resolver: zodResolver(loginSchema) })
  const registerForm = useForm<RegisterForm>({ resolver: zodResolver(registerSchema) })
  const recoverForm = useForm<RecoverForm>({ resolver: zodResolver(recoverSchema) })

  const switchMode = (m: Mode) => {
    setMode(m)
    setError(null)
    setNotice(null)
    clearCallbackError()
  }

  const onLogin = async (values: LoginForm) => {
    setBusy(true); setError(null); setNotice(null)
    const { error } = await signInWithEmail(values.email, values.password)
    if (error) setError(error)
    setBusy(false)
  }

  const onRegister = async (values: RegisterForm) => {
    setBusy(true); setError(null); setNotice(null)
    const { error, needsConfirmation } = await signUpWithEmail(values.email, values.password, values.fullName)
    if (error) setError(error)
    else if (needsConfirmation) setNotice('Te enviamos un correo de confirmación. Ábrelo para activar tu cuenta.')
    setBusy(false)
  }

  const onRecover = async (values: RecoverForm) => {
    setBusy(true); setError(null); setNotice(null)
    const { error } = await resetPassword(values.email)
    if (error) setError(error)
    else setNotice('Enviamos un enlace para restablecer tu contraseña. Revisa tu correo.')
    setBusy(false)
  }

  const onGoogle = async () => {
    setBusy(true); setError(null)
    const { error } = await signInWithGoogle()
    if (error) setError(error)
    setBusy(false)
  }

  return (
    <div className="min-h-screen bg-surface flex flex-col lg:flex-row">
      {/* Brand panel */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between bg-slate-950 text-white p-12 relative overflow-hidden">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-600/20 blur-3xl" />
        <div className="absolute -left-20 bottom-0 h-80 w-80 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-600">
            <Wrench size={22} />
          </div>
          <span className="text-xl font-bold tracking-tight">AutoCare</span>
        </div>
        <div className="relative max-w-lg">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-brand-100 ring-1 ring-white/10">
            <Car size={14} /> Tu historial de mantenimiento personal
          </span>
          <h1 className="mt-6 text-4xl font-extrabold leading-tight tracking-tight">
            Cada cambio a tiempo.<br /><span className="text-brand-400">Cada kilómetro bajo control.</span>
          </h1>
          <p className="mt-5 text-slate-300 leading-relaxed">
            Registra tus vehículos, componentes y repuestos. AutoCare calcula cuántos kilómetros y días
            faltan para el próximo mantenimiento y te avisa antes de que sea tarde.
          </p>
          <div className="mt-8 grid grid-cols-3 gap-4">
            {[
              { label: 'Vehículos', value: 'Ilimitados' },
              { label: 'Componentes', value: 'Personalizables' },
              { label: 'Alertas', value: 'Por km y fecha' },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">
                <p className="text-sm font-semibold text-white">{s.value}</p>
                <p className="mt-1 text-xs text-slate-400">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-xs text-slate-500">Diseñado para propietarios, no para talleres.</p>
      </div>

      {/* Form panel */}
      <div className="flex flex-1 items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white"><Wrench size={20} /></div>
            <span className="text-lg font-bold text-slate-900">AutoCare</span>
          </div>

          <Card className="p-6 sm:p-8">
            <h2 className="text-2xl font-bold text-slate-900">
              {mode === 'login' ? 'Bienvenido de nuevo' : mode === 'register' ? 'Crea tu cuenta' : 'Recuperar contraseña'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              {mode === 'login' ? 'Inicia sesión para ver el estado de tus vehículos.'
                : mode === 'register' ? 'Tu historial de mantenimiento, privado y siempre a mano.'
                : 'Te enviaremos un enlace para restablecer tu contraseña.'}
            </p>

            {!supabaseConfigured && (
              <div className="mt-5 flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                {/* <span>Configura <code className="font-mono">.env</code> con tus credenciales de Supabase para habilitar el acceso.</span> */}
              </div>
            )}

            {(error || callbackError) && (
              <div className="mt-5 flex gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{error || callbackError}</span>
              </div>
            )}
            {notice && (
              <div className="mt-5 flex gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
                <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                <span>{notice}</span>
              </div>
            )}

            {mode !== 'recover' && (
              <>
                <Button type="button" variant="secondary" className="mt-6 w-full" onClick={onGoogle} disabled={busy}>
                  <svg className="h-4 w-4" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A11 11 0 001 12c0 1.78.42 3.47 1.18 4.93l3.66-2.84z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                  Continuar con Google
                </Button>
                <div className="my-6 flex items-center gap-3">
                  <div className="h-px flex-1 bg-slate-200" />
                  <span className="text-xs font-medium text-slate-400">o con correo electrónico</span>
                  <div className="h-px flex-1 bg-slate-200" />
                </div>
              </>
            )}

            {mode === 'login' && (
              <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4" noValidate>
                <div>
                  <Label htmlFor="login-email">Correo electrónico</Label>
                  <Input id="login-email" type="email" autoComplete="email" placeholder="tu@correo.com" {...loginForm.register('email')} />
                  <FieldError message={loginForm.formState.errors.email?.message} />
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="login-password">Contraseña</Label>
                    <button type="button" onClick={() => switchMode('recover')} className="text-xs font-semibold text-brand-600 hover:text-brand-700">¿Olvidaste tu contraseña?</button>
                  </div>
                  <Input id="login-password" type="password" autoComplete="current-password" placeholder="••••••••" {...loginForm.register('password')} />
                  <FieldError message={loginForm.formState.errors.password?.message} />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? <Spinner className="text-white" /> : <KeyRound size={16} />}
                  Iniciar sesión
                </Button>
              </form>
            )}

            {mode === 'register' && (
              <form onSubmit={registerForm.handleSubmit(onRegister)} className="space-y-4" noValidate>
                <div>
                  <Label htmlFor="reg-name">Nombre</Label>
                  <Input id="reg-name" autoComplete="name" placeholder="Tu nombre" {...registerForm.register('fullName')} />
                  <FieldError message={registerForm.formState.errors.fullName?.message} />
                </div>
                <div>
                  <Label htmlFor="reg-email">Correo electrónico</Label>
                  <Input id="reg-email" type="email" autoComplete="email" placeholder="tu@correo.com" {...registerForm.register('email')} />
                  <FieldError message={registerForm.formState.errors.email?.message} />
                </div>
                <div>
                  <Label htmlFor="reg-password">Contraseña</Label>
                  <Input id="reg-password" type="password" autoComplete="new-password" placeholder="Mínimo 6 caracteres" {...registerForm.register('password')} />
                  <FieldError message={registerForm.formState.errors.password?.message} />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? <Spinner className="text-white" /> : <Mail size={16} />}
                  Crear cuenta
                </Button>
              </form>
            )}

            {mode === 'recover' && (
              <form onSubmit={recoverForm.handleSubmit(onRecover)} className="space-y-4" noValidate>
                <div>
                  <Label htmlFor="rec-email">Correo electrónico</Label>
                  <Input id="rec-email" type="email" autoComplete="email" placeholder="tu@correo.com" {...recoverForm.register('email')} />
                  <FieldError message={recoverForm.formState.errors.email?.message} />
                </div>
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? <Spinner className="text-white" /> : <Mail size={16} />}
                  Enviar enlace de recuperación
                </Button>
              </form>
            )}

            <div className="mt-6 text-center text-sm text-slate-500">
              {mode === 'login' ? (
                <>¿No tienes cuenta? <button onClick={() => switchMode('register')} className="font-semibold text-brand-600 hover:text-brand-700">Regístrate</button></>
              ) : (
                <>¿Ya tienes cuenta? <button onClick={() => switchMode('login')} className="font-semibold text-brand-600 hover:text-brand-700">Inicia sesión</button></>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
