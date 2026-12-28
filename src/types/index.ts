export type MaintenanceStatus = 'ok' | 'upcoming' | 'due' | 'overdue'

export interface Profile {
  id: string
  email: string | null
  full_name: string | null
  avatar_url: string | null
  created_at: string
  updated_at: string
}

export interface Vehicle {
  id: string
  user_id: string
  brand: string
  model: string
  year: number
  version: string | null
  vehicle_type: string
  plate: string | null
  photo_url: string | null
  current_km: number
  registered_at: string
  notes: string | null
  created_at: string
  updated_at: string
}

export interface MaintenanceItem {
  id: string
  user_id: string
  vehicle_id: string
  name: string
  category: string | null
  brand: string | null
  reference: string | null
  description: string | null
  notes: string | null
  last_service_date: string | null
  last_service_km: number | null
  next_service_km: number | null
  next_service_date: string | null
  alert_km_before: number
  alert_days_before: number
  created_at: string
  updated_at: string
}

export interface MaintenanceRecord {
  id: string
  user_id: string
  vehicle_id: string
  maintenance_item_id: string
  service_date: string
  service_km: number
  brand: string | null
  reference: string | null
  cost: number | null
  notes: string | null
  next_service_km: number | null
  next_service_date: string | null
  created_at: string
}

export interface NotificationSettings {
  id: string
  user_id: string
  email_enabled: boolean
  push_enabled: boolean
  default_alert_km_before: number
  default_alert_days_before: number
}
