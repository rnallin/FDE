import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname) },
  },
  test: {
    environment: "node",
    testTimeout: 60000,
    hookTimeout: 60000,
    exclude: ["e2e/**", "node_modules/**"],
  },
});
