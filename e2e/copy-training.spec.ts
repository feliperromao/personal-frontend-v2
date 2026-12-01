import { expect, test, type Page } from '@playwright/test';

const original = {
  id: '507f1f77bcf86cd799439011',
  name: 'Treino de pernas',
  description: 'Foco em técnica e controle.',
  student_id: '507f1f77bcf86cd799439012',
  show_to_student: true,
  exercises: [],
};
const otherStudent = { id: '507f1f77bcf86cd799439013', name: 'Bruno Costa' };
const copyUrl = `http://localhost:3020/trainings/${original.id}/copy`;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('auth-token', 'copy-e2e-token');
    localStorage.setItem('user', JSON.stringify({ name: 'Marina Personal', email: 'marina@example.com', type: 'PERSONAL' }));
  });
  await page.route('**/training-progress/current', (route) => route.fulfill({ json: null }));
  await page.route('**/students/list-all', (route) => route.fulfill({
    json: [{ id: original.student_id, name: 'Ana Lima' }, otherStudent],
  }));
  const trainings: object[] = [original];
  await page.route('http://localhost:3020/trainings?*', (route) => route.fulfill({
    json: { data: trainings, total: trainings.length },
  }));
  await page.route(copyUrl, (route) => {
    const copy = {
      ...original,
      id: '507f1f77bcf86cd799439014',
      name: `${original.name} (cópia)`,
      student_id: undefined,
      ...route.request().postDataJSON(),
    };
    trainings.push(copy);
    return route.fulfill({ status: 201, json: { data: copy } });
  });
});

async function openCopyDialog(page: Page, isMobile: boolean) {
  await page.goto('/trainings');
  if (isMobile) {
    await page.getByRole('button', { name: `Copiar ${original.name}` }).click();
  } else {
    await page.getByRole('button', { name: `Ações de ${original.name}` }).click();
    await page.getByRole('menuitem', { name: 'Copiar treino' }).click();
  }
  return page.getByRole('dialog', { name: 'Copiar treino' });
}

test('copia um treino sem aluno e permite editar a cópia', async ({ page, isMobile }) => {
  const dialog = await openCopyDialog(page, isMobile);
  await expect(dialog.getByRole('combobox', { name: 'Aluno de destino' })).toHaveValue('Sem aluno');
  const [request] = await Promise.all([
    page.waitForRequest(copyUrl),
    dialog.getByRole('button', { name: 'Criar cópia' }).click(),
  ]);

  expect(request.postDataJSON()).toEqual({ show_to_student: false });
  await expect(dialog).toBeHidden();
  await expect(page.getByText(`${original.name} (cópia)`, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Editar cópia' }).click();
  await expect(page.getByRole('dialog', { name: 'Editar treino' }).getByLabel('Nome do treino'))
    .toHaveValue(`${original.name} (cópia)`);
});

test('copia e publica o treino para outro aluno', async ({ page, isMobile }) => {
  const dialog = await openCopyDialog(page, isMobile);
  await dialog.getByRole('combobox', { name: 'Aluno de destino' }).click();
  await expect(page.getByRole('option', { name: 'Ana Lima' })).toHaveCount(0);
  await page.getByRole('option', { name: otherStudent.name }).click();
  const publish = dialog.getByRole('checkbox', { name: 'Publicar para o aluno' });
  await expect(publish).not.toBeChecked();
  await publish.check();

  const [request] = await Promise.all([
    page.waitForRequest(copyUrl),
    dialog.getByRole('button', { name: 'Criar cópia' }).click(),
  ]);

  expect(request.postDataJSON()).toEqual({ student_id: otherStudent.id, show_to_student: true });
  await expect(page.getByText('Cópia criada com sucesso.')).toBeVisible();
  await expect(page.getByText(isMobile ? 'Bruno Costa · 0 exercícios' : 'Bruno Costa', { exact: true })).toBeVisible();
});
