import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  build: {
    copyPublicDir: false,
    lib: {
      entry: path.resolve(__dirname, 'src/index.ts'),
      formats: ['es', 'cjs'],
      fileName: (format) => (format === 'es' ? 'access-routing.es.js' : 'access-routing.cjs'),
    },
    rollupOptions: {
      external: [
        'react',
        'react-dom',
        'react-router',
        /^react\//,
        /^react-dom\//,
        /^react-router\//,
      ],
      output: {
        globals: {
          react: 'React',
          'react-dom': 'ReactDOM',
          'react/jsx-runtime': 'ReactJSXRuntime',
          'react-router': 'ReactRouter',
        },
      },
    },
  },
});
