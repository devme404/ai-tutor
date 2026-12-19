import mdx from '@mdx-js/rollup';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import remarkGfm from 'remark-gfm';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [
    mdx({
      remarkPlugins: [remarkGfm],
      providerImportSource: '@mdx-js/react',
    }),
    react(),
    tailwindcss(),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/react/') || id.includes('/node_modules/react-dom/')) {
            return 'vendor-react';
          }
          if (id.includes('/node_modules/lucide-react/')) {
            return 'vendor-icons';
          }
          if (
            id.includes('/node_modules/react-markdown/') ||
            id.includes('/node_modules/@mdx-js/') ||
            id.includes('/node_modules/remark-') ||
            id.includes('/node_modules/micromark') ||
            id.includes('/node_modules/mdast-') ||
            id.includes('/node_modules/hast-') ||
            id.includes('/node_modules/unified/')
          ) {
            return 'vendor-markdown';
          }
          if (id.includes('/src/fixtures/')) {
            if (id.includes('04-vibe-disaster')) {
              return 'fixtures-ep06-vibe';
            }
            if (id.includes('04-spec-success')) {
              return 'fixtures-ep06-spec';
            }
            if (id.includes('03-')) {
              return 'fixtures-ep03';
            }
            return 'fixtures-core';
          }
          if (id.includes('/src/components/explainer/')) {
            if (
              id.includes('InteractiveCanvasShell') ||
              id.includes('ExplainerPrimitives') ||
              id.includes('motion')
            ) {
              return 'course-explainers-shell';
            }
            if (id.includes('Ep01') || id.includes('Ep02') || id.includes('Ep03')) {
              return 'course-explainers-part1';
            }
            return 'course-explainers-part2';
          }
          if (id.includes('/src/data/scripts/')) {
            return 'course-scripts';
          }
          if (id.includes('/src/content/')) {
            return 'course-content';
          }
        },
      },
    },
  },
});
