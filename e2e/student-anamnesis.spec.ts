import { expect, test } from '@playwright/test';
import { mockSession } from './fixtures/session';

test('exibe o menu com acesso e oculta a ficha ao revalidar a revogação', async ({ page, isMobile }) => {
  let allowed = true;
  await mockSession(page, { name: 'Ana Lima', type: 'STUDENT' });
  await page.route('**/students/me/anamnesis/access', (route) => route.fulfill({ json: { show_anamnesis: allowed } }));
  await page.route('**/students/me/anamnesis', (route) => {
    if (!allowed) return route.fulfill({ status: 403, json: { message: 'Forbidden' } });
    return route.fulfill({
      json: { data: { goals: 'Melhorar o condicionamento', updated_at: '2026-10-01T14:00:00Z' } },
    });
  });

  await page.goto('/profile');
  const openMenu = page.getByRole('button', { name: 'Abrir menu', exact: true });
  if (isMobile) await openMenu.click();
  const menu = page.getByRole('link', { name: 'Anamnese', exact: true });
  await expect(menu).toBeVisible();
  await menu.click();
  await expect(page.getByRole('heading', { name: 'Minha anamnese' })).toBeVisible();
  const answer = page.getByText('Melhorar o condicionamento');
  await expect(answer).toBeVisible();
  await expect(page.getByRole('textbox')).toHaveCount(0);

  allowed = false;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByText('Seu personal ainda não liberou o acesso à anamnese.')).toBeVisible();
  await expect(answer).toHaveCount(0);
  if (isMobile) await openMenu.click();
  await expect(menu).toHaveCount(0);
  const accessChecked = page.waitForResponse('**/students/me/anamnesis/access');
  await page.goto('/profile');
  await accessChecked;
  if (isMobile) await openMenu.click();
  await expect(menu).toHaveCount(0);
  await page.goto('/my-anamnesis');
  await expect(page.getByText('Seu personal ainda não liberou o acesso à anamnese.')).toBeVisible();
});
