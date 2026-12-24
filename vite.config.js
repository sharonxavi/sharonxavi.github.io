import { defineConfig } from 'vite';
import { head, render } from './src/template.js';

// Writes the content into the HTML itself, so the text is there for search engines and before any script runs.
export default defineConfig({
  base: './',
  plugins: [{
    name: 'content-into-html',
    transformIndexHtml: { order: 'pre', handler: (html) => html.replace('<!--head-->', head()).replace('<!--app-->', () => render()) },
    configureServer(server) { server.watcher.on('change', (f) => { if (/(content|template|cases|ask)\.js$|asked\.json$/.test(f)) server.restart(); }); },
  }],
  build: { chunkSizeWarningLimit: 900, assetsInlineLimit: 2048 },
});
