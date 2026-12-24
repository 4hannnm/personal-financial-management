import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  use: { channel: "msedge", viewport: { width: 1280, height: 900 } },
});
