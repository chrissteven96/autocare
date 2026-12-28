import { useEffect, useState } from 'react'
import { useForm, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Camera, X } from 'lucide-react'
import { Button, FieldError, Input, Label, Select, Textarea } from './ui'
import { Modal } from './ui/Modal'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { todayISO } from '../utils/maintenance'
import type { Vehicle } from '../types'

const schema = z.object({
  brand: z.string().trim().min(1, 'La marca es obligatoria'),
  model: z.string().trim().min(1, 'El modelo es obligatorio'),
  year: z.coerce.number().int().min(1900, 'Año inválido').max(2100, 'Año inválido'),
  version: z.string().trim().optional(),
  vehicle_type: z.string().min(1, 'Selecciona un tipo'),
  plate: z.string().trim().optional(),
  current_km: z.coerce.number().min(0, 'El kilometraje no puede ser negativo'),
  registered_at: z.string().min(1, 'Selecciona la fecha'),
  notes: z.string().trim().optional(),
})

export type VehicleFormValues = z.infer<typeof schema>

const VEHICLE_TYPES = ['Automóvil', 'SUV', 'Pickup', 'Furgoneta', 'Motocicleta', 'Camión', 'Otro']

const defaults = (): VehicleFormValues => ({
  brand: '', model: '', year: new Date().getFullYear(), version: '',
  vehicle_type: 'Automóvil', plate: '', current_km: 0, registered_at: todayISO(), notes: '',
})

export function VehicleFormModal({
  open, onClose, onSaved, vehicle,
}: {
  open: boolean
  onClose: () => void
  onSaved: (v: Vehicle) => void
  vehicle?: Vehicle | null
}) {
  const { user } = useAuth()
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const form = useForm<VehicleFormValues>({
    resolver: zodResolver(schema) as unknown as Resolver<VehicleFormValues>,
    defaultValues: defaults(),
  })

  useEffect(() => {
    if (!open) return
    setPhotoUrl(vehicle?.photo_url ?? null)
    setUploadError(null)
    setSaveError(null)
    form.reset(vehicle ? {
      brand: vehicle.brand,
      model: vehicle.model,
      year: vehicle.year,
      version: vehicle.version ?? '',
      vehicle_type: vehicle.vehicle_type,
      plate: vehicle.plate ?? '',
      current_km: Number(vehicle.current_km),
      registered_at: vehicle.registered_at || vehicle.created_at.slice(0, 10),
      notes: vehicle.notes ?? '',
    } : defaults())
  }, [open, vehicle, form])

  const handlePhoto = async (file: File | undefined) => {
    if (!file || !user) return
    setUploadError(null)
    if (!file.type.startsWith('image/')) return setUploadError('Selecciona un archivo de imagen')
    if (file.size > 5 * 1024 * 1024) return setUploadError('La imagen debe pesar menos de 5 MB')
    setUploading(true)
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
    const path = `${user.id}/${Date.now()}.${ext}`
    const { error } = await supabase.storage.from('vehicle-photos').upload(path, file, { upsert: true })
    setUploading(false)
    if (error) return setUploadError('No se pudo subir la imagen. Verifica que exista el bucket "vehicle-photos".')
    const { data } = supabase.storage.from('vehicle-photos').getPublicUrl(path)
    setPhotoUrl(data.publicUrl)
  }

  const submit = async (values: VehicleFormValues) => {
    if (!user) return
    setSaving(true); setSaveError(null)
    const payload = {
      user_id: user.id,
      brand: values.brand,
      model: values.model,
      year: values.year,
      version: values.version || null,
      vehicle_type: values.vehicle_type,
      plate: values.plate || null,
      photo_url: photoUrl,
      current_km: values.current_km,
      registered_at: values.registered_at,
      notes: values.notes || null,
    }
    const { data, error } = vehicle
      ? await supabase.from('vehicles').update(payload).eq('id', vehicle.id).select().single()
      : await supabase.from('vehicles').insert(payload).select().single()
    setSaving(false)
    if (error) return setSaveError(error.message)
    onSaved(data as Vehicle)
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} title={vehicle ? 'Editar vehículo' : 'Agregar vehículo'} description="Registra los datos básicos de tu vehículo para empezar a llevar su historial.">
      <form onSubmit={form.handleSubmit(submit)} className="space-y-4" noValidate>
        {saveError && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{saveError}</p>}

        {/* Photo */}
        <div className="flex items-center gap-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-4">
          <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl bg-slate-200">
            {photoUrl ? <img src={photoUrl} alt="Vehículo" className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center text-slate-400"><Camera size={22} /></div>}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-slate-800">Fotografía (opcional)</p>
            <p className="text-xs text-slate-500 mb-2">JPG o PNG, máximo 5 MB</p>
            <div className="flex flex-wrap gap-2">
              <label className="btn btn-secondary btn-sm cursor-pointer">
                {uploading ? 'Subiendo...' : 'Elegir foto'}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => handlePhoto(e.target.files?.[0])} disabled={uploading} />
              </label>
              {photoUrl && <button type="button" className="btn btn-ghost btn-sm text-rose-600" onClick={() => setPhotoUrl(null)}><X size={14} /> Quitar</button>}
            </div>
            {uploadError && <p className="mt-1.5 text-xs text-rose-600">{uploadError}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="v-brand">Marca *</Label>
            <Input id="v-brand" placeholder="Ej. Hyundai" {...form.register('brand')} />
            <FieldError message={form.formState.errors.brand?.message} />
          </div>
          <div>
            <Label htmlFor="v-model">Modelo *</Label>
            <Input id="v-model" placeholder="Ej. Tucson ix" {...form.register('model')} />
            <FieldError message={form.formState.errors.model?.message} />
          </div>
          <div>
            <Label htmlFor="v-year">Año de fabricación *</Label>
            <Input id="v-year" type="number" {...form.register('year')} />
            <FieldError message={form.formState.errors.year?.message} />
          </div>
          <div>
            <Label htmlFor="v-type">Tipo de vehículo *</Label>
            <Select id="v-type" {...form.register('vehicle_type')}>
              {VEHICLE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
          </div>
          <div>
            <Label htmlFor="v-version">Versión (opcional)</Label>
            <Input id="v-version" placeholder="Ej. 2.0 CRDi 4x4" {...form.register('version')} />
          </div>
          <div>
            <Label htmlFor="v-plate">Placa (opcional)</Label>
            <Input id="v-plate" placeholder="Ej. ABC-1234" {...form.register('plate')} />
          </div>
          <div>
            <Label htmlFor="v-km">Kilometraje actual (km) *</Label>
            <Input id="v-km" type="number" min="0" step="1" {...form.register('current_km')} />
            <FieldError message={form.formState.errors.current_km?.message} />
          </div>
          <div>
            <Label htmlFor="v-date">Fecha de registro</Label>
            <Input id="v-date" type="date" {...form.register('registered_at')} />
            <FieldError message={form.formState.errors.registered_at?.message} />
          </div>
        </div>

        <div>
          <Label htmlFor="v-notes">Observaciones</Label>
          <Textarea id="v-notes" placeholder="Notas generales del vehículo..." {...form.register('notes')} />
        </div>

        <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" disabled={saving || uploading}>{saving ? 'Guardando...' : vehicle ? 'Guardar cambios' : 'Crear vehículo'}</Button>
        </div>
      </form>
    </Modal>
  )
}
