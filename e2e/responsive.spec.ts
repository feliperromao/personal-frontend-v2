import { expect, test } from '@playwright/test';
import { mockSession } from './fixtures/session';

const viewports = [
  { width: 320, height: 720 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
];

test('shell do personal permanece responsivo nos breakpoints de aceitação', async ({ page }) => {
  await mockSession(page, { name: 'Marina Personal', email: 'marina@example.com', type: 'PERSONAL' });
  await page.route('**/students?*', (route) => route.fulfill({ json: { data: [], total_documents: 0 } }));

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Bom treino começa/ })).toBeVisible();
    const overflows = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflows, `${viewport.width}×${viewport.height} não deve ter overflow horizontal`).toBe(false);

    const menuButton = page.getByRole('button', { name: 'Abrir menu', exact: true });
    const desktopSidebar = page.getByRole('complementary', { name: 'Navegação principal' });
    if (viewport.width < 900) {
      await expect(desktopSidebar).toHaveCount(0);
      await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toHaveCount(0);
      await menuButton.click();
      const drawer = page.getByRole('dialog', { name: 'Menu de navegação' });
      await expect(drawer.getByRole('link', { name: 'Início', exact: true })).toHaveAttribute('aria-current', 'page');
      await expect(drawer.getByRole('link', { name: 'Perfil' })).toBeVisible();
      await expect(drawer.getByRole('button', { name: 'Sair' })).toBeVisible();
      if (viewport.width === 390) {
        await drawer.getByRole('link', { name: 'Alunos' }).click();
        await expect(page).toHaveURL('/students');
        await expect(page.getByRole('heading', { name: 'Alunos', exact: true, level: 1 })).toBeVisible();
        await expect(drawer).toBeHidden();
        await menuButton.click();
        await expect(drawer.getByRole('link', { name: 'Alunos' })).toHaveAttribute('aria-current', 'page');
      }
      await page.keyboard.press('Escape');
      await expect(drawer).toBeHidden();
      await expect(menuButton).toBeFocused();
    } else {
      await expect(desktopSidebar.getByRole('link', { name: 'Início', exact: true })).toHaveAttribute('aria-current', 'page');
      await expect(desktopSidebar.getByRole('button', { name: 'Conta' })).toBeVisible();
      await expect(menuButton).toHaveCount(0);
    }
  }
});

test('mantém as ações acessíveis no treino ativo e atualiza o progresso', async ({ page }, testInfo) => {
  const exercises = [
    { id: 'e1', name: 'Supino inclinado', type: 'CHEST', instructions: 'Controle a descida por 3 segundos', rest: 72, series: 4, video: 'https://youtu.be/hlV6f0kHmeo' },
    { id: 'e2', name: 'Crucifixo com halteres', type: 'CHEST', instructions: 'Mantenha os cotovelos estáveis', rest: 60, series: 3 },
  ];
  await mockSession(page, { name: 'Felipe Personal', email: 'felipe@example.com', type: 'PERSONAL' });
  await page.addInitScript(({ exercises }) => {
    sessionStorage.setItem('active-training-progress', JSON.stringify({ id: 'p1', training_id: 't1', exercises, last_loads: { e1: 24, e2: 12 } }));
  }, { exercises });
  await page.route('**/training-progress/current', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'p1', training_id: 't1', exercises, completed_series: [], last_loads: { e1: 24, e2: 12 } }) }));
  await page.route('**/training-progress/t1', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 't1', name: 'Treino A · Peito e tríceps', description: 'Foco em controle', show_to_student: true, student_id: 's1', exercises }) }));
  await page.route('**/training-progress/series', (route) => route.fulfill({ json: {
    id: 'p1', training_id: 't1', exercises,
    completed_series: [{ exercise_id: 'e1', series: 1, load: 24 }],
  } }));
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/trainings/t1/run/exercises/e1');
  await expect(page.getByRole('heading', { name: 'Supino inclinado' })).toBeVisible();
  await expect(page.getByRole('timer', { name: 'Descanso' })).toHaveText('01:12');
  await page.addStyleTag({ content: ':root { --app-safe-bottom: 34px !important; }' });
  const primaryAction = page.getByRole('button', { name: 'Concluir série' });
  const workoutProgress = page.getByRole('progressbar', { name: 'Progresso das séries do treino' });
  await expect(primaryAction).toBeVisible();
  await expect(workoutProgress).toHaveAttribute('aria-valuenow', '0');
  const actionBox = await primaryAction.boundingBox();
  expect(actionBox).not.toBeNull();
  const distanceFromBottom = 720 - (actionBox!.y + actionBox!.height);
  expect(distanceFromBottom).toBeGreaterThanOrEqual(34);
  expect(distanceFromBottom).toBeLessThan(64);
  await expect(page.getByRole('button', { name: 'Voltar' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Abrir menu', exact: true })).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.getByRole('button', { name: 'Pular por agora' })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await primaryAction.click();
  await expect(workoutProgress).toHaveAttribute('aria-valuenow', '14');
  await expect(page.getByText('Série 2 de 4')).toBeVisible();
  await expect(page.getByText('Em andamento')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  const videoToggle = page.getByRole('button', { name: /Demonstração em vídeo/ });
  await expect(videoToggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByTitle('Demonstração em vídeo: Supino inclinado')).toHaveCount(0);
  await videoToggle.click();
  await expect(page.getByTitle('Demonstração em vídeo: Supino inclinado')).toBeVisible();
  await page.getByRole('button', { name: /Exercícios ·/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Etapas do treino' });
  await expect(dialog).toBeVisible();
  const dialogOverflows = await dialog.evaluate((element) => element.scrollWidth > element.clientWidth);
  expect(dialogOverflows).toBe(false);
  await page.screenshot({ path: testInfo.outputPath('hero-repro.png'), fullPage: true });
});
