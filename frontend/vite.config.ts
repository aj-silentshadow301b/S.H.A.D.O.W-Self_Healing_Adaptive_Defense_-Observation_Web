import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": { target: process.env.API_ORIGIN || "http://127.0.0.1:8000" },
    },
  },
  test: { include: ["tests/**/*.test.tsx", "tests/**/*.test.ts"] },
});
