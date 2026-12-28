import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, AlertCircle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { Button, Card, Input, Label, Spinner } from '../components/ui'

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [isRecovery, setIsRecovery] = useState(false)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setIsRecovery(true)
    })
    // Also detect hash recovery token on first load
    if (window.location.hash.includes('type=recovery')) setIsRecovery(true)
    return () => data.subscription.unsubscribe()
  }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (password.length < 6) return setError('La contraseña debe tener al menos 6 caracteres')
    if (password !== confirm) return setError('Las contraseñas no coinciden')
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) setError(error.message)
    else setDone(true)
  }

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-6 sm:p-8">
        <h1 className="text-xl font-bold text-slate-900">Restablecer contraseña</h1>
        {done ? (
          <div className="mt-6 text-center">
            <CheckCircle2 size={40} className="mx-auto text-emerald-500" />
            <p className="mt-3 text-sm text-slate-600">Tu contraseña actualizada correctamente.</p>
            <Button className="mt-5 w-full" onClick={() => navigate('/')}>Ir al panel</Button>
          </div>
        ) : !isRecovery ? (
          <div className="mt-4">
            <div className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>Abre el enlace que enviamos a tu correo para poder elegir una nueva contraseña.</span>
            </div>
            <Button variant="secondary" className="mt-5 w-full" onClick={() => navigate('/auth')}>Volver a inicio de sesión</Button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
            <div>
              <Label htmlFor="new-pass">Nueva contraseña</Label>
              <Input id="new-pass" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 6 caracteres" />
            </div>
            <div>
              <Label htmlFor="confirm-pass">Confirmar contraseña</Label>
              <Input id="confirm-pass" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy && <Spinner className="text-white" />}
              Guardar nueva contraseña
            </Button>
          </form>
        )}
      </Card>
    </div>
  )
}
