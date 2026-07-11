import { defineConfig } from 'vite';
import path from 'node:path';

// https://vitejs.dev/config
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        overlay: path.resolve(__dirname, 'overlay.html'),
        player: path.resolve(__dirname, 'player.html'),
      },
    },
  },
});
