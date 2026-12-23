import { expect, test } from '@playwright/test';

const viewports = [
  { width: 320, height: 720 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
];

test('shell do personal permanece responsivo nos breakpoints de aceitação', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('auth-token', 'e2e-token');
    localStorage.setItem('user', JSON.stringify({ name: 'Marina Personal', email: 'marina@example.com', type: 'PERSONAL' }));
  });

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Bom treino começa/ })).toBeVisible();
    const overflows = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflows, `${viewport.width}×${viewport.height} não deve ter overflow horizontal`).toBe(false);
  }
});

test('mantém as ações acessíveis no treino ativo e atualiza o progresso', async ({ page }, testInfo) => {
  const exercises = [
    { id: 'e1', name: 'Supino inclinado', type: 'CHEST', instructions: 'Controle a descida por 3 segundos', rest: 72, series: 4, video: 'https://youtu.be/hlV6f0kHmeo' },
    { id: 'e2', name: 'Crucifixo com halteres', type: 'CHEST', instructions: 'Mantenha os cotovelos estáveis', rest: 60, series: 3 },
  ];
  await page.addInitScript(({ exercises }) => {
    localStorage.setItem('auth-token', 'e2e-token');
    localStorage.setItem('user', JSON.stringify({ name: 'Felipe Personal', email: 'felipe@example.com', type: 'PERSONAL' }));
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
  const navigationBox = await page.getByRole('navigation', { name: 'Navegação principal' }).boundingBox();
  expect(actionBox).not.toBeNull();
  expect(navigationBox).not.toBeNull();
  expect(actionBox!.y + actionBox!.height).toBeLessThanOrEqual(navigationBox!.y);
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
