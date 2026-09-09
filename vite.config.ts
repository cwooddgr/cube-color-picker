import { defineConfig } from 'vite';
import { resolve } from 'path';
import cssInjectedByJsPlugin from 'vite-plugin-css-injected-by-js';

export default defineConfig(({ command, mode }) => {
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

  // Demo build: static site served at https://dgrlabs.co/cube-color-picker/
  // (copied into the dgrlabs_co repo by `npm run publish:demo`)
  if (mode === 'demo') {
    return {
      root: 'demo',
      base: '/cube-color-picker/',
      resolve: {
        alias: {
          'cube-color-picker': resolve(__dirname, 'src/index.ts'),
        },
      },
      build: {
        outDir: resolve(__dirname, 'demo-dist'),
        emptyOutDir: true,
      },
    };
  }

  // Library build: produce the package bundle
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
