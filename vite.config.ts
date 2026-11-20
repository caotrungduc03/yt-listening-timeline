import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { localDataPlugin } from './server/localDataPlugin.ts';

export default defineConfig({
  plugins: [react(), tailwindcss(), localDataPlugin()],
  server: {
    watch: {
      // Prevent writing lesson JSON files into data/ from triggering HMR/full-page reloads.
      ignored: ['**/data/**'],
    },
  },
});
