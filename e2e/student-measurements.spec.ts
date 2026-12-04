import { expect, test } from '@playwright/test';

test('exibe as medidas liberadas para leitura e oculta o histórico após revogação', async ({ page }) => {
  let allowed = true;
  await page.addInitScript(() => {
    localStorage.setItem('auth-token', 'student-measurements-token');
    localStorage.setItem('user', JSON.stringify({ name: 'Ana Lima', type: 'STUDENT' }));
  });
  await page.route('**/students/me/anamnesis/access', (route) => route.fulfill({ json: { show_anamnesis: true } }));
  await page.route('**/students/me/measurements/access', (route) => route.fulfill({ json: { show_measurements: allowed } }));
  await page.route('**/students/me/measurements', (route) => {
    if (!allowed) return route.fulfill({ status: 403, json: { message: 'Forbidden' } });
    return route.fulfill({ json: { data: [
      { id: 'recent', measured_on: '2026-11-19', weight_kg: 62.25, waist_cm: 78 },
      { id: 'prior', measured_on: '2026-10-18', weight_kg: 63.5 },
    ] } });
  });

  await page.goto('/profile');
  const menu = page.getByRole('link', { name: 'Medidas', exact: true });
  await expect(menu).toBeVisible();
  await menu.click();
  await expect(page.getByRole('heading', { name: 'Minhas medidas' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '19 de novembro de 2026' })).toBeVisible();
  await expect(page.getByText('62,25 kg', { exact: true })).toBeVisible();
  await expect(page.getByText('63,5 kg', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /editar/i })).toHaveCount(0);
  const chart = page.getByRole('region', { name: 'Evolução das medidas' });
  await expect(chart).toBeVisible();
  const waistPoints = chart.getByTestId('measurement-series-waist_cm').locator('circle');
  await expect(waistPoints).toHaveCount(1);
  await expect(waistPoints.first().locator('title')).toContainText('19 de novembro de 2026');
  const weightButton = page.getByRole('button', { name: 'Evolução do peso', exact: true });
  await weightButton.click();
  const weightPlot = page.getByRole('img', { name: /Evolução do peso/ });
  await expect(weightPlot).toBeVisible();

  allowed = false;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByText('Seu personal ainda não liberou o acesso às medidas.')).toBeVisible();
  await expect(page.getByText('62,25 kg')).toHaveCount(0);
  await expect(chart).toHaveCount(0);
  await expect(weightPlot).toHaveCount(0);
  await expect(menu).toHaveCount(0);
  await page.goto('/my-measurements');
  await expect(page.getByText('Seu personal ainda não liberou o acesso às medidas.')).toBeVisible();
});

test('separa o gráfico de peso e mantém os controles e registros das medidas corporais', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('auth-token', 'student-measurements-token');
    localStorage.setItem('user', JSON.stringify({ name: 'Ana Lima', type: 'STUDENT' }));
  });
  await page.route('**/students/me/anamnesis/access', (route) => route.fulfill({ json: { show_anamnesis: false } }));
  const previous = {
    id: 'old', measured_on: '2026-06-16', weight_kg: 60, height_cm: 165, chest_cm: 90,
    waist_cm: 80, abdomen_cm: 84, hips_cm: 95, right_arm_cm: 30, left_arm_cm: 29,
    right_thigh_cm: 52, left_thigh_cm: 51,
  };
  await page.route('**/students/me/measurements', (route) => route.fulfill({ json: { data: [
    { ...previous, id: 'new', measured_on: '2026-11-19', weight_kg: 63, waist_cm: 76 },
    { id: 'partial', measured_on: '2026-09-03', weight_kg: 62 },
    previous,
  ] } }));

  await page.goto('/my-measurements');
  const chart = page.getByRole('region', { name: 'Evolução das medidas' });
  const series = chart.getByTestId(/^measurement-series-/);
  const waistButton = chart.getByRole('button', { name: 'Cintura (cm)', exact: true });
  const waist = chart.getByTestId('measurement-series-waist_cm');
  await expect(series).toHaveCount(8);
  await expect(chart.getByRole('button', { name: 'Peso (kg)', exact: true })).toHaveCount(0);
  await expect(chart.getByRole('button', { name: 'Altura (cm)', exact: true })).toHaveCount(0);
  await expect(waist.locator('circle')).toHaveCount(2);
  await expect(chart.getByTestId('measurement-axis-kg')).toHaveCount(0);
  await expect(chart.getByTestId('measurement-axis-cm')).toContainText('cm');
  const firstChest = await chart.getByTestId('measurement-series-chest_cm').locator('circle').first().getAttribute('cy');
  const firstWaist = await waist.locator('circle').first().getAttribute('cy');
  expect(Number(firstChest)).toBeLessThan(Number(firstWaist));
  await expect(chart.getByRole('button', { pressed: true })).toHaveCount(8);
  const lines = series.locator('polyline');
  for (const attribute of ['stroke', 'stroke-dasharray']) {
    expect(new Set(await lines.evaluateAll((elements, key) => elements.map((line) => line.getAttribute(key)), attribute)).size).toBe(8);
  }

  const weightButton = page.getByRole('button', { name: 'Evolução do peso', exact: true });
  const weightSeries = page.getByTestId('measurement-series-weight_kg');
  await expect(weightButton).toHaveAttribute('aria-expanded', 'false');
  await expect(weightSeries).toHaveCount(0);
  await weightButton.press('Enter');
  await expect(weightButton).toHaveAttribute('aria-expanded', 'true');
  const weightRegion = page.getByRole('region', { name: 'Evolução do peso' });
  await expect(weightRegion.getByTestId('measurement-axis-kg')).toContainText('kg');
  await expect(weightRegion.getByTestId('measurement-axis-cm')).toHaveCount(0);
  await expect(weightRegion.getByTestId(/^measurement-series-/)).toHaveCount(1);
  await expect(weightSeries.locator('circle')).toHaveCount(3);
  await expect(weightSeries.locator('title').last()).toContainText('63 kg');
  await weightButton.click();
  await expect(weightButton).toHaveAttribute('aria-expanded', 'false');
  await expect(weightSeries).toHaveCount(0);
  await expect(page.getByTestId('measurement-series-height_cm')).toHaveCount(0);
  await expect(page.getByText('165 cm', { exact: true })).toHaveCount(2);
  await expect(page.getByText('63 kg', { exact: true })).toBeVisible();

  await waistButton.click();
  await expect(waistButton).toHaveAttribute('aria-pressed', 'false');
  await expect(waist).toHaveCount(0);
  await expect(page.getByText('76 cm', { exact: true })).toBeVisible();
  const refresh = page.waitForResponse('**/students/me/measurements');
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await refresh;
  await expect(waistButton).toHaveAttribute('aria-pressed', 'false');

  while (await chart.getByRole('button', { pressed: true }).count()) {
    await chart.getByRole('button', { pressed: true }).first().click();
  }
  await expect(chart.getByText(/Todas as medidas estão ocultas/)).toBeVisible();
  await expect(series).toHaveCount(0);
  await waistButton.focus();
  await waistButton.press('Space');
  await expect(waistButton).toHaveAttribute('aria-pressed', 'true');
  await expect(series).toHaveCount(1);
  await expect(chart.getByTestId('measurement-axis-cm')).toHaveCount(1);
});
