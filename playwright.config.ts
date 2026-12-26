import { defineConfig } from "@playwright/test";

/** Tests the built site in out/, so run `npm run build` first. */
export default defineConfig({
  testDir: "tests",
  workers: 1,
  timeout: 60_000,
  use: { baseURL: "http://localhost:4173" },
  projects: [
    { name: "phone", use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    { name: "laptop", use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: { command: "npx serve out -l 4173 --no-clipboard", url: "http://localhost:4173/en/", reuseExistingServer: false },
});
