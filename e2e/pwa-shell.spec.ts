import { expect, test } from '@playwright/test';

test('expõe manifesto instalável e não cria rolagem horizontal no login', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  const manifest = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(manifest).toBeTruthy();
  const hasHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(hasHorizontalOverflow).toBe(false);
});

test('busca a página na rede e usa o cache do service worker sem conexão', async ({ page, context }) => {
  await page.goto('/login');
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  const networkNavigation = context.waitForEvent('request', (request) =>
    request.serviceWorker() !== null && new URL(request.url()).pathname === '/login',
  );
  const [onlineResponse] = await Promise.all([page.reload(), networkNavigation]);
  expect(onlineResponse?.fromServiceWorker()).toBe(true);

  await context.setOffline(true);
  const offlineResponse = await page.reload();
  expect(offlineResponse?.fromServiceWorker()).toBe(true);
  await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
});
