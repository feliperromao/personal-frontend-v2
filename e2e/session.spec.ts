import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

test('renova a sessão antes das primeiras requisições protegidas do admin', async ({ page }) => {
  const user = { id: 'admin-1', type: 'ADMIN', name: 'Admin de teste' };
  const accessToken = 'temporary-access-token';
  const resourcePaths = ['/personals', '/subscriptions'];
  const protectedRequests: { path: string; authorization?: string }[] = [];
  let refreshCount = 0;
  await page.addInitScript(({ user }) => {
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('auth-token', 'obsolete-test-token');
  }, { user });
  const headers = {
    'Access-Control-Allow-Origin': 'http://127.0.0.1:4173',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  };
  await page.route('**/auth/refresh', (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    refreshCount++;
    return route.fulfill({ json: { access_token: accessToken, user }, headers });
  });
  await page.route((url) => resourcePaths.includes(url.pathname), (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const authorization = request.headers().authorization;
    protectedRequests.push({ path: new URL(request.url()).pathname, authorization });
    if (authorization === `Bearer ${accessToken}`) return route.fulfill({ json: [], headers });
    return route.fulfill({ status: 401, json: {}, headers });
  });

  const loaded = Promise.all(resourcePaths.map(path =>
    page.waitForResponse(response => new URL(response.url()).pathname === path && response.ok()),
  ));
  await page.goto('/admin/personals');
  await loaded;
  expect(refreshCount).toBe(1);
  expect(protectedRequests.sort((a, b) => a.path.localeCompare(b.path))).toEqual([
    { path: '/personals', authorization: `Bearer ${accessToken}` },
    { path: '/subscriptions', authorization: `Bearer ${accessToken}` },
  ]);
  expect(await page.evaluate(() => [localStorage.getItem('auth-token'), sessionStorage.getItem('auth-token')])).toEqual([null, null]);
});

test('mantém a sessão de produção ao recarregar com o cookie da origem do app', async ({ page, baseURL }) => {
  const appOrigin = 'https://www.mypersonal.app.br';
  const user = { id: 'student-1', type: 'STUDENT', name: 'Aluno de teste' };
  const cookie = '__Host-personal_refresh=test-refresh-token';
  const cors = {
    'Access-Control-Allow-Origin': appOrigin,
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  };
  let trainingRequests = 0;

  // Serve the local build at the production origin without sending requests there.
  await page.route(`${appOrigin}/**`, async (route) => {
    const url = new URL(route.request().url());
    const response = await route.fetch({ url: new URL(url.pathname + url.search, baseURL).href });
    return route.fulfill({ response });
  });
  await page.route('**/auth/recaptcha', (route) => route.fulfill({ json: { siteKey: 'test-key' }, headers: cors }));
  await page.route('https://www.google.com/recaptcha/api.js?*', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: 'window.grecaptcha = { ready: callback => callback(), execute: () => Promise.resolve("test-captcha") };',
    }),
  );
  await page.route(`${appOrigin}/api/session/auth/login`, (route) =>
    route.fulfill({
      json: { access_token: 'login-token', user },
      headers: { 'Set-Cookie': `${cookie}; Path=/; HttpOnly; Secure; SameSite=Lax` },
    }),
  );
  await page.route(`${appOrigin}/api/session/auth/refresh`, async (route) => {
    const headers = await route.request().allHeaders();
    if (!headers.cookie?.split('; ').includes(cookie)) return route.fulfill({ status: 401, json: {} });
    return route.fulfill({ json: { access_token: 'renewed-token', user } });
  });
  await page.route('**/training-progress', (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    trainingRequests++;
    const token = route.request().headers().authorization;
    if (token === 'Bearer login-token' || token === 'Bearer renewed-token') {
      return route.fulfill({ json: [], headers: cors });
    }
    return route.fulfill({ status: 401, json: {}, headers: cors });
  });
  await page.route('**/training-progress/current', (route) => route.fulfill({ json: null, headers: cors }));
  await page.route('**/training-progress/weekly-activity?*', (route) => route.fulfill({ json: { completed_at: [] }, headers: cors }));
  await page.route('**/students/me/*/access', (route) => route.fulfill({ json: {}, headers: cors }));
  await page.route(/\/auth\/(login|refresh)$/, (route) =>
    route.request().url().startsWith(`${appOrigin}/api/session/`) ? route.fallback() : route.abort(),
  );

  await page.goto(`${appOrigin}/login`);
  await page.getByLabel('E-mail').fill('aluno@example.com');
  await page.getByLabel('Senha', { exact: true }).fill('test-password');
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(`${appOrigin}/my-workouts`);
  expect(await page.context().cookies(appOrigin)).toEqual(expect.arrayContaining([
    expect.objectContaining({ name: '__Host-personal_refresh', httpOnly: true, secure: true, sameSite: 'Lax' }),
  ]));

  const renewed = page.waitForResponse(response =>
    response.url().endsWith('/training-progress') &&
    response.request().headers().authorization === 'Bearer renewed-token' &&
    response.ok(),
  );
  await page.reload();
  await renewed;
  await expect(page).toHaveURL(`${appOrigin}/my-workouts`);
  await expect(page.getByRole('heading', { name: 'Meus treinos' })).toBeVisible();

  const requestsWithSession = trainingRequests;
  await page.context().clearCookies();
  await page.reload();
  await expect(page).toHaveURL(`${appOrigin}/login?returnTo=%2Fmy-workouts`);
  await expect(page.getByRole('heading', { name: 'Entrar', exact: true })).toBeVisible();
  expect(trainingRequests).toBe(requestsWithSession);
  await page.unrouteAll({ behavior: 'wait' });
});
