import { expect, test, type Page } from '@playwright/test';

const studentsUrl = 'http://localhost:3020/students';
const profile = {
  name: 'Ana Lima',
  email: 'ana@example.com',
  phone: '85999999999',
  birthdate: '2000-01-15',
  weight: 62,
  height: 165,
  monthly_value_brl: 0,
  blocked: false,
};
const student = {
  ...profile,
  id: 'student-1',
  type: 'STUDENT',
  personal_id: 'personal-1',
  subscription_id: null,
};
const studentUrl = `${studentsUrl}/${student.id}`;
const workoutTimerLabel = 'Exibir tempo de treino';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('auth-token', 'students-e2e-token');
    localStorage.setItem('user', JSON.stringify({ name: 'Marina Personal', email: 'marina@example.com', type: 'PERSONAL' }));
  });
  await page.route('**/training-progress/current', (route) => route.fulfill({ json: null }));
  await page.route(`${studentsUrl}?*`, (route) => route.fulfill({
    json: { data: [student], total_documents: 1 },
  }));
  await page.route(studentUrl, (route) => route.fulfill({ json: student }));
});

async function openEditDialog(page: Page, isMobile: boolean) {
  await page.goto('/students');
  if (isMobile) {
    await page.getByRole('button', { name: `Editar ${student.name}` }).click();
  } else {
    await page.getByRole('row', { name: new RegExp(student.name) }).getByRole('button', { name: 'more' }).click();
    await page.getByRole('menuitem', { name: 'Editar' }).click();
  }
  return page.getByRole('dialog', { name: 'Editar aluno' });
}

test('salva os dados do aluno sem enviar metadados nem senhas vazias', async ({ page, isMobile }) => {
  const dialog = await openEditDialog(page, isMobile);
  const workoutTimer = dialog.getByLabel(workoutTimerLabel);
  await expect(workoutTimer).not.toBeChecked();
  await workoutTimer.check();
  await dialog.getByLabel('Nome').fill('Ana Lima Costa');
  const [request] = await Promise.all([
    page.waitForRequest(studentUrl),
    dialog.getByRole('button', { name: 'Salvar' }).click(),
  ]);

  expect(request.method()).toBe('PUT');
  expect(request.postDataJSON()).toEqual({ ...profile, name: 'Ana Lima Costa', show_workout_timer: true });
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Aluno atualizado com sucesso.')).toBeVisible();
});

test('pede confirmação e envia a nova senha quando os campos coincidem', async ({ page, isMobile }) => {
  await page.route(`${studentsUrl}?*`, (route) => route.fulfill({
    json: { data: [{ ...student, show_workout_timer: true }], total_documents: 1 },
  }));
  const dialog = await openEditDialog(page, isMobile);
  await expect(dialog.getByLabel(workoutTimerLabel)).toBeChecked();
  const save = dialog.getByRole('button', { name: 'Salvar' });
  const password = 'nova-senha-segura';
  await dialog.getByLabel(/^Senha/).fill(password);
  await save.click();
  await expect(dialog.getByText('Repita a senha.')).toBeVisible();

  const confirmation = dialog.getByLabel('Repetir senha');
  await confirmation.fill('senha-diferente');
  await save.click();
  await expect(dialog.getByText('As senhas não coincidem.')).toBeVisible();

  await confirmation.fill(password);
  const [request] = await Promise.all([page.waitForRequest(studentUrl), save.click()]);
  expect(request.postDataJSON()).toEqual({ ...profile, password, confirm_password: password, show_workout_timer: true });
  await expect(dialog).toBeHidden();
});

test('envia senha e confirmação ao cadastrar um aluno', async ({ page }) => {
  await page.route(studentsUrl, (route) => route.fulfill({ status: 201, json: { data: student } }));
  await page.goto('/students');
  await page.getByRole('button', { name: 'Adicionar' }).click();

  const dialog = page.getByRole('dialog', { name: 'Cadastrar aluno' });
  await expect(dialog.getByLabel(workoutTimerLabel)).not.toBeChecked();
  const password = 'senha-inicial-segura';
  await dialog.getByLabel('Nome').fill(profile.name);
  await dialog.getByLabel('E-mail').fill(profile.email);
  await dialog.getByLabel(/^Senha/).fill(password);
  await dialog.getByLabel('Repetir senha').fill(password);
  await dialog.getByLabel('Celular').fill(profile.phone);
  await dialog.getByLabel('Data de nascimento').fill(profile.birthdate);
  await dialog.getByLabel('Peso (kg)').fill(String(profile.weight));
  await dialog.getByLabel('Altura (cm)').fill(String(profile.height));

  const [request] = await Promise.all([
    page.waitForRequest(studentsUrl),
    dialog.getByRole('button', { name: 'Salvar' }).click(),
  ]);
  expect(request.method()).toBe('POST');
  expect(request.postDataJSON()).toEqual({ ...profile, password, confirm_password: password, show_workout_timer: false });
  await expect(dialog).toBeHidden();
});
