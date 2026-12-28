import { useEffect, useState } from 'react'
import { useForm, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button, FieldError, Input, Label, Textarea } from './ui'
import { Modal } from './ui/Modal'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { todayISO } from '../utils/maintenance'
import type { MaintenanceItem, NotificationSettings } from '../types'

export const CATEGORY_SUGGESTIONS = [
  'Motor', 'Frenos', 'Filtros', 'Transmisión', 'Neumáticos', 'Suspensión',
  'Eléctrico', 'Refrigeración', 'Líquidos', 'Distribución', 'Alineación', 'Otros',
]

export const COMPONENT_SUGGESTIONS = [
  'Aceite de motor', 'Filtro de aceite', 'Filtro de aire', 'Filtro de combustible',
  'Bandas de distribución', 'Banda de accesorios', 'Pastillas de freno', 'Discos de freno',
  'Zapatas de freno', 'Neumáticos', 'Batería', 'Refrigerante', 'Bujías',
  'Amortiguadores', 'Embrague', 'Líquido de frenos', 'Alineación y balanceo',
]

const optionalNumber = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? null : Number(v)),
  z.number().min(0, 'No puede ser negativo').nullable(),
)
const optionalDate = z.preprocess((v) => (v === '' ? null : v), z.string().nullable())

const schema = z.object({
  name: z.string().trim().min(1, 'Escribe el nombre del componente o mantenimiento'),
  category: z.string().trim().optional(),
  brand: z.string().trim().optional(),
  reference: z.string().trim().optional(),
  description: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  last_service_date: optionalDate,
  last_service_km: optionalNumber,
  next_service_km: optionalNumber,
  next_service_date: optionalDate,
  alert_km_before: z.coerce.number().min(0, 'No puede ser negativo'),
  alert_days_before: z.coerce.number().int().min(0, 'No puede ser negativo'),
  create_record: z.boolean().optional(),
})

export type MaintenanceFormValues = z.infer<typeof schema>

const defaults = (settings?: NotificationSettings | null): MaintenanceFormValues => ({
  name: '', category: '', brand: '', reference: '', description: '', notes: '',
  last_service_date: todayISO(), last_service_km: null,
  next_service_km: null, next_service_date: null,
  alert_km_before: settings?.default_alert_km_before ?? 1000,
  alert_days_before: settings?.default_alert_days_before ?? 15,
  create_record: true,
})

export function MaintenanceItemFormModal({
  open, onClose, onSaved, vehicleId, currentKm, item, settings,
}: {
  open: boolean
  onClose: () => void
  onSaved: () => void
  vehicleId: string
  currentKm: number
  item?: MaintenanceItem | null
  settings?: NotificationSettings | null
}) {
  const { user } = useAuth()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const form = useForm<MaintenanceFormValues>({ resolver: zodResolver(schema) as unknown as Resolver<MaintenanceFormValues>, defaultValues: defaults(settings) })

  useEffect(() => {
    if (!open) return
    setError(null)
    form.reset(item ? {
      name: item.name,
      category: item.category ?? '',
      brand: item.brand ?? '',
      reference: item.reference ?? '',
      description: item.description ?? '',
      notes: item.notes ?? '',
      last_service_date: item.last_service_date ?? '',
      last_service_km: item.last_service_km === null ? null : Number(item.last_service_km),
      next_service_km: item.next_service_km === null ? null : Number(item.next_service_km),
      next_service_date: item.next_service_date ?? '',
      alert_km_before: Number(item.alert_km_before),
      alert_days_before: Number(item.alert_days_before),
      create_record: false,
    } : { ...defaults(settings), last_service_km: currentKm })
  }, [open, item, form, settings, currentKm])

  const submit = async (values: MaintenanceFormValues) => {
    if (!user) return
    setSaving(true); setError(null)
    const payload = {
      user_id: user.id,
      vehicle_id: vehicleId,
      name: values.name,
      category: values.category || null,
      brand: values.brand || null,
      reference: values.reference || null,
      description: values.description || null,
      notes: values.notes || null,
      last_service_date: values.last_service_date,
      last_service_km: values.last_service_km,
      next_service_km: values.next_service_km,
      next_service_date: values.next_service_date,
      alert_km_before: values.alert_km_before,
      alert_days_before: values.alert_days_before,
    }
    const { data, error } = item
      ? await supabase.from('maintenance_items').update(payload).eq('id', item.id).select().single()
      : await supabase.from('maintenance_items').insert(payload).select().single()
    if (error) { setSaving(false); return setError(error.message) }

    // Guardar el registro inicial en el historial si se indicó fecha/km de instalación
    if (!item && values.create_record && (values.last_service_date || values.last_service_km !== null)) {
      await supabase.from('maintenance_records').insert({
        user_id: user.id,
        vehicle_id: vehicleId,
        maintenance_item_id: data.id,
        service_date: values.last_service_date || todayISO(),
        service_km: values.last_service_km ?? currentKm,
        brand: values.brand || null,
        reference: values.reference || null,
        notes: values.notes || null,
        next_service_km: values.next_service_km,
        next_service_date: values.next_service_date,
      })
    }
    setSaving(false)
    onSaved()
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title={item ? 'Editar componente' : 'Nuevo componente o mantenimiento'} description="Define tú mismo los intervalos según las recomendaciones del fabricante o del repuesto." wide>
      <form onSubmit={form.handleSubmit(submit)} className="space-y-6" noValidate>
        {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

        <section className="space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Datos del componente</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="m-name">Nombre del componente o mantenimiento *</Label>
              <Input id="m-name" list="component-suggestions" placeholder="Ej. Aceite de motor" {...form.register('name')} />
              <datalist id="component-suggestions">
                {COMPONENT_SUGGESTIONS.map((c) => <option key={c} value={c} />)}
              </datalist>
              <FieldError message={form.formState.errors.name?.message} />
            </div>
            <div>
              <Label htmlFor="m-category">Categoría (opcional, libre)</Label>
              <Input id="m-category" list="category-suggestions" placeholder="Ej. Motor" {...form.register('category')} />
              <datalist id="category-suggestions">
                {CATEGORY_SUGGESTIONS.map((c) => <option key={c} value={c} />)}
              </datalist>
            </div>
            <div>
              <Label htmlFor="m-brand">Marca del repuesto</Label>
              <Input id="m-brand" placeholder="Ej. Castrol" {...form.register('brand')} />
            </div>
            <div>
              <Label htmlFor="m-ref">Modelo o referencia (opcional)</Label>
              <Input id="m-ref" placeholder="Ej. 5W-30 Full Synthetic" {...form.register('reference')} />
            </div>
          </div>
          <div>
            <Label htmlFor="m-desc">Descripción</Label>
            <Input id="m-desc" placeholder="Detalles del repuesto o mantenimiento" {...form.register('description')} />
          </div>
          <div>
            <Label htmlFor="m-notes">Observaciones</Label>
            <Textarea id="m-notes" placeholder="Notas adicionales..." {...form.register('notes')} />
          </div>
        </section>

        <section className="space-y-4 border-t border-slate-100 pt-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Datos de instalación / último mantenimiento</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="m-last-date">Fecha de instalación</Label>
              <Input id="m-last-date" type="date" {...form.register('last_service_date')} />
            </div>
            <div>
              <Label htmlFor="m-last-km">Kilometraje al instalar (km)</Label>
              <Input id="m-last-km" type="number" min="0" placeholder="Ej. 145000" {...form.register('last_service_km')} />
              <FieldError message={form.formState.errors.last_service_km?.message} />
            </div>
          </div>
          {!item && (
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" {...form.register('create_record')} className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
              Guardar esta instalación en el historial de intervenciones
            </label>
          )}
        </section>

        <section className="space-y-4 border-t border-slate-100 pt-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Próximo cambio (independientes y opcionales)</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="m-next-km">Kilometraje recomendado (km)</Label>
              <Input id="m-next-km" type="number" min="0" placeholder="Ej. 150000" {...form.register('next_service_km')} />
              <FieldError message={form.formState.errors.next_service_km?.message} />
            </div>
            <div>
              <Label htmlFor="m-next-date">Fecha recomendada</Label>
              <Input id="m-next-date" type="date" {...form.register('next_service_date')} />
            </div>
          </div>
          <p className="text-xs text-slate-500">Puedes configurar solo kilómetros, solo fecha, o ambos. Si configuras ambos, se alertará cuando se cumpla cualquiera de las dos condiciones.</p>
        </section>

        <section className="space-y-4 border-t border-slate-100 pt-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Anticipación de alertas para este componente</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="m-alert-km">Avisar antes de (km)</Label>
              <Input id="m-alert-km" type="number" min="0" {...form.register('alert_km_before')} />
              <FieldError message={form.formState.errors.alert_km_before?.message} />
            </div>
            <div>
              <Label htmlFor="m-alert-days">Avisar antes de (días)</Label>
              <Input id="m-alert-days" type="number" min="0" {...form.register('alert_days_before')} />
              <FieldError message={form.formState.errors.alert_days_before?.message} />
            </div>
          </div>
        </section>

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" disabled={saving}>{saving ? 'Guardando...' : item ? 'Guardar cambios' : 'Crear componente'}</Button>
        </div>
      </form>
    </Modal>
  )
}
