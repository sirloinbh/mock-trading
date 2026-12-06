// Managed file. Edit it in sirloinbh/project-standards templates/app/frontend/
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
// Ports come from the central registry (slot 13). Browser tests run the API on 3213 so a local dev server can keep 3113.
const api = process.env['API_PROXY_TARGET'] ?? 'http://127.0.0.1:3113';
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5213, strictPort: true, proxy: { '/api': api } },
});
