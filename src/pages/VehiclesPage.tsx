import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Car, Gauge, Pencil, Plus, Search, Trash2, Calendar, AlertTriangle } from 'lucide-react'
import { useGarage } from '../context/GarageContext'
import { supabase } from '../lib/supabase'
import { Button, Card, EmptyState, Input, PageLoader } from '../components/ui'
import { ConfirmDialog } from '../components/ui/Modal'
import { VehicleFormModal } from '../components/VehicleFormModal'
import { formatDate, formatKm, getMaintenanceStatus } from '../utils/maintenance'
import type { Vehicle } from '../types'

export function VehiclesPage() {
  const { vehicles, items, loading, refresh } = useGarage()
  const [search, setSearch] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Vehicle | null>(null)
  const [deleting, setDeleting] = useState<Vehicle | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim()
    if (!q) return vehicles
    return vehicles.filter((v) => `${v.brand} ${v.model} ${v.year} ${v.plate ?? ''} ${v.version ?? ''}`.toLowerCase().includes(q))
  }, [vehicles, search])

  const alertCount = (vehicleId: string) =>
    items.filter((i) => i.vehicle_id === vehicleId && ['upcoming', 'due', 'overdue'].includes(getMaintenanceStatus(i, vehicles.find((v) => v.id === vehicleId)?.current_km ?? 0))).length

  const handleDelete = async () => {
    if (!deleting) return
    setBusy(true); setError(null)
    const { error } = await supabase.from('vehicles').delete().eq('id', deleting.id)
    setBusy(false)
    if (error) return setError(error.message)
    setDeleting(null)
    refresh()
  }

  if (loading) return <PageLoader />

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Mis vehículos</h1>
          <p className="text-sm text-slate-500 mt-1">{vehicles.length} {vehicles.length === 1 ? 'vehículo registrado' : 'vehículos registrados'}</p>
        </div>
        <Button onClick={() => { setEditing(null); setFormOpen(true) }}><Plus size={17} /> Agregar vehículo</Button>
      </div>

      {error && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      {vehicles.length > 0 && (
        <div className="relative max-w-sm">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por marca, modelo o placa..." className="pl-10" />
        </div>
      )}

      {vehicles.length === 0 ? (
        <Card><EmptyState
          icon={<Car size={26} />}
          title="Aún no tienes vehículos"
          description="Agrega tu primer vehículo para empezar a registrar componentes, repuestos y mantenimientos."
          action={<Button onClick={() => { setEditing(null); setFormOpen(true) }}><Plus size={16} /> Agregar mi primer vehículo</Button>}
        /></Card>
      ) : filtered.length === 0 ? (
        <Card><EmptyState icon={<Search size={24} />} title="Sin resultados" description="Prueba con otro término de búsqueda." /></Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((v) => {
            const alerts = alertCount(v.id)
            return (
              <Card key={v.id} className="overflow-hidden group hover:shadow-md transition-shadow">
                <Link to={`/vehicles/${v.id}`} className="block">
                  <div className="relative h-44 bg-slate-100 overflow-hidden">
                    {v.photo_url ? (
                      <img src={v.photo_url} alt={`${v.brand} ${v.model}`} className="h-full w-full object-cover group-hover:scale-[1.03] transition-transform duration-300" />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-brand-50 text-slate-300">
                        <Car size={54} strokeWidth={1.2} />
                        <span className="mt-2 text-xs font-medium text-slate-400">Sin fotografía</span>
                      </div>
                    )}
                    <div className="absolute top-3 left-3 flex gap-1.5">
                      <span className="badge bg-white/95 text-slate-700 shadow-sm">{v.vehicle_type}</span>
                      {alerts > 0 && <span className="badge bg-amber-500 text-white shadow-sm"><AlertTriangle size={12} /> {alerts} {alerts === 1 ? 'aviso' : 'avisos'}</span>}
                    </div>
                  </div>
                  <div className="p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-lg font-bold text-slate-900 leading-tight">{v.brand} {v.model}</h2>
                        <p className="text-xs text-slate-500 mt-1">{v.year}{v.version ? ` · ${v.version}` : ''}{v.plate ? ` · ${v.plate}` : ''}</p>
                      </div>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <div className="flex items-center gap-1.5 text-xs text-slate-500"><Gauge size={13} /> Kilometraje</div>
                        <p className="mt-1 text-sm font-bold text-slate-900">{formatKm(v.current_km)}</p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <div className="flex items-center gap-1.5 text-xs text-slate-500"><Calendar size={13} /> Registrado</div>
                        <p className="mt-1 text-sm font-bold text-slate-900">{formatDate(v.registered_at)}</p>
                      </div>
                    </div>
                  </div>
                </Link>
                <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5">
                  <Link to={`/vehicles/${v.id}`} className="text-xs font-semibold text-brand-600 hover:text-brand-700">Ver panel y componentes →</Link>
                  <div className="flex items-center gap-1" onClick={(e) => e.preventDefault()}>
                    <button title="Editar" onClick={() => { setEditing(v); setFormOpen(true) }} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                      <Pencil size={15} />
                    </button>
                    <button title="Eliminar" onClick={() => setDeleting(v)} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <VehicleFormModal open={formOpen} onClose={() => setFormOpen(false)} onSaved={refresh} vehicle={editing} />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        busy={busy}
        title="Eliminar vehículo"
        message={`¿Eliminar ${deleting?.brand} ${deleting?.model}? Se borrarán también todos sus componentes e historial de mantenimientos. Esta acción no se puede deshacer.`}
      />
    </div>
  )
}
