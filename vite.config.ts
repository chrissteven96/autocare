import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  // Vite solo inyecta en el cliente las variables con estos prefijos.
  // Se aceptan tanto VITE_* como SUPABASE_* (compatibilidad con Vercel).
  envPrefix: ['VITE_', 'SUPABASE_'],
  plugins: [react(), tailwindcss()],
})
