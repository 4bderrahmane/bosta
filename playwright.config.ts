import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:4196";
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  use: { baseURL, channel: process.env.BOSTA_BROWSER ?? "chrome" },
  webServer: {
    command: "node server/src/main.ts",
    env: { PORT: "4196", HOST: "127.0.0.1" },
    url: baseURL,
  },
});
