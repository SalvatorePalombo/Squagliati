// npm run build        -> dist/: the folder build, for shipping (itch.io, a website)
// npm run build:single -> dist-single/index.html: one file with everything
//                         inlined, which every check opens from disk
// Vitest reads the test block; Playwright has its own config.
import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';

/** The hosted page's public-sharing check accepts only JPEG, PNG, GIF and WebP images. three.js's
 *  GLTFLoader probes AVIF support with a tiny inline AVIF; no model of ours uses AVIF, so the probe
 *  is swapped for an image that fails to load, and the loader reports AVIF as unsupported. */
const noAvifProbe = {
  name: 'no-avif-probe',
  transform(code: string, id: string) {
    if (!id.includes('GLTFLoader')) return null;
    return code.replace(/'data:image\/avif;base64,[A-Za-z0-9+/=]+'/, "'data:image/png;base64,'");
  },
};

export default defineConfig(({ mode }) => ({
  // Relative paths, so the build works from any folder, itch.io included.
  base: './',
  // Assets are imported in the code (new URL('../assets/x.png', import.meta.url)),
  // so Vite hashes them and the single file inlines them. A public folder would
  // not be inlined, so there is none.
  publicDir: false,
  plugins: mode === 'single' ? [noAvifProbe, viteSingleFile()] : [noAvifProbe],
  // The game's page only: other pages in the project (one-shots in prototypes/)
  // are not scanned for packages.
  optimizeDeps: { entries: ['index.html'] },
  build: {
    outDir: mode === 'single' ? 'dist-single' : 'dist',
    emptyOutDir: true,
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
  },
}));
