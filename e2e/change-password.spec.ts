import { expect, test } from '@playwright/test';

test('aluno pode abrir o formulário pelo aviso e dispensá-lo ao alterar a senha', async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('user')) return;
    localStorage.setItem('auth-token', 'e2e-token');
    localStorage.setItem('user', JSON.stringify({
      name: 'Lucas Aluno',
      email: 'lucas@example.com',
      type: 'STUDENT',
      password_change_pending: true,
    }));
  });
  await page.route('**/training-progress', (route) => route.fulfill({ json: [] }));
  await page.route('**/training-progress/current', (route) => route.fulfill({ json: null }));
  await page.route('**/training-progress/weekly-activity?*', (route) => route.fulfill({ json: { completed_at: [] } }));
  await page.route('**/students/me/*/access', (route) => route.fulfill({ json: {} }));
  await page.route('**/auth/recaptcha', (route) => route.fulfill({ json: { siteKey: 'recaptcha-e2e-key' } }));
  await page.route('https://www.google.com/recaptcha/api.js?render=recaptcha-e2e-key', (route) => route.fulfill({
    contentType: 'application/javascript',
    // Google's execute returns a promise-like object without finally.
    body: `
      const withoutFinally = (promise) => ({
        then: (resolve, reject) => withoutFinally(promise.then(resolve, reject)),
      });
      window.grecaptcha = {
        ready: (callback) => callback(),
        execute: (_key, { action }) => withoutFinally(Promise.resolve('token-' + action)),
      };
    `,
  }));
  await page.route('**/auth/change-password', (route) => {
    expect(route.request().postDataJSON().recaptcha_token).toBe('token-change_password');
    return route.fulfill({ json: { message: 'Senha redefinida com sucesso.' } });
  });

  await page.goto('/my-workouts');
  await expect(page.getByText('É necessário alterar a senha', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  await page.screenshot({ path: testInfo.outputPath('password-change-notice.png') });
  await page.getByRole('link', { name: 'Alterar senha' }).click();
  await expect(page).toHaveURL(/\/profile#alterar-senha$/);
  await expect(page.getByRole('heading', { name: 'Senha de acesso' })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Sua conta' })).toBeVisible();
  await expect(page.getByLabel('Senha atual')).toBeVisible();
  await expect(page.getByLabel('Nova senha', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Confirmar nova senha')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  await page.screenshot({ path: testInfo.outputPath('change-password.png'), fullPage: true });

  await page.getByLabel('Senha atual').fill('senha-atual');
  await page.getByLabel('Nova senha', { exact: true }).fill('nova-senha-segura');
  await page.getByLabel('Confirmar nova senha').fill('nova-senha-segura');
  await page.getByRole('button', { name: 'Salvar nova senha' }).click();
  await expect(page.getByText('Senha redefinida com sucesso.')).toBeVisible();

  await page.goto('/my-workouts');
  await expect(page.getByRole('heading', { name: 'Meus treinos' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Alterar senha' })).toHaveCount(0);
});

test('personal com pagamento pendente pode abrir o formulário pela assinatura', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('auth-token', 'e2e-token');
    localStorage.setItem('user', JSON.stringify({
      name: 'Marina Personal',
      email: 'marina@example.com',
      type: 'PERSONAL',
      pending_subscription_id: 'paid-plan',
      password_change_pending: true,
    }));
  });
  await page.route('**/billing/me', (route) => route.fulfill({ json: {
    subscription_id: null,
    pending_plan_id: 'paid-plan',
    checkout_state: 'idle',
  } }));
  await page.route('**/billing/plans', (route) => route.fulfill({ json: [] }));

  await page.goto('/assinatura');
  await expect(page.getByRole('heading', { name: 'Ative seu plano' })).toBeVisible();
  await page.getByRole('link', { name: 'Alterar senha' }).click();
  await expect(page.getByRole('heading', { name: 'Senha de acesso' })).toBeFocused();
});
