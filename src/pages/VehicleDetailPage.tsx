import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlertTriangle, ArrowLeft, Calendar, Car, CheckCircle2, Clock, Filter, Gauge,
  History, Pencil, Plus, Search, Trash2, Wrench,
} from 'lucide-react'
import { useGarage } from '../context/GarageContext'
import { supabase } from '../lib/supabase'
import { Button, Card, EmptyState, FieldError, Input, Label, PageLoader } from '../components/ui'
import { ConfirmDialog, Modal } from '../components/ui/Modal'
import { MaintenanceItemFormModal } from '../components/MaintenanceItemFormModal'
import { ServiceFormModal } from '../components/ServiceFormModal'
import { daysRemaining, formatDate, formatKm, getMaintenanceStatus, kmRemaining, statusLabel, statusTone } from '../utils/maintenance'
import type { MaintenanceItem, MaintenanceRecord, MaintenanceStatus } from '../types'

export function VehicleDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { vehicles, items, records, loading, refresh } = useGarage()

  const [tab, setTab] = useState<'components' | 'history'>('components')
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | MaintenanceStatus>('all')
  const [itemModalOpen, setItemModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<MaintenanceItem | null>(null)
  const [serviceModalOpen, setServiceModalOpen] = useState(false)
  const [serviceItem, setServiceItem] = useState<MaintenanceItem | null>(null)
  const [historyItem, setHistoryItem] = useState<MaintenanceItem | null>(null)
  const [kmModalOpen, setKmModalOpen] = useState(false)
  const [newKm, setNewKm] = useState('')
  const [kmError, setKmError] = useState<string | null>(null)
  const [deletingItem, setDeletingItem] = useState<MaintenanceItem | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const vehicle = vehicles.find((v) => v.id === id)
  const vehicleItems = useMemo(() => items.filter((i) => i.vehicle_id === id), [items, id])
  const vehicleRecords = useMemo(() => records.filter((r) => r.vehicle_id === id), [records, id])

  const categories = useMemo(() =>
    Array.from(new Set(vehicleItems.map((i) => i.category).filter(Boolean) as string[])).sort(),
  [vehicleItems])

  const enriched = useMemo(() => {
    const currentKm = Number(vehicle?.current_km ?? 0)
    return vehicleItems.map((item) => ({
      item,
      status: getMaintenanceStatus(item, currentKm),
      kmLeft: kmRemaining(item, currentKm),
      daysLeft: daysRemaining(item),
    }))
  }, [vehicleItems, vehicle?.current_km])

  const counts = useMemo(() => ({
    ok: enriched.filter((e) => e.status === 'ok').length,
    upcoming: enriched.filter((e) => e.status === 'upcoming' || e.status === 'due').length,
    overdue: enriched.filter((e) => e.status === 'overdue').length,
  }), [enriched])

  const filtered = useMemo(() => enriched.filter(({ item, status }) => {
    if (categoryFilter !== 'all' && item.category !== categoryFilter) return false
    if (statusFilter !== 'all' && status !== statusFilter) return false
    if (search.trim()) {
      const q = search.toLowerCase().trim()
      if (!`${item.name} ${item.brand ?? ''} ${item.category ?? ''} ${item.reference ?? ''}`.toLowerCase().includes(q)) return false
    }
    return true
  }), [enriched, categoryFilter, statusFilter, search])

  const handleUpdateKm = async () => {
    if (!vehicle) return
    const val = Number(newKm)
    if (!Number.isFinite(val) || val < 0) return setKmError('Introduce un kilometraje válido')
    setBusy(true); setKmError(null)
    const { error } = await supabase.from('vehicles').update({ current_km: val }).eq('id', vehicle.id)
    setBusy(false)
    if (error) return setKmError(error.message)
    setKmModalOpen(false)
    refresh()
  }

  const handleDeleteItem = async () => {
    if (!deletingItem) return
    setBusy(true); setError(null)
    const { error } = await supabase.from('maintenance_items').delete().eq('id', deletingItem.id)
    setBusy(false)
    if (error) return setError(error.message)
    setDeletingItem(null)
    refresh()
  }

  if (loading) return <PageLoader />
  if (!vehicle) return (
    <Card className="p-8 text-center">
      <p className="text-slate-600">No se encontró el vehículo o no tienes acceso a él.</p>
      <Link to="/vehicles" className="btn btn-secondary mt-4">Volver a vehículos</Link>
    </Card>
  )

  const itemRecords = (itemId: string) => vehicleRecords.filter((r) => r.maintenance_item_id === itemId)

  return (
    <div className="space-y-6">
      <Link to="/vehicles" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-600">
        <ArrowLeft size={16} /> Volver a vehículos
      </Link>

      {error && <div className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      {/* Vehicle hero */}
      <Card className="overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-[280px_1fr]">
          <div className="relative h-48 md:h-full min-h-[220px] bg-slate-100">
            {vehicle.photo_url ? (
              <img src={vehicle.photo_url} alt={`${vehicle.brand} ${vehicle.model}`} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-brand-50 text-slate-300">
                <Car size={62} strokeWidth={1.2} />
              </div>
            )}
          </div>
          <div className="p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge bg-slate-100 text-slate-600">{vehicle.vehicle_type}</span>
                  {vehicle.plate && <span className="badge bg-slate-900 text-white tracking-wider">{vehicle.plate}</span>}
                </div>
                <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">{vehicle.brand} {vehicle.model}</h1>
                <p className="text-sm text-slate-500 mt-1">
                  {vehicle.year}{vehicle.version ? ` · ${vehicle.version}` : ''} · Registrado el {formatDate(vehicle.registered_at)}
                </p>
                {vehicle.notes && <p className="mt-2 text-sm text-slate-600">{vehicle.notes}</p>}
              </div>
              <button onClick={() => { setNewKm(String(vehicle.current_km)); setKmError(null); setKmModalOpen(true) }} className="btn btn-secondary btn-sm shrink-0">
                <Gauge size={15} /> Actualizar kilometraje
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-6">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Kilometraje actual</p>
                <p className="text-2xl font-extrabold text-slate-900 tabular-nums">{formatKm(vehicle.current_km)}</p>
              </div>
              <div className="h-10 w-px bg-slate-200 hidden sm:block" />
              <div className="flex gap-5">
                <div>
                  <p className="text-xs text-slate-500">Componentes</p>
                  <p className="text-lg font-bold text-slate-900">{vehicleItems.length}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Intervenciones</p>
                  <p className="text-lg font-bold text-slate-900">{vehicleRecords.length}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <SummaryCard label="Al día" value={counts.ok} tone="emerald" icon={<CheckCircle2 size={20} />} />
        <SummaryCard label="Próximos / pendientes" value={counts.upcoming} tone="amber" icon={<Clock size={20} />} />
        <SummaryCard label="Vencidos" value={counts.overdue} tone="rose" icon={<AlertTriangle size={20} />} />
      </div>

      {/* Tabs & actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="inline-flex rounded-xl bg-slate-200/70 p-1 w-fit">
          <button onClick={() => setTab('components')} className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${tab === 'components' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
            Componentes ({vehicleItems.length})
          </button>
          <button onClick={() => setTab('history')} className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${tab === 'history' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
            Historial ({vehicleRecords.length})
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => { setServiceItem(null); setServiceModalOpen(true) }}>
            <Wrench size={16} /> Registrar mantenimiento realizado
          </Button>
          <Button onClick={() => { setEditingItem(null); setItemModalOpen(true) }}>
            <Plus size={17} /> Nuevo componente
          </Button>
        </div>
      </div>

      {tab === 'components' ? (
        <>
          {/* Filters */}
          {vehicleItems.length > 0 && (
            <Card className="p-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="relative">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar componente o marca..." className="pl-9" />
                </div>
                <div className="relative">
                  <Filter size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input pl-9">
                    <option value="all">Todas las categorías</option>
                    {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'all' | MaintenanceStatus)} className="input">
                  <option value="all">Todos los estados</option>
                  <option value="ok">Al día</option>
                  <option value="upcoming">Próximo</option>
                  <option value="due">Pendiente</option>
                  <option value="overdue">Vencido</option>
                </select>
              </div>
            </Card>
          )}

          {vehicleItems.length === 0 ? (
            <Card><EmptyState
              icon={<Wrench size={26} />}
              title="Sin componentes registrados"
              description="Añade los componentes, repuestos o mantenimientos que quieres controlar: aceite, filtros, frenos, neumáticos, batería o cualquier otro personalizado."
              action={<Button onClick={() => { setEditingItem(null); setItemModalOpen(true) }}><Plus size={16} /> Crear primer componente</Button>}
            /></Card>
          ) : filtered.length === 0 ? (
            <Card><EmptyState icon={<Search size={24} />} title="Sin resultados" description="Ajusta los filtros para ver más componentes." /></Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filtered.map(({ item, status, kmLeft, daysLeft }) => {
                const tone = statusTone(status)
                const recordsCount = itemRecords(item.id).length
                return (
                  <Card key={item.id} className="overflow-hidden flex flex-col hover:shadow-md transition-shadow">
                    <div className={`h-1.5 ${tone.bar}`} />
                    <div className="p-5 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          {item.category && <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{item.category}</p>}
                          <h3 className="text-base font-bold text-slate-900 truncate">{item.name}</h3>
                          {item.brand && <p className="text-xs text-slate-500 mt-0.5">Marca: <span className="font-medium text-slate-700">{item.brand}</span>{item.reference ? ` · ${item.reference}` : ''}</p>}
                        </div>
                        <span className={`badge shrink-0 ${tone.badge}`}><span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />{statusLabel(status)}</span>
                      </div>

                      {/* Alerts */}
                      <div className="mt-4 grid grid-cols-2 gap-2.5">
                        <div className={`rounded-xl border p-3 ${kmLeft !== null && kmLeft <= Number(item.alert_km_before) ? tone.soft : 'bg-slate-50 border-slate-100'}`}>
                          <p className="text-[11px] text-slate-500">Km restantes</p>
                          <p className="text-sm font-bold text-slate-900 mt-0.5 tabular-nums">
                            {kmLeft === null ? 'Sin programar' : kmLeft < 0 ? `${Math.abs(kmLeft).toLocaleString('es-ES')} km excedidos` : `${kmLeft.toLocaleString('es-ES')} km`}
                          </p>
                          {item.next_service_km !== null && <p className="text-[11px] text-slate-400 mt-0.5">Objetivo: {formatKm(item.next_service_km)}</p>}
                        </div>
                        <div className={`rounded-xl border p-3 ${daysLeft !== null && daysLeft <= Number(item.alert_days_before) ? tone.soft : 'bg-slate-50 border-slate-100'}`}>
                          <p className="text-[11px] text-slate-500">Días restantes</p>
                          <p className="text-sm font-bold text-slate-900 mt-0.5 tabular-nums">
                            {daysLeft === null ? 'Sin programar' : daysLeft < 0 ? `${Math.abs(daysLeft)} días vencido` : daysLeft === 0 ? 'Hoy' : `${daysLeft} días`}
                          </p>
                          {item.next_service_date && <p className="text-[11px] text-slate-400 mt-0.5">Fecha: {formatDate(item.next_service_date)}</p>}
                        </div>
                      </div>

                      {/* Installation details */}
                      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-500 border-t border-slate-100 pt-3">
                        <span className="inline-flex items-center gap-1"><Calendar size={13} /> Instalado: {formatDate(item.last_service_date)}</span>
                        <span className="inline-flex items-center gap-1"><Gauge size={13} /> A los {formatKm(item.last_service_km)}</span>
                      </div>
                      {item.description && <p className="mt-2 text-xs text-slate-500 line-clamp-2">{item.description}</p>}
                      {item.notes && <p className="mt-1 text-xs text-slate-400 italic line-clamp-2">{item.notes}</p>}
                    </div>

                    <div className="border-t border-slate-100 px-4 py-2.5 flex items-center justify-between gap-2 bg-slate-50/40">
                      <button onClick={() => setHistoryItem(item)} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-brand-600">
                        <History size={14} /> Historial ({recordsCount})
                      </button>
                      <div className="flex items-center gap-1">
                        <button title="Registrar cambio" onClick={() => { setServiceItem(item); setServiceModalOpen(true) }} className="rounded-lg p-2 text-brand-600 hover:bg-brand-50">
                          <Wrench size={15} />
                        </button>
                        <button title="Editar componente" onClick={() => { setEditingItem(item); setItemModalOpen(true) }} className="rounded-lg p-2 text-slate-400 hover:bg-slate-200 hover:text-slate-700">
                          <Pencil size={15} />
                        </button>
                        <button title="Eliminar componente" onClick={() => setDeletingItem(item)} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </>
      ) : (
        <Card className="overflow-hidden">
          {vehicleRecords.length === 0 ? (
            <EmptyState icon={<History size={26} />} title="Sin historial todavía" description="Cuando registres una instalación o un mantenimiento realizado, quedará guardado aquí de forma permanente." />
          ) : (
            <div className="divide-y divide-slate-100">
              {vehicleRecords.map((rec) => {
                const itemName = items.find((i) => i.id === rec.maintenance_item_id)?.name ?? 'Componente eliminado'
                return (
                  <div key={rec.id} className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Wrench size={17} /></div>
                      <div>
                        <p className="font-semibold text-slate-900 text-sm">{itemName}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {formatDate(rec.service_date)} · {formatKm(rec.service_km)}
                          {rec.brand ? ` · ${rec.brand}` : ''}
                          {rec.cost != null ? ` · ${Number(rec.cost).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })}` : ''}
                        </p>
                        {rec.notes && <p className="text-xs text-slate-400 mt-1">{rec.notes}</p>}
                      </div>
                    </div>
                    {(rec.next_service_km !== null || rec.next_service_date) && (
                      <div className="text-xs text-slate-500 sm:text-right shrink-0">
                        <p className="font-medium text-slate-700">Próximo cambio configurado</p>
                        <p>{formatKm(rec.next_service_km)}{rec.next_service_km !== null && rec.next_service_date ? ' · ' : ''}{formatDate(rec.next_service_date)}</p>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      )}

      {/* Modals */}
      <MaintenanceItemFormModal open={itemModalOpen} onClose={() => setItemModalOpen(false)} onSaved={refresh}
        vehicleId={vehicle.id} currentKm={Number(vehicle.current_km)} item={editingItem} />
      <ServiceFormModal open={serviceModalOpen} onClose={() => setServiceModalOpen(false)} onSaved={refresh}
        vehicleId={vehicle.id} currentKm={Number(vehicle.current_km)} item={serviceItem} />
      <ConfirmDialog open={!!deletingItem} onClose={() => setDeletingItem(null)} onConfirm={handleDeleteItem} busy={busy}
        title="Eliminar componente"
        message={`¿Eliminar "${deletingItem?.name}" y todo su historial de intervenciones? Esta acción no se puede deshacer.`} />
      <Modal open={kmModalOpen} onClose={() => setKmModalOpen(false)} title="Actualizar kilometraje" description="El kilometraje actual se usa para calcular los mantenimientos próximos y vencidos.">
        <div className="space-y-4">
          <div>
            <Label htmlFor="km-current">Kilometraje actual (km)</Label>
            <Input id="km-current" type="number" min="0" value={newKm} onChange={(e) => setNewKm(e.target.value)} />
            <FieldError message={kmError ?? undefined} />
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setKmModalOpen(false)}>Cancelar</Button>
            <Button onClick={handleUpdateKm} disabled={busy}>{busy ? 'Guardando...' : 'Guardar'}</Button>
          </div>
        </div>
      </Modal>
      <Modal open={!!historyItem} onClose={() => setHistoryItem(null)} title={`Historial: ${historyItem?.name ?? ''}`} description="Todas las intervenciones registradas para este componente, de más reciente a más antiguo.">
        <ItemHistory item={historyItem} records={historyItem ? itemRecords(historyItem.id) : []} />
      </Modal>
    </div>
  )
}

function SummaryCard({ label, value, tone, icon }: { label: string; value: number; tone: 'emerald' | 'amber' | 'rose'; icon: React.ReactNode }) {
  const styles = {
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    rose: 'bg-rose-50 text-rose-600',
  }[tone]
  return (
    <Card className="p-4 flex items-center gap-4">
      <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${styles}`}>{icon}</div>
      <div>
        <p className="text-sm text-slate-500">{label}</p>
        <p className="text-2xl font-bold text-slate-900 tabular-nums">{value}</p>
      </div>
    </Card>
  )
}

function ItemHistory({ item, records }: { item: MaintenanceItem | null; records: MaintenanceRecord[] }) {
  if (!item) return null
  if (records.length === 0) return <p className="text-sm text-slate-500 py-4">Aún no hay intervenciones registradas para este componente.</p>
  return (
    <div className="space-y-3">
      {records.map((rec, idx) => (
        <div key={rec.id} className="rounded-xl border border-slate-100 p-4 bg-slate-50/50">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-900">{formatDate(rec.service_date)}</p>
            {idx === 0 && <span className="badge bg-brand-50 text-brand-700">Última</span>}
          </div>
          <p className="text-xs text-slate-500 mt-1">{formatKm(rec.service_km)}{rec.brand ? ` · ${rec.brand}` : ''}{rec.reference ? ` (${rec.reference})` : ''}</p>
          {(rec.next_service_km !== null || rec.next_service_date) && (
            <p className="text-xs text-slate-500 mt-1">Próximo: {formatKm(rec.next_service_km)}{rec.next_service_km !== null && rec.next_service_date ? ' · ' : ''}{formatDate(rec.next_service_date)}</p>
          )}
          {rec.cost != null && <p className="text-xs text-slate-500 mt-1">Coste: {Number(rec.cost).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })}</p>}
          {rec.notes && <p className="text-xs text-slate-600 mt-2">{rec.notes}</p>}
        </div>
      ))}
    </div>
  )
}
