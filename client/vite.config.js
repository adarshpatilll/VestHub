import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

// Let missing module requests reach Vite's 404 handler instead of the SPA shell.
function installAssetFallbackGuard(server) {
   server.middlewares.use((request, _response, next) => {
      const pathname = request.url?.split("?", 1)[0] || "";
      // Vite uses the original Accept header to distinguish CSS imports from stylesheets.
      if (/\.(?:[cm]?js|jsx|tsx?|wasm)$/i.test(pathname)) {
         request.headers.accept = "application/javascript, application/wasm";
      }
      next();
   });
}

const assetFallbackGuard = {
   name: "vesthub-asset-fallback-guard",
   configureServer: installAssetFallbackGuard,
   configurePreviewServer: installAssetFallbackGuard,
};

// https://vitejs.dev/config/
export default defineConfig({
   cacheDir: ".vite.local",
   plugins: [
      assetFallbackGuard,
      react(),
      tailwindcss(),
      VitePWA({
         registerType: "autoUpdate",
         injectRegister: "auto",
         includeAssets: ["favicon.png", "robots.txt", "manifest.json", "icons/*.png"],
         manifest: false,
         workbox: {
            navigateFallback: "/index.html",
            navigateFallbackDenylist: [/^\/assets\//],
            globIgnores: ["**/service-worker.js"],
            globPatterns: ["**/*.{js,css,html,png,svg}"],
         },
      }),
   ],
   build: {
      minify: "terser",
      terserOptions: {
         compress: {
            drop_console: true,
            drop_debugger: true,
         },
      },
   },
});
