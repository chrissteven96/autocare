# AutoCare

Aplicación web para gestionar el mantenimiento preventivo y correctivo de vehículos personales.

## Stack

- React + TypeScript + Vite
- Tailwind CSS
- Supabase (PostgreSQL + Auth + Storage)

## Configuración

1. Instala dependencias:

```bash
npm install
```

2. Crea un proyecto en [Supabase](https://supabase.com) (plan gratuito).

3. Copia `.env.example` a `.env` y completa tus credenciales:

```bash
cp .env.example .env
```

Variables necesarias:

- `VITE_SUPABASE_URL`: URL del proyecto (Settings > API).
- `VITE_SUPABASE_ANON_KEY`: clave pública anon (Settings > API).

> En Windows, guarda `.env` como **UTF-8 sin BOM** (por ejemplo con VS Code). Un BOM al inicio del archivo hace que Vite no lea `VITE_SUPABASE_URL` y la app no pueda conectar con Supabase.

4. En Supabase SQL Editor, ejecuta el archivo `supabase/schema.sql` para crear tablas, políticas RLS y triggers.

5. Configura autenticación en Supabase Dashboard:

- **Email**: habilitado por defecto. Ajusta en Authentication > Providers.
- **Google**: Authentication > Providers > Google. Necesitas un OAuth Client ID/Secret de Google Cloud Console. Añade la URL de callback que te muestra Supabase (`https://<TU_PROYECTO>.supabase.co/auth/v1/callback`) en Google Cloud.
- En Authentication > URL Configuration, agrega:
  - Site URL: `http://localhost:5173` (desarrollo) o tu dominio de producción.
  - Redirect URLs: `http://localhost:5173/**` y la URL de producción.

6. (Opcional) Crea un bucket de Storage llamado `vehicle-photos` como **público** para fotos de vehículos. La política de subida está incluida en el SQL.

7. Inicia el entorno de desarrollo:

```bash
npm run dev
```

## Qué debes proporcionarme/configurar tú

- Crear el proyecto en Supabase (no puedo generar credenciales).
- Completar `.env` con `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
- Ejecutar `supabase/schema.sql` en el SQL Editor de Supabase.
- Configurar el proveedor Google en Supabase si deseas login con Google (requiere credenciales OAuth de Google Cloud).
- Definir la Site URL / Redirect URLs en Supabase según donde despliegues la app.

## Despliegue en Vercel

`vercel.json` ya está configurado (Vite, build `npm run build`, salida `dist` y rewrite SPA para rutas como `/vehicles/:id`).

1. Importa el repositorio de GitHub en [Vercel](https://vercel.com/new) y deja el preset **Vite** (o "Other", con `npm run build` y `dist`).
2. En **Project Settings → Environment Variables**, añade para **Production, Preview y Development**:
   - `VITE_SUPABASE_URL` = URL de tu proyecto Supabase
   - `VITE_SUPABASE_ANON_KEY` = clave pública anon del proyecto
   
   También se aceptan `SUPABASE_URL` y `SUPABASE_ANON_KEY` (sin el prefijo `VITE_`) porque `vite.config.ts` incluye `envPrefix: ['VITE_', 'SUPABASE_']`. **Ambas variables deben usar el mismo prefijo** y estar asignadas a todos los entornos donde pruebes; después de cambiarlas, haz **Redeploy** para que se inyecten en el bundle.
   
   No se incluyen credenciales en el repositorio: `.env` está en `.gitignore`.
3. En **Supabase → Authentication → URL Configuration**:
   - **Site URL**: `https://<tu-dominio>.vercel.app` (o tu dominio personalizado)
   - **Redirect URLs**: añade `https://<tu-dominio>.vercel.app/**` y, para poder probar cada preview de Vercel, `https://*.vercel.app/**`
   
   La app usa `redirectTo: window.location.origin`, por lo que el callback de Google y la recuperación de contraseña funcionan tanto en producción como en previews siempre que el dominio esté en esa lista.
4. Si aún no lo hiciste, ejecuta `supabase/schema.sql` en Supabase (incluye los `GRANT` al rol `authenticated`, políticas RLS y triggers) y verifica con `supabase/diagnose.sql`.
5. Tras el primer deploy, abre la URL de Vercel, inicia sesión con Google y crea un vehículo de prueba.

## Scripts

- `npm run dev` - desarrollo
- `npm run build` - build de producción
- `npm run preview` - vista previa del build
