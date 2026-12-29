import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/*.spec.js",
  webServer: {
    command: "npm run dev -- --port 5284 --strictPort --bypass-lock",
    url: "http://localhost:5284",
    env: {
      VITE_SUPABASE_URL: "https://split-test.supabase.co",
      VITE_SUPABASE_KEY: "test-only",
    },
  },
  use: { baseURL: "http://localhost:5284", channel: "chrome" },
});
