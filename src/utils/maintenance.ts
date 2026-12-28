import type { MaintenanceItem, MaintenanceStatus } from '../types'

export function kmRemaining(item: MaintenanceItem, currentKm: number): number | null {
  if (item.next_service_km == null) return null
  return Number(item.next_service_km) - Number(currentKm)
}

export function daysRemaining(item: MaintenanceItem, today = new Date()): number | null {
  if (!item.next_service_date) return null
  const target = new Date(item.next_service_date + 'T00:00:00')
  const base = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const diffMs = target.getTime() - base.getTime()
  return Math.round(diffMs / (1000 * 60 * 60 * 24))
}

export function getMaintenanceStatus(item: MaintenanceItem, currentKm: number, today = new Date()): MaintenanceStatus {
  const kmLeft = kmRemaining(item, currentKm)
  const daysLeft = daysRemaining(item, today)

  // No schedule configured => treat as ok (nothing to alert on)
  if (kmLeft === null && daysLeft === null) return 'ok'

  const kmOverdue = kmLeft !== null && kmLeft < 0
  const dateOverdue = daysLeft !== null && daysLeft < 0
  if (kmOverdue || dateOverdue) return 'overdue'

  const kmDue = kmLeft !== null && kmLeft === 0
  const dateDue = daysLeft !== null && daysLeft === 0
  if (kmDue || dateDue) return 'due'

  const kmUpcoming = kmLeft !== null && kmLeft <= Number(item.alert_km_before)
  const dateUpcoming = daysLeft !== null && daysLeft <= Number(item.alert_days_before)
  if (kmUpcoming || dateUpcoming) return 'upcoming'

  return 'ok'
}

export function statusLabel(status: MaintenanceStatus): string {
  switch (status) {
    case 'ok': return 'Al día'
    case 'upcoming': return 'Próximo'
    case 'due': return 'Pendiente'
    case 'overdue': return 'Vencido'
  }
}

export function statusTone(status: MaintenanceStatus) {
  switch (status) {
    case 'ok':
      return { badge: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200', dot: 'bg-emerald-500', bar: 'bg-emerald-500', soft: 'bg-emerald-50 border-emerald-200', left: 'border-l-emerald-500' }
    case 'upcoming':
      return { badge: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200', dot: 'bg-amber-500', bar: 'bg-amber-500', soft: 'bg-amber-50 border-amber-200', left: 'border-l-amber-500' }
    case 'due':
      return { badge: 'bg-orange-50 text-orange-700 ring-1 ring-orange-200', dot: 'bg-orange-500', bar: 'bg-orange-500', soft: 'bg-orange-50 border-orange-200', left: 'border-l-orange-500' }
    case 'overdue':
      return { badge: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200', dot: 'bg-rose-500', bar: 'bg-rose-500', soft: 'bg-rose-50 border-rose-200', left: 'border-l-rose-500' }
  }
}

export function formatKm(km: number | null | undefined): string {
  if (km === null || km === undefined) return '—'
  return `${Number(km).toLocaleString('es-ES', { maximumFractionDigits: 1 })} km`
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso + 'T00:00:00')
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export function formatDateLong(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso + 'T00:00:00')
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })
}

export function todayISO(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
