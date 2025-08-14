import { defineConfig } from 'vite';

export default defineConfig({
  // Define a base URL para assets e links relativos no HTML
  // '.' significa relativo ao diretório raiz do HTML (a pasta 'dist' neste caso)
  base: './', // <--- Adicione ou ajuste esta linha
  build: {
    outDir: 'dist',
    rollupOptions: {
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: (assetInfo) => {
          if (assetInfo.name.endsWith('.css')) {
            return 'assets/[name]-[hash].[ext]';
          }
          if (/\.(glb|gltf|bin|png|jpg|jpeg|svg|gif|woff|woff2|ttf|otf|mp3|wav|ogg)$/.test(assetInfo.name)) {
            return 'assets/[name]-[hash].[ext]';
          }
          return 'assets/[name]-[hash].[ext]';
        },
      },
    },
  },
});