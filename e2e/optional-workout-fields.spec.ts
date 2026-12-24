import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('auth-token', 'form-e2e-token');
    localStorage.setItem('user', JSON.stringify({ name: 'Marina Personal', email: 'marina@example.com', type: 'PERSONAL' }));
  });
  await page.route('http://localhost:3020/exercises**', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ data: [], total_documents: 0, per_page: 10 }),
  }));
  await page.route('http://localhost:3020/trainings**', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ data: [], total: 0 }),
  }));
  await page.route('**/training-progress/current', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: 'null',
  }));
  await page.route('**/students/list-all', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: '[]',
  }));
});

test('cadastros exibem os campos opcionais e não pedem carga planejada', async ({ page }) => {
  await page.goto('/exercises');
  await page.getByRole('button', { name: 'Adicionar' }).click();

  const exerciseDialog = page.getByRole('dialog', { name: 'Cadastrar exercício' });
  await expect(exerciseDialog).toBeVisible();
  await expect(exerciseDialog.getByLabel('Instruções (opcional)')).toBeVisible();
  await expect(exerciseDialog.getByText(/carga/i)).toHaveCount(0);
  await expect(exerciseDialog.getByRole('button', { name: 'Ver vídeo atual' })).toHaveCount(0);
  await exerciseDialog.locator('input[type=file]').setInputFiles({ name: 'novo.mp4', mimeType: 'video/mp4', buffer: Buffer.from('video') });
  await exerciseDialog.getByRole('button', { name: 'Ver vídeo selecionado' }).click();
  await expect(exerciseDialog.getByTitle('Vídeo selecionado')).toHaveAttribute('src', /^blob:/);
  await exerciseDialog.getByRole('button', { name: 'Limpar seleção' }).click();

  await exerciseDialog.getByRole('button', { name: 'Cancelar' }).click();
  await page.goto('/trainings');
  await page.getByRole('button', { name: 'Adicionar' }).click();

  const trainingDialog = page.getByRole('dialog', { name: 'Criar treino' });
  await expect(trainingDialog).toBeVisible();
  await expect(trainingDialog.getByLabel('Orientação geral (opcional)')).toBeVisible();
});

test('personal confere, valida, troca e remove o vídeo de um exercício próprio', async ({ page, isMobile }) => {
  const exercise = { id: 'ex-1', name: 'Agachamento', type: 'LEGS', rest: 30, series: 4, video: 'https://videos.example.com/original.mp4' };
  await page.route(exercise.video, (route) => route.fulfill({ status: 404 }));
  await page.route('http://localhost:3020/exercises**', (route) => route.fulfill({
    json: route.request().method() === 'GET' ? { data: [exercise], total_documents: 1 } : exercise,
  }));
  await page.goto('/exercises');
  const edit = async () => {
    if (isMobile) {
      await page.getByRole('button', { name: 'Editar Agachamento' }).click();
    } else {
      await page.getByRole('button', { name: 'more', exact: true }).click();
      await page.getByRole('menuitem', { name: 'Editar' }).click();
    }
  };

  await edit();
  const dialog = page.getByRole('dialog', { name: 'Editar exercício' });
  const fileInput = dialog.locator('input[type=file]');
  await dialog.getByRole('button', { name: 'Ver vídeo atual' }).click();
  await expect(dialog.getByTitle('Vídeo atual')).toHaveAttribute('src', exercise.video);
  await expect(dialog.getByTitle('Vídeo atual')).toBeInViewport({ ratio: 0.95 });
  await expect(dialog.getByText('Não foi possível reproduzir o vídeo.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Ocultar vídeo atual' }).click();
  await fileInput.setInputFiles({ name: 'grande.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(20 * 1024 * 1024 + 1) });
  await expect(dialog.getByRole('alert')).toHaveText('O vídeo deve ter até 20 MB.');
  await expect(dialog.getByRole('button', { name: 'Salvar' })).toBeDisabled();
  await fileInput.setInputFiles({ name: 'novo.mp4', mimeType: 'video/mp4', buffer: Buffer.from('video') });
  await expect(dialog.getByText('Arquivo selecionado: novo.mp4')).toBeVisible();
  await dialog.getByRole('button', { name: 'Ver vídeo selecionado' }).click();
  await expect(dialog.getByTitle('Vídeo selecionado')).toHaveAttribute('src', /^blob:/);
  const waitForUpdate = () => page.waitForRequest((request) => request.url().endsWith('/exercises/ex-1') && request.method() === 'PUT');
  const replacement = waitForUpdate();
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  const request = await replacement;
  expect(request.headers()['content-type']).toContain('multipart/form-data');
  expect(request.postData()).toContain('name="video"; filename="novo.mp4"');
  await expect(dialog).toBeHidden();

  await edit();
  await dialog.getByRole('button', { name: 'Remover vídeo' }).click();
  await expect(dialog.getByText('O vídeo será removido ao salvar.')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Ver vídeo atual' })).toHaveCount(0);
  const removal = waitForUpdate();
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  expect((await removal).postDataJSON()).toMatchObject({ remove_video: true, rest: 30, series: 4 });
});

test('personal configura instruções e progressão de um exercício padrão na ficha', async ({ page }) => {
  const standard = { id: 'catalog-1', name: 'Agachamento', type: 'LEGS', instructions: 'Texto antigo do catálogo' };
  await page.route('**/exercises/defaults', (route) => route.fulfill({ json: [standard] }));

  await page.goto('/trainings');
  await page.getByRole('button', { name: 'Adicionar' }).click();
  const training = page.getByRole('dialog', { name: 'Criar treino' });
  await training.getByLabel('Nome do treino').fill('Treino de pernas');
  await training.getByRole('button', { name: 'Adicionar' }).click();
  const tabs = page.getByRole('tablist', { name: 'Origem dos exercícios' }).getByRole('tab');
  await expect(tabs.first()).toHaveText('Exercícios padrão');
  await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Adicionar Agachamento' }).click();

  const prescription = page.getByRole('dialog', { name: 'Configurar exercício' });
  await prescription.getByRole('spinbutton', { name: 'Séries' }).fill('3');
  await prescription.getByRole('spinbutton', { name: 'Descanso (segundos)' }).fill('60');
  await expect(prescription.getByLabel('Instruções (opcional)')).toHaveValue('');
  await expect(prescription.getByRole('switch', { name: 'Progressão de carga' })).not.toBeChecked();
  await prescription.getByLabel('Instruções (opcional)').fill('Controle a descida.');
  await prescription.getByRole('switch', { name: 'Progressão de carga' }).check();
  await prescription.getByRole('button', { name: 'Adicionar à ficha' }).click();
  await page.getByRole('button', { name: 'Fechar seletor de exercícios' }).click();

  await training.getByRole('button', { name: 'Editar Agachamento na ficha' }).click();
  const editor = page.getByRole('dialog', { name: 'Editar exercício da ficha' });
  await expect(editor.getByLabel('Instruções (opcional)')).toHaveValue('Controle a descida.');
  await expect(editor.getByRole('switch', { name: 'Progressão de carga' })).toBeChecked();
  await editor.getByRole('button', { name: 'Salvar alterações' }).click();
  const request = page.waitForRequest((request) => request.url().endsWith('/trainings') && request.method() === 'POST');
  await training.getByRole('button', { name: 'Salvar treino' }).click();
  expect((await request).postDataJSON().exercises).toEqual([
    expect.objectContaining({ id: standard.id, instructions: 'Controle a descida.', load_progression: true, rest: 60, series: 3 }),
  ]);
});
