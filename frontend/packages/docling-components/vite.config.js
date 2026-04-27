const path = require('path');
const { defineConfig } = require('vite');

module.exports = defineConfig({
  build: {
    lib: {
      entry: path.resolve(__dirname, 'src/index.ts'),
      name: 'DoclingComponents',
      fileName: format => `index.${format}.js`,
      formats: ['es', 'umd']
    },
    rollupOptions: {
      // Don't externalize lit for local builds to avoid CSS processing issues
      external: [],
      output: {
        globals: {},
      },
    },
    // Ensure proper CSS handling
    cssCodeSplit: false,
    minify: false, // Disable minification for easier debugging
  },
  define: {
    'process.env.NODE_ENV': '"production"'
  }
});
