import {expect, test} from '@playwright/test';

test.describe('Adohi Keycloak callback security', () => {
    test('rejects a callback with an invalid code', async ({page}) => {
        await page.goto('/auth/callback?code=invalid&state=wrong');
        await expect(page).not.toHaveURL(/[?&]code=/);
        await expect(page).toHaveURL(/\/(auth\/error|en(\/|$)|sign-in)/);
    });

    test('rejects an invalid state', async ({page}) => {
        await page.goto('/auth/callback?code=anything&state=not-the-cookie');
        await expect(page).not.toHaveURL(/[?&]code=/);
    });

    test('sanitizes an open redirect returnTo on the start route', async ({request}) => {
        const response = await request.get('/auth/keycloak?returnTo=https://evil.example', {
            maxRedirects: 0,
        });
        const location = response.headers().location ?? '';
        expect(location).not.toContain('evil.example');
    });
});

test.describe('Login UI', () => {
    test('shows Continue with Keycloak at 1280', async ({page}) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.goto('/en/sign-in');
        await expect(page.getByTestId('keycloak-sign-in-button')).toBeVisible();
        await page.screenshot({ path: 'e2e/screenshots/login-1280.png', fullPage: true });
    });

    test('shows Continue with Keycloak at 768 and 360', async ({page}) => {
        await page.setViewportSize({ width: 768, height: 1024 });
        await page.goto('/en/sign-in');
        await expect(page.getByTestId('keycloak-sign-in-button')).toBeVisible();
        await page.screenshot({ path: 'e2e/screenshots/login-768.png', fullPage: true });
        await page.setViewportSize({ width: 360, height: 800 });
        await expect(page.getByTestId('keycloak-sign-in-button')).toBeVisible();
        await page.screenshot({ path: 'e2e/screenshots/login-360.png', fullPage: true });
    });
});
