import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  // Mock API는 개발 서버에서만 켜진다. 운영 빌드(mode=production)에서는 항상 false → 번들에서 제거된다.
  const mock = mode !== 'production' && env.VITE_USE_MOCK !== 'false' && (env.VITE_USE_MOCK === 'true' || !env.VITE_SUPABASE_URL);
  const version = process.env.GITHUB_RUN_ID
    ? process.env.GITHUB_RUN_ID + '.' + process.env.GITHUB_RUN_ATTEMPT
    : 'local-' + Date.now();
  return {
    build: { rollupOptions: { input: ['index.html', 'cards/index.html'] } },
    base: '/nnn-2026-year-end/',
    plugins: [react(), {
      name: 'deployment-version',
      generateBundle() {
        const wasmDir = 'node_modules/@mediapipe/tasks-vision/wasm';
        for (const name of readdirSync(wasmDir)) this.emitFile({type: 'asset', fileName: 'vision/' + name, source: readFileSync(wasmDir + '/' + name)});
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version }) });
      },
    }],
    define: { 'import.meta.env.VITE_BUILD_VERSION': JSON.stringify(version), __MOCK__: JSON.stringify(mock) },
    server: { host: true, port: 5173 },
  };
});
