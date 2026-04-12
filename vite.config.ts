import { defineConfig } from 'vite';
import { resolve } from 'path';
import cssInjectedByJsPlugin from 'vite-plugin-css-injected-by-js';

export default defineConfig(({ command }) => {
  // Dev mode: serve the demo page
  if (command === 'serve') {
    return {
      root: 'demo',
      resolve: {
        alias: {
          'cube-color-picker': resolve(__dirname, 'src/index.ts'),
        },
      },
    };
  }

  // Build mode: produce the library bundle
  return {
    plugins: [cssInjectedByJsPlugin()],
    build: {
      lib: {
        entry: resolve(__dirname, 'src/index.ts'),
        name: 'CubeColorPicker',
        formats: ['es', 'cjs', 'umd'],
        fileName: (format) => format === 'es' ? 'index.js' : format === 'cjs' ? 'index.cjs' : 'index.umd.js',
      },
      outDir: resolve(__dirname, 'dist'),
      sourcemap: true,
    },
  };
});
