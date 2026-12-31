import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(({ command }) => ({
  plugins: [react(), tailwindcss(), cloudflare()],
  // Allow Vite dev server's inline React Refresh preamble on GET / without relaxing built/production CSP.
  define: {
    __RENTAL_TATCHAN_VITE_DEV__: JSON.stringify(command === "serve"),
  },
  environments: {
    client: {
      build: {
        rollupOptions: {
          output: {
            manualChunks(id) {
              if (
                id.includes("/node_modules/react/") ||
                id.includes("/node_modules/react-dom/") ||
                id.includes("/node_modules/scheduler/")
              ) {
                return "react-vendor";
              }
              return undefined;
            },
          },
        },
      },
    },
  },
}));
