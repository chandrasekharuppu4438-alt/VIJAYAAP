import { defineConfig } from '@playwright/test';
import fs from 'node:fs';

const windowsChromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const useLocalChrome = process.platform === 'win32' && fs.existsSync(windowsChromePath);

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: /.*\.pw\.ts$/,
  timeout: 45_000,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:4199',
    headless: true,
    ...(useLocalChrome
      ? {
          launchOptions: {
            executablePath: windowsChromePath,
          },
        }
      : {}),
  },
  webServer: {
    command: 'npx tsx server.ts',
    url: 'http://127.0.0.1:4199/api/v1/ready',
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      NODE_ENV: 'development',
      PORT: '4199',
      REQUIRE_API_AUTH: 'false',
    },
  },
});
