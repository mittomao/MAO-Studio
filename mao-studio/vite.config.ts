import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      "/styles/": "http://localhost:4173",
      "/core/runtime/": "http://localhost:4173",
      "/node_modules/three/": "http://localhost:4173",
      "/api": "http://localhost:4173",
      "/out": "http://localhost:4173",
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
