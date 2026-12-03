import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import path from "node:path";

// Builds into the parent folder (mma/), next to img/, admin.html and supabase/.
export default defineConfig({
  base: "./",
  plugins: [react(), tailwind()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  publicDir: false,
  build: { outDir: "..", emptyOutDir: false, assetsDir: "assets", chunkSizeWarningLimit: 900 },
  server: { fs: { allow: [".."] } },
});
