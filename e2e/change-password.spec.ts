import { expect, test } from '@playwright/test';
import { mockSession } from './fixtures/session';

test('aluno com senha inicial é redirecionado e precisa entrar novamente após a troca', async ({ page }, testInfo) => {
  await mockSession(page, {
    name: 'Lucas Aluno',
    email: 'lucas@example.com',
    type: 'STUDENT',
    password_change_pending: true,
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
  await expect(page).toHaveURL(/\/trocar-senha$/);
  await expect(page.getByRole('heading', { name: 'Troque sua senha inicial' })).toBeVisible();
  await expect(page.getByLabel('Senha atual')).toBeVisible();
  await expect(page.getByLabel('Nova senha', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Confirmar nova senha')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
  await page.screenshot({ path: testInfo.outputPath('change-password.png'), fullPage: true });

  const currentPassword = page.getByLabel('Senha atual');
  const newPassword = page.getByLabel('Nova senha', { exact: true });
  await currentPassword.fill('senha-atual');
  await currentPassword.press('Tab');
  const showPassword = page.getByRole('button', { name: 'Exibir senha' }).first();
  await expect(showPassword).toBeFocused();
  await showPassword.press('Space');
  await expect(currentPassword).toHaveAttribute('type', 'text');
  await expect(newPassword).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Ocultar senha' }).click();
  await expect(currentPassword).toHaveAttribute('type', 'password');
  await expect(currentPassword).toHaveValue('senha-atual');
  await newPassword.fill('nova-senha-segura');
  await page.getByLabel('Confirmar nova senha').fill('nova-senha-segura');
  await page.getByRole('button', { name: 'Salvar nova senha' }).click();
  await expect(page.getByText('Senha redefinida. Entre novamente para continuar.')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('user'))).toBeNull();
  await page.getByRole('link', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test('personal com senha inicial troca a senha antes de acessar a assinatura', async ({ page }) => {
  await mockSession(page, {
    name: 'Marina Personal',
    email: 'marina@example.com',
    type: 'PERSONAL',
    pending_subscription_id: 'paid-plan',
    password_change_pending: true,
  });
  await page.route('**/billing/me', (route) => route.fulfill({ json: {
    subscription_id: null,
    pending_plan_id: 'paid-plan',
    checkout_state: 'idle',
  } }));
  await page.route('**/billing/plans', (route) => route.fulfill({ json: [] }));

  await page.goto('/assinatura');
  await expect(page).toHaveURL(/\/trocar-senha$/);
  await expect(page.getByRole('heading', { name: 'Senha de acesso' })).toBeVisible();
});
