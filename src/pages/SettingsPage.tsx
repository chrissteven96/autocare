import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, LogOut, Mail, Settings as SettingsIcon, ShieldCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import { Button, Card, FieldError, Input, Label, PageLoader } from '../components/ui'
import type { NotificationSettings } from '../types'

export function SettingsPage() {
  const { user, profile, signOut } = useAuth()
  const [settings, setSettings] = useState<NotificationSettings | null>(null)
  const [kmBefore, setKmBefore] = useState('1000')
  const [daysBefore, setDaysBefore] = useState('15')
  const [kmError, setKmError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (!user) return
    supabase.from('notification_settings').select('*').eq('user_id', user.id).maybeSingle().then(({ data }) => {
      if (data) {
        setSettings(data as NotificationSettings)
        setKmBefore(String(data.default_alert_km_before))
        setDaysBefore(String(data.default_alert_days_before))
      }
      setLoading(false)
    })
  }, [user])

  const save = async () => {
    if (!user) return
    const km = Number(kmBefore)
    const days = Number(daysBefore)
    if (!Number.isFinite(km) || km < 0) return setKmError('Introduce un número válido de kilómetros')
    if (!Number.isInteger(days) || days < 0) return setKmError('Introduce un número válido de días')
    setSaving(true); setError(null); setSaved(false); setKmError(null)
    const payload = {
      user_id: user.id,
      default_alert_km_before: km,
      default_alert_days_before: days,
    }
    const { data, error } = settings
      ? await supabase.from('notification_settings').update(payload).eq('id', settings.id).select().single()
      : await supabase.from('notification_settings').insert(payload).select().single()
    setSaving(false)
    if (error) return setError(error.message)
    setSettings(data as NotificationSettings)
    setSaved(true)
  }

  const handleSignOut = async () => {
    await signOut()
    navigate('/auth')
  }

  if (loading) return <PageLoader />

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Ajustes</h1>
        <p className="text-sm text-slate-500 mt-1">Personaliza tus alertas y gestiona tu cuenta.</p>
      </div>

      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Bell size={19} /></div>
          <div>
            <h2 className="font-bold text-slate-900">Alertas por defecto</h2>
            <p className="text-xs text-slate-500">Se aplican a los componentes nuevos. Puedes personalizar cada uno por separado.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div>
            <Label htmlFor="def-km">Avisar antes de (km)</Label>
            <Input id="def-km" type="number" min="0" value={kmBefore} onChange={(e) => setKmBefore(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="def-days">Avisar antes de (días)</Label>
            <Input id="def-days" type="number" min="0" value={daysBefore} onChange={(e) => setDaysBefore(e.target.value)} />
          </div>
        </div>
        {kmError && <FieldError message={kmError} />}
        {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        {saved && <p className="text-sm text-emerald-700 font-medium">Preferencias guardadas.</p>}
        <div className="flex justify-end">
          <Button onClick={save} disabled={saving}>{saving ? 'Guardando...' : 'Guardar preferencias'}</Button>
        </div>
      </Card>

      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><SettingsIcon size={19} /></div>
          <h2 className="font-bold text-slate-900">Mi cuenta</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="rounded-xl bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500 flex items-center gap-1.5"><Mail size={13} /> Correo</p>
            <p className="font-medium text-slate-900 mt-1">{user?.email}</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">Nombre</p>
            <p className="font-medium text-slate-900 mt-1">{profile?.full_name || '—'}</p>
          </div>
        </div>
        <div className="flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800">
          <ShieldCheck size={16} className="shrink-0 mt-0.5" />
          <span>Tus datos están protegidos con políticas de seguridad a nivel de fila (RLS): solo tú puedes ver y modificar tus vehículos y mantenimientos.</span>
        </div>
        <div className="border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={handleSignOut}><LogOut size={16} /> Cerrar sesión</Button>
        </div>
      </Card>
    </div>
  )
}
