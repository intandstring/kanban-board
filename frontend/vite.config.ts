import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    // 5173 is personal-dashboard, 5174 is pokemon-card-tracker.
    port: 5175,
    proxy: {
      // The local backend profile runs on 8090 (8080 belongs to
      // personal-dashboard), so both stacks can be up at once.
      "/api": {
        target: "http://localhost:8090",
        changeOrigin: true,
      },
    },
  },
});
