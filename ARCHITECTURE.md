# Arquitectura de AutoCare

## Visión general

Aplicación SPA de uso personal (un propietario gestiona sus propios vehículos), sin backend propio: todo el acceso a datos pasa por el SDK de Supabase (Postgres + Auth + Storage) con Row Level Security (RLS).

```
Usuario (React SPA)
   ├── Supabase Auth (Email / Google)
   ├── Supabase Postgres (RLS por user_id)
   └── Supabase Storage (fotos en vehicle-photos/<user_id>/...)
```

## Estructura de carpetas

```
autocare/
├── .env.example                     # Variables de entorno (sin credenciales inventadas)
├── README.md                        # Pasos de configuración
├── ARCHITECTURE.md                  # Este documento
├── supabase/
│   └── schema.sql                   # Tablas, índices, RLS, triggers y Storage
├── index.html
├── vite.config.ts
├── tsconfig.json
└── src/
    ├── main.tsx                     # Bootstrap + BrowserRouter + AuthProvider
    ├── App.tsx                      # Rutas protegidas / públicas
    ├── index.css                    # Tailwind v4 + design tokens
    ├── types/
    │   └── index.ts                 # Modelos TS (Profile, Vehicle, MaintenanceItem, ...)
    ├── lib/
    │   └── supabase.ts              # Cliente Supabase desde variables de entorno
    ├── context/
    │   ├── AuthContext.tsx          # Sesión, perfil, login/registro/recuperación/logout
    │   └── GarageContext.tsx        # Carga compartida de vehículos, componentes e historial
    ├── utils/
    │   └── maintenance.ts           # Cálculo de km/días restantes, estados y formateo
    ├── components/
    │   ├── AppLayout.tsx            # Sidebar (escritorio) + barra inferior (móvil)
    │   ├── VehicleFormModal.tsx     # Alta/edición de vehículos + subida de foto
    │   ├── MaintenanceItemFormModal.tsx  # Alta/edición de componentes
    │   ├── ServiceFormModal.tsx     # Registro de intervenciones (programadas o no)
    │   └── ui/
    │       ├── index.tsx            # Button, Input, Card, EmptyState, Spinner, ...
    │       └── Modal.tsx            # Modal y ConfirmDialog
    └── pages/
        ├── AuthPage.tsx             # Login, registro, recuperación, Google
        ├── ResetPasswordPage.tsx    # Establecer nueva contraseña
        ├── DashboardPage.tsx        # Resumen global y alertas
        ├── VehiclesPage.tsx         # Listado, búsqueda, alta/edición/baja
        ├── VehicleDetailPage.tsx    # Panel del vehículo, componentes, filtros, historial
        └── SettingsPage.tsx         # Alertas por defecto y cuenta
```

## Modelo de datos (PostgreSQL)

| Tabla | Propósito | Clave principal | Relaciones |
| --- | --- | --- | --- |
| `profiles` | Datos del usuario, creado por trigger al registrarse | `id uuid` → `auth.users(id)` | 1:N con todas las demás |
| `vehicles` | Vehículos del usuario | `id uuid` | `user_id` → `profiles(id)` |
| `maintenance_items` | Estado actual de cada componente configurado | `id uuid` | `vehicle_id` → `vehicles(id)`, `user_id` → `profiles(id)` |
| `maintenance_records` | Historial inmutable de intervenciones | `id uuid` | `maintenance_item_id` → `maintenance_items(id)`, `vehicle_id` → `vehicles(id)` |
| `notification_settings` | Preferencias globales de alertas (base para email/push) | `id uuid`, `user_id unique` | `user_id` → `profiles(id)` |

### Campos clave de `maintenance_items`

- Identificación: `name` (texto libre, con sugerencias), `category` (texto libre opcional), `brand`, `reference`, `description`, `notes`.
- Última intervención: `last_service_date`, `last_service_km`.
- Próximo cambio: `next_service_km`, `next_service_date` — **independientes y opcionales**.
- Alertas: `alert_km_before`, `alert_days_before` (personalizables por componente).

### Separación entre estado actual e historial

- `maintenance_items` representa **la configuración vigente** del componente (última instalación + próximo objetivo).
- `maintenance_records` guarda **cada intervención** con snapshot de la fecha, kilómetros, repuesto, coste y próximo objetivo configurado en ese momento.
- Al crear un componente con datos de instalación, se genera su primer registro.
- Al registrar un cambio, se inserta un nuevo registro y se actualiza el componente; **nunca se borran registros anteriores**.
- También se pueden registrar intervenciones sin componente previo (mantenimientos ya realizados), creando el componente y su registro en la misma operación.

## Seguridad (RLS + refuerzos)

- Todas las tablas con datos privados tienen `enable row level security` y políticas `auth.uid() = user_id` para SELECT/INSERT/UPDATE/DELETE.
- Triggers `enforce_maintenance_ownership()` impiden que un usuario cree o modifique un componente o registro apuntando a un vehículo o componente de otra cuenta (defensa en profundidad frente a claves foráneas que solo validan existencia).
- Storage: bucket `vehicle-photos` con lectura pública y escritura/borrado restringido a la carpeta `<auth.uid()>/...`.

## Cálculo de estados (`src/utils/maintenance.ts`)

- `kmRestantes = next_service_km - current_km` (null si no se configuró).
- `diasRestantes = next_service_date - hoy` (null si no se configuró).
- Orden de prioridad:
  1. `overdue` (Vencido): cualquiera de los dos valores < 0.
  2. `due` (Pendiente): cualquiera de los dos valores = 0.
  3. `upcoming` (Próximo): cualquiera de los dos ≤ umbral configurado (`alert_km_before` / `alert_days_before`).
  4. `ok` (Al día): en caso contrario, o si no hay ningún objetivo programado.
- Si ambos objetivos están configurados, se evalúan de forma independiente y se dispara la alerta más severa (OR).

## Preparación para futuras fases

- `notifications_settings` + `email_enabled` / `push_enabled`: base para envío de correos y push (requiere Edge Functions o integración CRM en fases posteriores).
- `maintenance_records.cost`: preparado para control de gastos y exportaciones.
- Estructura de componentes/historial permite añadir adjuntos de facturas (nuevo bucket storage), gráficos de kilometraje, exportación PDF/Excel y transferencia de vehículos sin cambiar el modelo central.
