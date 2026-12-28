import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle, ArrowRight, Calendar, Car, CheckCircle2, Clock, Gauge, History, Wrench,
} from 'lucide-react'
import { useGarage } from '../context/GarageContext'
import { useAuth } from '../context/AuthContext'
import { Card, EmptyState, PageLoader } from '../components/ui'
import { daysRemaining, formatDate, formatKm, getMaintenanceStatus, kmRemaining, statusLabel, statusTone } from '../utils/maintenance'
import type { MaintenanceItem, Vehicle } from '../types'

interface EnrichedItem {
  item: MaintenanceItem
  vehicle: Vehicle
  status: ReturnType<typeof getMaintenanceStatus>
  kmLeft: number | null
  daysLeft: number | null
}

export function DashboardPage() {
  const { vehicles, items, records, loading } = useGarage()
  const { profile, user } = useAuth()

  const enriched = useMemo<EnrichedItem[]>(() => {
    const vMap = new Map(vehicles.map((v) => [v.id, v]))
    return items.flatMap((item) => {
      const vehicle = vMap.get(item.vehicle_id)
      if (!vehicle) return []
      return [{
        item,
        vehicle,
        status: getMaintenanceStatus(item, Number(vehicle.current_km)),
        kmLeft: kmRemaining(item, Number(vehicle.current_km)),
        daysLeft: daysRemaining(item),
      }]
    })
  }, [vehicles, items])

  const attention = useMemo(() =>
    enriched.filter((e) => e.status !== 'ok').sort((a, b) => {
      const rank: Record<string, number> = { overdue: 0, due: 1, upcoming: 2, ok: 3 }
      return rank[a.status] - rank[b.status]
    }), [enriched])

  const overdue = enriched.filter((e) => e.status === 'overdue' || e.status === 'due')
  const upcoming = enriched.filter((e) => e.status === 'upcoming')
  const ok = enriched.filter((e) => e.status === 'ok')

  const nextScheduled = useMemo(() =>
    enriched.filter((e) => e.item.next_service_km !== null || e.item.next_service_date)
      .sort((a, b) => {
        const aScore = a.daysLeft ?? 99999
        const bScore = b.daysLeft ?? 99999
        return aScore - bScore
      }).slice(0, 6), [enriched])

  const recentRecords = useMemo(() => records.slice(0, 6), [records])
  const name = profile?.full_name || user?.email?.split('@')[0] || 'there'

  if (loading) return <PageLoader />

  return (
    <div className="space-y-7">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">Hola, {name}</h1>
        <p className="text-sm text-slate-500 mt-1">Resumen del estado y mantenimiento de tus vehículos.</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Vehículos" value={vehicles.length} icon={<Car size={20} />} tone="brand" />
        <StatCard label="Al día" value={ok.length} icon={<CheckCircle2 size={20} />} tone="emerald" />
        <StatCard label="Próximos" value={upcoming.length} icon={<Clock size={20} />} tone="amber" />
        <StatCard label="Vencidos" value={overdue.length} icon={<AlertTriangle size={20} />} tone="rose" />
      </div>

      {vehicles.length === 0 ? (
        <Card><EmptyState
          icon={<Car size={28} />}
          title="Tu garaje está vacío"
          description="Agrega tu primer vehículo para empezar a registrar componentes, repuestos y fechas de cambio."
          action={<Link to="/vehicles" className="btn btn-primary"><Car size={16} /> Ir a mis vehículos</Link>}
        /></Card>
      ) : (
        <>
          {/* Attention cards */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Mantenimientos que requieren atención</h2>
              <span className="text-xs font-medium text-slate-500">{attention.length} {attention.length === 1 ? 'aviso' : 'avisos'}</span>
            </div>
            {attention.length === 0 ? (
              <Card className="p-5 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600"><CheckCircle2 size={22} /></div>
                <div>
                  <p className="font-semibold text-slate-900 text-sm">Todo bajo control</p>
                  <p className="text-xs text-slate-500">Ningún mantenimiento está próximo o vencido.</p>
                </div>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {attention.map(({ item, vehicle, status, kmLeft, daysLeft }) => {
                  const tone = statusTone(status)
                  return (
                    <Link key={item.id} to={`/vehicles/${vehicle.id}`}>
                      <Card className={`p-4 border-l-4 hover:shadow-md transition-shadow ${tone.soft} ${tone.left}`}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{vehicle.brand} {vehicle.model}</p>
                            <h3 className="font-bold text-slate-900 text-sm truncate mt-0.5">{item.name}</h3>
                          </div>
                          <span className={`badge shrink-0 ${tone.badge}`}><span className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />{statusLabel(status)}</span>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-slate-700">
                          {kmLeft !== null && <span className={kmLeft <= Number(item.alert_km_before) ? 'text-rose-700' : ''}>{kmLeft < 0 ? `${Math.abs(kmLeft).toLocaleString('es-ES')} km excedidos` : `Faltan ${kmLeft.toLocaleString('es-ES')} km`}</span>}
                          {daysLeft !== null && <span className={daysLeft <= Number(item.alert_days_before) ? 'text-rose-700' : ''}>{daysLeft < 0 ? `${Math.abs(daysLeft)} días vencido` : `Faltan ${daysLeft} días`}</span>}
                        </div>
                      </Card>
                    </Link>
                  )
                })}
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {/* Vehicles km */}
            <Card className="xl:col-span-1 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="font-bold text-slate-900 text-base">Mis vehículos</h2>
                <Link to="/vehicles" className="text-xs font-semibold text-brand-600 hover:text-brand-700 flex items-center gap-1">Ver todos <ArrowRight size={13} /></Link>
              </div>
              <div className="divide-y divide-slate-100">
                {vehicles.map((v) => {
                  const vAlerts = attention.filter((e) => e.vehicle.id === v.id).length
                  return (
                    <Link key={v.id} to={`/vehicles/${v.id}`} className="flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50 transition-colors">
                      <div className="h-11 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                        {v.photo_url ? <img src={v.photo_url} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center text-slate-300"><Car size={20} /></div>}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 truncate">{v.brand} {v.model}</p>
                        <p className="text-xs text-slate-500 flex items-center gap-1"><Gauge size={12} /> {formatKm(v.current_km)}</p>
                      </div>
                      {vAlerts > 0 && <span className="badge bg-amber-50 text-amber-700 ring-1 ring-amber-200">{vAlerts}</span>}
                    </Link>
                  )
                })}
              </div>
            </Card>

            {/* Next scheduled */}
            <Card className="xl:col-span-1 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                <Calendar size={17} className="text-brand-600" />
                <h2 className="font-bold text-slate-900 text-base">Próximos cambios</h2>
              </div>
              {nextScheduled.length === 0 ? (
                <EmptyState icon={<Calendar size={22} />} title="Sin cambios programados" description="Configura próximos cambios en tus componentes." />
              ) : (
                <div className="divide-y divide-slate-100">
                  {nextScheduled.map(({ item, vehicle, kmLeft, daysLeft }) => (
                    <Link key={item.id} to={`/vehicles/${vehicle.id}`} className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50 transition-colors">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{item.name}</p>
                        <p className="text-xs text-slate-500 truncate">{vehicle.brand} {vehicle.model}</p>
                      </div>
                      <div className="text-right shrink-0 text-xs">
                        {kmLeft !== null && <p className="font-semibold text-slate-700">{kmLeft >= 0 ? `${kmLeft.toLocaleString('es-ES')} km` : `${Math.abs(kmLeft)} km exced.`}</p>}
                        {daysLeft !== null && <p className="text-slate-500">{daysLeft >= 0 ? `${daysLeft} días` : `${Math.abs(daysLeft)} d venc.`}</p>}
                        {item.next_service_date && <p className="text-[11px] text-slate-400">{formatDate(item.next_service_date)}</p>}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </Card>

            {/* Recent services */}
            <Card className="xl:col-span-1 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                <History size={17} className="text-brand-600" />
                <h2 className="font-bold text-slate-900 text-base">Últimos mantenimientos</h2>
              </div>
              {recentRecords.length === 0 ? (
                <EmptyState icon={<Wrench size={22} />} title="Sin mantenimientos aún" description="Registra instalaciones y cambios para construir tu historial." />
              ) : (
                <div className="divide-y divide-slate-100">
                  {recentRecords.map((rec) => {
                    const v = vehicles.find((x) => x.id === rec.vehicle_id)
                    const item = items.find((x) => x.id === rec.maintenance_item_id)
                    return (
                      <Link key={rec.id} to={`/vehicles/${rec.vehicle_id}`} className="flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50 transition-colors">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Wrench size={16} /></div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-slate-900 truncate">{item?.name ?? 'Mantenimiento'}</p>
                          <p className="text-xs text-slate-500 truncate">{v?.brand} {v?.model} · {formatKm(rec.service_km)}</p>
                        </div>
                        <span className="text-xs text-slate-400 shrink-0">{formatDate(rec.service_date)}</span>
                      </Link>
                    )
                  })}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  )
}

function StatCard({ label, value, icon, tone }: { label: string; value: number; icon: React.ReactNode; tone: 'brand' | 'emerald' | 'amber' | 'rose' }) {
  const styles = {
    brand: 'bg-brand-50 text-brand-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    rose: 'bg-rose-50 text-rose-600',
  }[tone]
  return (
    <Card className="p-4 sm:p-5 flex items-center gap-3 sm:gap-4">
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${styles}`}>{icon}</div>
      <div>
        <p className="text-xs sm:text-sm text-slate-500">{label}</p>
        <p className="text-2xl font-extrabold text-slate-900 tabular-nums">{value}</p>
      </div>
    </Card>
  )
}
