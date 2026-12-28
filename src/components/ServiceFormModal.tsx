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
import { COMPONENT_SUGGESTIONS } from './MaintenanceItemFormModal'

const optionalNumber = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? null : Number(v)),
  z.number().min(0, 'No puede ser negativo').nullable(),
)
const optionalDate = z.preprocess((v) => (v === '' ? null : v), z.string().nullable())

const schema = z.object({
  new_name: z.string().trim().optional(),
  service_date: z.string().min(1, 'Selecciona la fecha'),
  service_km: z.coerce.number().min(0, 'El kilometraje no puede ser negativo'),
  brand: z.string().trim().optional(),
  reference: z.string().trim().optional(),
  cost: optionalNumber,
  notes: z.string().trim().optional(),
  next_service_km: optionalNumber,
  next_service_date: optionalDate,
  alert_km_before: z.coerce.number().min(0),
  alert_days_before: z.coerce.number().int().min(0),
})

export type ServiceFormValues = z.infer<typeof schema>

export function ServiceFormModal({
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

  const form = useForm<ServiceFormValues>({ resolver: zodResolver(schema) as unknown as Resolver<ServiceFormValues>, defaultValues: {} })

  useEffect(() => {
    if (!open) return
    setError(null)
    form.reset({
      new_name: '',
      service_date: todayISO(),
      service_km: currentKm,
      brand: item?.brand ?? '',
      reference: item?.reference ?? '',
      cost: null,
      notes: '',
      next_service_km: item?.next_service_km === null || item?.next_service_km === undefined ? null : Number(item.next_service_km),
      next_service_date: item?.next_service_date ?? '',
      alert_km_before: item ? Number(item.alert_km_before) : (settings?.default_alert_km_before ?? 1000),
      alert_days_before: item ? Number(item.alert_days_before) : (settings?.default_alert_days_before ?? 15),
    })
  }, [open, item, currentKm, settings, form])

  const submit = async (values: ServiceFormValues) => {
    if (!user) return
    if (!item && !values.new_name?.trim()) {
      return form.setError('new_name', { message: 'Escribe el nombre del componente o mantenimiento' })
    }
    setSaving(true); setError(null)

    let targetItem = item
    if (!targetItem) {
      const { data, error } = await supabase.from('maintenance_items').insert({
        user_id: user.id,
        vehicle_id: vehicleId,
        name: values.new_name!.trim(),
        brand: values.brand || null,
        reference: values.reference || null,
        last_service_date: values.service_date,
        last_service_km: values.service_km,
        next_service_km: values.next_service_km,
        next_service_date: values.next_service_date,
        alert_km_before: values.alert_km_before,
        alert_days_before: values.alert_days_before,
      }).select().single()
      if (error) { setSaving(false); return setError(error.message) }
      targetItem = data as MaintenanceItem
    } else {
      const { error } = await supabase.from('maintenance_items').update({
        last_service_date: values.service_date,
        last_service_km: values.service_km,
        brand: values.brand || null,
        reference: values.reference || null,
        next_service_km: values.next_service_km,
        next_service_date: values.next_service_date,
        alert_km_before: values.alert_km_before,
        alert_days_before: values.alert_days_before,
      }).eq('id', targetItem.id)
      if (error) { setSaving(false); return setError(error.message) }
    }

    const { error: recError } = await supabase.from('maintenance_records').insert({
      user_id: user.id,
      vehicle_id: vehicleId,
      maintenance_item_id: targetItem.id,
      service_date: values.service_date,
      service_km: values.service_km,
      brand: values.brand || null,
      reference: values.reference || null,
      cost: values.cost,
      notes: values.notes || null,
      next_service_km: values.next_service_km,
      next_service_date: values.next_service_date,
    })
    setSaving(false)
    if (recError) return setError(recError.message)

    // Si el kilometraje registrado es mayor al actual del vehículo, actualizarlo
    if (values.service_km > currentKm) {
      await supabase.from('vehicles').update({ current_km: values.service_km }).eq('id', vehicleId)
    }

    onSaved()
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title={item ? `Registrar cambio: ${item.name}` : 'Registrar mantenimiento realizado'}
      description="El registro anterior se conserva en el historial. Los datos del componente se actualizan con la nueva intervención." wide>
      <form onSubmit={form.handleSubmit(submit)} className="space-y-5" noValidate>
        {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

        {!item && (
          <div>
            <Label htmlFor="s-new-name">Nombre del componente o mantenimiento *</Label>
            <Input id="s-new-name" list="service-component-suggestions" placeholder="Ej. Alineación y balanceo" {...form.register('new_name')} />
            <datalist id="service-component-suggestions">
              {COMPONENT_SUGGESTIONS.map((c) => <option key={c} value={c} />)}
            </datalist>
            <FieldError message={form.formState.errors.new_name?.message} />
            <p className="mt-1.5 text-xs text-slate-500">Puedes registrar mantenimientos ya realizados sin haberlos programado antes.</p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="s-date">Fecha del mantenimiento *</Label>
            <Input id="s-date" type="date" {...form.register('service_date')} />
            <FieldError message={form.formState.errors.service_date?.message} />
          </div>
          <div>
            <Label htmlFor="s-km">Kilometraje del vehículo *</Label>
            <Input id="s-km" type="number" min="0" {...form.register('service_km')} />
            <FieldError message={form.formState.errors.service_km?.message} />
          </div>
          <div>
            <Label htmlFor="s-brand">Marca del repuesto</Label>
            <Input id="s-brand" placeholder="Ej. Mobil" {...form.register('brand')} />
          </div>
          <div>
            <Label htmlFor="s-ref">Modelo o referencia</Label>
            <Input id="s-ref" placeholder="Ej. 5W-30" {...form.register('reference')} />
          </div>
          <div>
            <Label htmlFor="s-cost">Coste (opcional)</Label>
            <Input id="s-cost" type="number" min="0" step="0.01" placeholder="Ej. 65.00" {...form.register('cost')} />
          </div>
        </div>

        <div>
          <Label htmlFor="s-notes">Observaciones del mantenimiento</Label>
          <Textarea id="s-notes" placeholder="Taller, detalles realizados, factura..." {...form.register('notes')} />
        </div>

        <div className="border-t border-slate-100 pt-4 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Configurar próximo cambio (opcional)</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="s-next-km">Próximo cambio (km)</Label>
              <Input id="s-next-km" type="number" min="0" placeholder="Ej. 155000" {...form.register('next_service_km')} />
              <FieldError message={form.formState.errors.next_service_km?.message} />
            </div>
            <div>
              <Label htmlFor="s-next-date">Próxima fecha</Label>
              <Input id="s-next-date" type="date" {...form.register('next_service_date')} />
            </div>
            <div>
              <Label htmlFor="s-alert-km">Avisar antes de (km)</Label>
              <Input id="s-alert-km" type="number" min="0" {...form.register('alert_km_before')} />
            </div>
            <div>
              <Label htmlFor="s-alert-days">Avisar antes de (días)</Label>
              <Input id="s-alert-days" type="number" min="0" {...form.register('alert_days_before')} />
            </div>
          </div>
          <p className="text-xs text-slate-500">Deja vacío el próximo cambio si este mantenimiento no necesita programarse.</p>
        </div>

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" disabled={saving}>{saving ? 'Guardando...' : 'Registrar mantenimiento'}</Button>
        </div>
      </form>
    </Modal>
  )
}
