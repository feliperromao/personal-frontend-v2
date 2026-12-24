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
  await page.context().route('https://wa.me/**', (route) => route.fulfill({ body: 'WhatsApp' }));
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
  await expect(page.getByRole('alertdialog', { name: 'Aluno cadastrado' })).toBeHidden();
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

test('salva a anamnese e abre o WhatsApp em outra aba após a confirmação', async ({ page }) => {
  let createStatus = 400;
  await page.route(studentsUrl, (route) => route.fulfill({
    status: createStatus,
    json: createStatus === 201 ? { data: student } : { message: 'Este e-mail já está em uso.' },
  }));
  await page.goto('/students');
  await page.getByRole('button', { name: 'Adicionar' }).click();

  const dialog = page.getByRole('dialog', { name: 'Cadastrar aluno' });
  await expect(dialog.getByLabel(workoutTimerLabel)).not.toBeChecked();
  await expect(dialog.getByLabel(anamnesisAccessLabel)).not.toBeChecked();
  const password = 'Senha & 100% + ação?';
  const email = 'ana+aluna@example.com';
  const phone = '(85) 99999-9999';
  await dialog.getByLabel('Nome').fill(profile.name);
  await dialog.getByLabel('E-mail').fill(email);
  await dialog.getByLabel(/^Senha/).fill(password);
  await dialog.getByLabel('Repetir senha').fill(password);
  await dialog.getByLabel('Celular').fill('99999-9999');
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

  const save = dialog.getByRole('button', { name: 'Salvar', exact: true });
  const whatsappConfirmation = page.getByRole('alertdialog', { name: 'Aluno cadastrado' });
  await save.click();
  await expect(dialog.getByText('Informe um celular com DDD ou use + seguido do código do país.')).toBeVisible();
  await dialog.getByLabel('Celular').fill(phone);
  await save.click();
  const error = dialog.getByRole('alert');
  await expect(error).toHaveText('Não foi possível salvar o aluno. Este e-mail já está em uso.');
  await expect(error).toBeFocused();
  await expect(page).toHaveURL(/\/students$/);
  await expect(whatsappConfirmation).toBeHidden();

  createStatus = 201;
  const [request] = await Promise.all([
    page.waitForRequest(studentsUrl),
    save.click(),
  ]);
  expect(request.method()).toBe('POST');
  expect(request.postDataJSON()).toEqual({
    ...profile,
    email,
    phone,
    password,
    confirm_password: password,
    show_workout_timer: false,
    show_anamnesis: true,
    anamnesis: { goals: 'Melhorar o condicionamento' },
  });
  await expect(dialog).toBeHidden();
  await expect(whatsappConfirmation).toBeVisible();
  await expect(whatsappConfirmation.getByRole('button', { name: 'Agora não' })).toBeFocused();
  await expect(page).toHaveURL(/\/students$/);
  const [whatsappTab] = await Promise.all([
    page.context().waitForEvent('page'),
    whatsappConfirmation.getByRole('button', { name: 'Abrir WhatsApp' }).click(),
  ]);
  await expect(whatsappConfirmation).toBeHidden();
  await expect(page).toHaveURL(/\/students$/);
  await expect(whatsappTab).toHaveURL(/^https:\/\/wa\.me\/5585999999999\?/);
  expect(new URL(whatsappTab.url()).searchParams.get('text')).toBe([
    'Seu acesso ao MyPersonal foi criado',
    'acesse: https://www.mypersonal.app.br/login',
    `email: ${email}`,
    `senha: ${password}`,
  ].join('\n'));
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

test('salva a primeira medida mesmo quando o personal dispensa o envio pelo WhatsApp', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-11-19T12:00:00-03:00'));
  await page.route(studentsUrl, (route) => route.fulfill({ status: 201, json: { data: student } }));
  await page.goto('/students');
  await page.getByRole('button', { name: 'Adicionar' }).click();
  const dialog = page.getByRole('dialog', { name: 'Cadastrar aluno' });
  const access = dialog.getByLabel('Liberar medidas para o aluno');
  await expect(access).not.toBeChecked();
  await dialog.getByRole('button', { name: 'Medidas corporais' }).click();
  const measurements = page.getByRole('dialog', { name: 'Medidas corporais' });
  const saveDraft = measurements.getByRole('button', { name: 'Guardar no cadastro' });
  await expect(measurements.getByPlaceholder('DD/MM/AAAA')).toHaveValue('19/11/2026');
  await saveDraft.click();
  await expect(measurements.getByRole('alert')).toHaveText('Preencha pelo menos uma medida.');
  await measurements.getByLabel('Cintura (cm)', { exact: true }).fill('78,25');
  await saveDraft.click();
  await expect(dialog.getByText('O registro será salvo com o cadastro.')).toBeVisible();

  await dialog.getByLabel('Nome').fill(profile.name);
  await dialog.getByLabel('E-mail').fill(profile.email);
  await dialog.getByLabel(/^Senha/).fill('senha-inicial-segura');
  await dialog.getByLabel('Repetir senha').fill('senha-inicial-segura');
  await dialog.getByLabel('Celular').fill('+55 (85) 99999-9999');
  await dialog.getByLabel('Data de nascimento').fill(profile.birthdate);
  await dialog.getByLabel('Peso (kg)').fill(String(profile.weight));
  await dialog.getByLabel('Altura (cm)').fill(String(profile.height));
  await access.check();
  const [request] = await Promise.all([
    page.waitForRequest(studentsUrl),
    dialog.getByRole('button', { name: 'Salvar', exact: true }).click(),
  ]);
  expect(request.postDataJSON()).toMatchObject({
    show_measurements: true,
    initial_measurement: { measured_on: '2026-11-19', waist_cm: 78.25 },
  });
  const whatsappConfirmation = page.getByRole('alertdialog', { name: 'Aluno cadastrado' });
  await whatsappConfirmation.getByRole('button', { name: 'Agora não' }).click();
  await expect(whatsappConfirmation).toBeHidden();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/students$/);
  expect(page.context().pages()).toEqual([page]);
});

test('adiciona e corrige um registro sem sobrescrever a medição anterior', async ({ page, isMobile }) => {
  await page.clock.setFixedTime(new Date('2026-11-19T12:00:00-03:00'));
  const historyUrl = `${studentUrl}/measurements`;
  await page.route(historyUrl, (route) => route.fulfill({
    json: { data: [{ id: 'prior', measured_on: '2026-10-18', weight_kg: 63.5 }] },
  }));
  await page.route(`${historyUrl}/*`, (route) => route.fulfill({
    json: { data: { id: new URL(route.request().url()).pathname.split('/').pop(), ...route.request().postDataJSON() } },
  }));
  const dialog = await openEditDialog(page, isMobile);
  await dialog.getByRole('button', { name: 'Medidas corporais' }).click();
  const measurements = page.getByRole('dialog', { name: 'Medidas corporais' });
  await expect(measurements.getByText('63,5 kg', { exact: true })).toBeVisible();
  await measurements.getByRole('button', { name: 'Novo registro' }).click();
  const dateField = measurements.getByPlaceholder('DD/MM/AAAA');
  await expect(dateField).toHaveValue('19/11/2026');
  await measurements.getByLabel('Peso (kg)').fill('62,25');
  const [created] = await Promise.all([
    page.waitForRequest(`${historyUrl}/*`),
    measurements.getByRole('button', { name: 'Salvar registro' }).click(),
  ]);
  expect(created.method()).toBe('PUT');
  await expect(measurements.getByText('62,25 kg', { exact: true })).toBeVisible();
  await expect(measurements.getByText('63,5 kg', { exact: true })).toBeVisible();
  const weightButton = measurements.getByRole('button', { name: 'Evolução do peso', exact: true });
  await expect(weightButton).toHaveAttribute('aria-expanded', 'false');
  await weightButton.click();
  const chart = measurements.getByRole('region', { name: 'Evolução do peso' });
  await expect(chart.getByTestId('measurement-series-weight_kg').locator('circle')).toHaveCount(2);

  await measurements.getByRole('button', { name: 'Editar registro de 19 de novembro de 2026' }).click();
  await expect(measurements.getByLabel('Peso (kg)')).toHaveValue('62,25');
  if (isMobile) await dateField.click();
  else await measurements.getByRole('button', { name: /^Escolha uma data/ }).click();
  await page.getByRole('gridcell', { name: '20', exact: true }).click();
  if (isMobile) await page.getByRole('button', { name: 'OK', exact: true }).click();
  await expect(dateField).toHaveValue('20/11/2026');
  await measurements.getByLabel('Peso (kg)').fill('62,5');
  const [corrected] = await Promise.all([
    page.waitForRequest(created.url()),
    measurements.getByRole('button', { name: 'Salvar registro' }).click(),
  ]);
  expect(corrected.postDataJSON()).toEqual({ measured_on: '2026-11-20', weight_kg: 62.5 });
  await expect(measurements.getByText('62,5 kg', { exact: true })).toBeVisible();
  await expect(measurements.getByText('62,25 kg')).toHaveCount(0);
  await expect(measurements.getByRole('listitem')).toHaveCount(2);
});
