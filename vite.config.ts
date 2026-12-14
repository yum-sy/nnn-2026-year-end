import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  // Mock API는 개발 서버에서만 켜진다. 운영 빌드(mode=production)에서는 항상 false → 번들에서 제거된다.
  const mock = mode !== 'production' && env.VITE_USE_MOCK !== 'false' && (env.VITE_USE_MOCK === 'true' || !env.VITE_SUPABASE_URL);
  return {
    base: '/nnn-2026-year-end/',
    plugins: [react()],
    define: { __MOCK__: JSON.stringify(mock) },
    server: { host: true, port: 5173 },
  };
});
