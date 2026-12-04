import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

test('recarrega uma vez quando o módulo de /admin falha e permite tentar novamente', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('auth-token', 'test-token');
    localStorage.setItem('user', JSON.stringify({ type: 'ADMIN', name: 'Admin' }));
  });

  await page.route((url) => ['/personals', '/subscriptions'].includes(url.pathname), (route) => {
    return route.fulfill({ json: [] });
  });

  let failedRequests = 0;
  const adminModule = /\/assets\/Personals-[\w-]+\.js$/;
  await page.route(adminModule, (route) => {
    failedRequests += 1;
    if (failedRequests === 1) {
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><div id="root"></div>' });
    }
    return route.fulfill({ status: 404 });
  });

  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/personals$/);
  await expect(page.getByRole('alert')).toHaveText('Não foi possível abrir esta página');
  expect(failedRequests).toBe(2);

  await page.unroute(adminModule);
  await page.getByRole('button', { name: 'Recarregar página' }).click();
  await expect(page.getByRole('heading', { name: 'Personals' })).toBeVisible();
});
