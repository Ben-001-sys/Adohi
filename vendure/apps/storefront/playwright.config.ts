import {defineConfig, devices} from '@playwright/test';

const port = process.env.STOREFRONT_PORT ?? '3001';
const baseURL = process.env.STOREFRONT_BASE_URL ?? `http://127.0.0.1:${port}`;

export default defineConfig({
    testDir: './e2e',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    reporter: [['list']],
    use: {
        baseURL,
        ...devices['Desktop Chrome'],
        launchOptions: {
            args: ['--no-sandbox', '--disable-dev-shm-usage'],
        },
    },
    webServer: {
        command: `pnpm dev -- --port ${port}`,
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
    },
});
