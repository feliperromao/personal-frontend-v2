import { expect, test } from '@playwright/test';

test('renova a sessão ao recarregar sem persistir o token de acesso', async ({ page }) => {
  const user = { id: 'student-1', type: 'STUDENT', name: 'Aluno de teste' };
  const accessToken = 'temporary-access-token';
  await page.addInitScript(({ user }) => {
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('auth-token', 'obsolete-test-token');
  }, { user });
  await page.route('**/auth/refresh', async (route) => {
    const headers = {
      'Access-Control-Allow-Origin': 'http://127.0.0.1:4173',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'Content-Type',
    };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    return route.fulfill({ json: { access_token: accessToken, user }, headers });
  });
  await page.route('**/training-progress', (route) => {
    if (route.request().headers().authorization === `Bearer ${accessToken}`) return route.fulfill({ json: [] });
    return route.fulfill({ status: 401, json: {} });
  });
  await page.route('**/training-progress/current', (route) => route.fulfill({ json: null }));
  await page.route('**/training-progress/weekly-activity?*', (route) => route.fulfill({ json: { completed_at: [] } }));
  await page.route('**/students/me/*/access', (route) => route.fulfill({ json: {} }));

  const renewed = page.waitForRequest(request =>
    request.url().endsWith('/training-progress') && request.headers().authorization === `Bearer ${accessToken}`,
  );
  await page.goto('/my-workouts');
  await renewed;
  await expect(page.getByRole('heading', { name: 'Meus treinos' })).toBeVisible();
  expect(await page.evaluate(() => [localStorage.getItem('auth-token'), sessionStorage.getItem('auth-token')])).toEqual([null, null]);
});
