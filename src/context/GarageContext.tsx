import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import type { MaintenanceItem, MaintenanceRecord, Vehicle } from '../types'

interface GarageContextValue {
  vehicles: Vehicle[]
  items: MaintenanceItem[]
  records: MaintenanceRecord[]
  loading: boolean
  refresh: () => Promise<void>
}

const GarageContext = createContext<GarageContextValue | undefined>(undefined)

export function GarageProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [items, setItems] = useState<MaintenanceItem[]>([])
  const [records, setRecords] = useState<MaintenanceRecord[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    if (!user) return
    setLoading(true)
    const [vRes, iRes, rRes] = await Promise.all([
      supabase.from('vehicles').select('*').order('created_at', { ascending: false }),
      supabase.from('maintenance_items').select('*').order('name', { ascending: true }),
      supabase.from('maintenance_records').select('*').order('service_date', { ascending: false }).order('created_at', { ascending: false }),
    ])
    if (!vRes.error) setVehicles((vRes.data ?? []) as Vehicle[])
    if (!iRes.error) setItems((iRes.data ?? []) as MaintenanceItem[])
    if (!rRes.error) setRecords((rRes.data ?? []) as MaintenanceRecord[])
    setLoading(false)
  }, [user])

  useEffect(() => {
    if (!user) {
      setVehicles([]); setItems([]); setRecords([]); setLoading(false)
      return
    }
    refresh()
  }, [user, refresh])

  const value = useMemo(() => ({ vehicles, items, records, loading, refresh }), [vehicles, items, records, loading, refresh])
  return <GarageContext.Provider value={value}>{children}</GarageContext.Provider>
}

export function useGarage() {
  const ctx = useContext(GarageContext)
  if (!ctx) throw new Error('useGarage must be used within GarageProvider')
  return ctx
}
