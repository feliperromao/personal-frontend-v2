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
const anamnesisAccessLabel = 'Liberar anamnese para o aluno';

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
  expect(request.postDataJSON()).toEqual({ ...profile, name: 'Ana Lima Costa', show_workout_timer: true, show_anamnesis: false });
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
  expect(request.postDataJSON()).toEqual({ ...profile, password, confirm_password: password, show_workout_timer: true, show_anamnesis: false });
  await expect(dialog).toBeHidden();
});

test('guarda a ficha no formulário e envia a anamnese ao cadastrar o aluno', async ({ page }) => {
  await page.route(studentsUrl, (route) => route.fulfill({ status: 201, json: { data: student } }));
  await page.goto('/students');
  await page.getByRole('button', { name: 'Adicionar' }).click();

  const dialog = page.getByRole('dialog', { name: 'Cadastrar aluno' });
  await expect(dialog.getByLabel(workoutTimerLabel)).not.toBeChecked();
  await expect(dialog.getByLabel(anamnesisAccessLabel)).not.toBeChecked();
  const password = 'senha-inicial-segura';
  await dialog.getByLabel('Nome').fill(profile.name);
  await dialog.getByLabel('E-mail').fill(profile.email);
  await dialog.getByLabel(/^Senha/).fill(password);
  await dialog.getByLabel('Repetir senha').fill(password);
  await dialog.getByLabel('Celular').fill(profile.phone);
  await dialog.getByLabel('Data de nascimento').fill(profile.birthdate);
  await dialog.getByLabel('Peso (kg)').fill(String(profile.weight));
  await dialog.getByLabel('Altura (cm)').fill(String(profile.height));
  await dialog.getByRole('button', { name: 'Preencher anamnese' }).click();
  const sheet = page.getByRole('dialog', { name: 'Anamnese', exact: true });
  await sheet.getByRole('button', { name: 'Guardar no cadastro' }).click();
  await expect(sheet.getByRole('alert')).toHaveText('Preencha pelo menos um campo da anamnese.');
  await sheet.getByLabel('Objetivos com o treino').fill('Melhorar o condicionamento');
  await sheet.getByRole('button', { name: 'Guardar no cadastro' }).click();
  await expect(sheet).toBeHidden();
  await expect(dialog.getByLabel('Nome')).toHaveValue(profile.name);
  await dialog.getByLabel(anamnesisAccessLabel).check();

  const [request] = await Promise.all([
    page.waitForRequest(studentsUrl),
    dialog.getByRole('button', { name: 'Salvar' }).click(),
  ]);
  expect(request.method()).toBe('POST');
  expect(request.postDataJSON()).toEqual({
    ...profile,
    password,
    confirm_password: password,
    show_workout_timer: false,
    show_anamnesis: true,
    anamnesis: { goals: 'Melhorar o condicionamento' },
  });
  await expect(dialog).toBeHidden();
});

test('edita a ficha separadamente e revoga o acesso pelo cadastro', async ({ page, isMobile }) => {
  const sheetUrl = `${studentUrl}/anamnesis`;
  await page.route(`${studentsUrl}?*`, (route) => route.fulfill({
    json: { data: [{ ...student, show_anamnesis: true }], total_documents: 1 },
  }));
  await page.route(sheetUrl, (route) => route.fulfill({
    json: { data: { goals: 'Objetivo anterior', updated_at: '2026-10-01T14:00:00Z' } },
  }));
  const dialog = await openEditDialog(page, isMobile);
  await expect(dialog.getByLabel(anamnesisAccessLabel)).toBeChecked();
  await dialog.getByRole('button', { name: 'Abrir anamnese' }).click();
  const sheet = page.getByRole('dialog', { name: 'Anamnese', exact: true });
  const goals = sheet.getByLabel('Objetivos com o treino');
  await expect(goals).toHaveValue('Objetivo anterior');
  await goals.fill('Novo objetivo');
  const [sheetRequest] = await Promise.all([
    page.waitForRequest((request) => request.url() === sheetUrl && request.method() === 'PUT'),
    sheet.getByRole('button', { name: 'Salvar ficha' }).click(),
  ]);
  expect(sheetRequest.postDataJSON()).toEqual({ goals: 'Novo objetivo' });
  await expect(sheet).toBeHidden();
  await dialog.getByLabel(anamnesisAccessLabel).uncheck();
  const [request] = await Promise.all([
    page.waitForRequest(studentUrl),
    dialog.getByRole('button', { name: 'Salvar' }).click(),
  ]);
  expect(request.postDataJSON()).toMatchObject({ show_anamnesis: false });
  expect(request.postDataJSON()).not.toHaveProperty('anamnesis');
});
