import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  let outDir = 'dist';
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into the active build output (dist/ or docs/) so
      // relative URLs like "./src/assets/images/..." resolve on GitHub Pages too.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        configResolved(config) {
          outDir = config.build.outDir || 'dist';
        },
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const targetDir = path.resolve(__dirname, outDir);
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const targetAssets = path.resolve(targetDir, 'src/assets');
          if (fs.existsSync(targetDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, targetAssets, {recursive: true, force: true});
          }
          if (path.basename(targetDir) === 'docs') {
            fs.writeFileSync(path.join(targetDir, '.nojekyll'), '');
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
