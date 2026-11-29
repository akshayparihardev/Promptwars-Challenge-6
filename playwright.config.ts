import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  use: {
    baseURL: "http://localhost:3137",
    channel: process.platform === "win32" ? "msedge" : "chromium",
  },
  webServer: {
    command: "npm run start -- -p 3137",
    url: "http://localhost:3137",
    reuseExistingServer: !process.env.CI,
  },
});

