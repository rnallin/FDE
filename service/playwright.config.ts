import { defineConfig } from "@playwright/test";

const PORT = 3100;

export default defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  retries: 0,
  workers: 3,
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
  webServer: {
    command: `rm -rf .data/e2e && DATABASE_URL=pglite:./.data/e2e BETTER_AUTH_SECRET=e2e-secret-e2e-secret-e2e-secret BETTER_AUTH_URL=http://localhost:${PORT} ENCRYPTION_KEY=${Buffer.alloc(32, 9).toString("base64")} npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
