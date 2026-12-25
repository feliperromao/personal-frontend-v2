import { expect, test, type Page } from '@playwright/test';
import type { Training } from '../src/domain/types';

const apiUrl = 'http://localhost:3020';
const student = { id: 'student-1', name: 'Ana Lima', email: 'ana@example.com' };
const listUrl = `${apiUrl}/trainings/student/${student.id}`;
const squat = { id: 'e1', name: 'Agachamento', type: 'LEGS', series: 3, rest: 60, instructions: 'Controle a descida.' };
const step = { id: 'e2', name: 'Subida no banco', type: 'LEGS', series: 4, rest: 45 };

async function openStudentAction(page: Page, mobile: boolean, action: 'edit' | 'trainings') {
  await page.goto('/students');
  if (mobile) {
    const label = action === 'edit' ? `Editar ${student.name}` : `Ver treinos de ${student.name}`;
    await page.getByRole('button', { name: label, exact: true }).click();
  } else {
    await page.getByRole('row', { name: new RegExp(student.name) }).getByRole('button', { name: 'more' }).click();
    await page.getByRole('menuitem', { name: action === 'edit' ? 'Editar' : 'Ver treinos', exact: true }).click();
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('auth-token', 'students-e2e-token');
    localStorage.setItem('user', JSON.stringify({ name: 'Marina Personal', type: 'PERSONAL' }));
  });
  await page.route('**/training-progress/current', (route) => route.fulfill({ json: null }));
  await page.route(`${apiUrl}/students?*`, (route) => route.fulfill({
    json: { data: [student], total_documents: 1 },
  }));
});

test('cria um treino vinculado e edita a ficha sem sair do cadastro do aluno', async ({ page, isMobile }) => {
  const trainingUrl = `${apiUrl}/trainings`;
  let saved: Training | undefined;
  let updateAttempts = 0;
  await page.route(listUrl, (route) => route.fulfill({ json: saved ? [saved] : [] }));
  await page.route(`${apiUrl}/exercises?*`, (route) => route.fulfill({
    json: { data: [squat], total_documents: 1, per_page: 10 },
  }));
  await page.route(trainingUrl, (route) => {
    saved = { ...route.request().postDataJSON(), id: 'training-1' };
    return route.fulfill({ status: 201, json: { data: saved } });
  });
  await page.route(`${trainingUrl}/training-1`, (route) => {
    updateAttempts += 1;
    if (updateAttempts === 1) return route.fulfill({ status: 503 });
    saved = { ...route.request().postDataJSON(), id: 'training-1' };
    return route.fulfill({ json: saved });
  });

  await openStudentAction(page, isMobile, 'edit');
  const profile = page.getByRole('dialog', { name: 'Editar aluno' });
  await profile.getByLabel('Nome').fill('Ana Lima Costa');
  await profile.getByRole('button', { name: 'Treinos do aluno' }).click();
  const trainings = page.getByRole('dialog', { name: 'Treinos de Ana Lima' });
  await expect(trainings.getByText('Nenhum treino cadastrado')).toBeVisible();

  await trainings.getByRole('button', { name: 'Adicionar treino' }).click();
  const create = page.getByRole('dialog', { name: 'Criar treino' });
  await expect(create.getByText('Treino de Ana Lima')).toBeVisible();
  await expect(create.getByRole('combobox', { name: 'Aluno (opcional)' })).toHaveCount(0);
  await create.getByLabel('Nome do treino').fill('Treino de pernas');
  await create.getByLabel('Orientação geral (opcional)').fill('Aqueça antes de começar.');
  await create.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await page.getByRole('tab', { name: 'Meus exercícios' }).click();
  await page.getByRole('button', { name: /Agachamento/ }).click();
  await page.getByRole('button', { name: 'Fechar seletor de exercícios' }).click();
  const [created] = await Promise.all([
    page.waitForRequest((request) => request.url() === trainingUrl && request.method() === 'POST'),
    create.getByRole('button', { name: 'Salvar treino' }).click(),
  ]);
  expect(created.postDataJSON()).toMatchObject({ student_id: student.id, show_to_student: false, exercises: [squat] });

  await expect(trainings.getByRole('status')).toHaveText('Treino criado com sucesso.');
  await expect(trainings.getByText('Rascunho')).toBeVisible();
  const view = trainings.getByRole('button', { name: 'Ver detalhes de Treino de pernas' });
  await view.click();
  await expect(trainings.getByText('Aqueça antes de começar.')).toBeVisible();
  await expect(trainings.getByText('3 séries · 60 s de descanso')).toBeVisible();
  await expect(trainings.getByText(squat.instructions)).toBeVisible();
  const back = trainings.getByRole('button', { name: 'Voltar aos treinos' });
  await expect(back).toBeFocused();
  await back.click();
  await expect(view).toBeFocused();
  await view.click();

  await trainings.getByRole('button', { name: 'Editar treino' }).click();
  const edit = page.getByRole('dialog', { name: 'Editar treino' });
  await expect(edit.getByLabel('Nome do treino')).toHaveValue('Treino de pernas');
  await edit.getByLabel('Nome do treino').fill('Treino A');
  await edit.getByLabel('Publicar para o aluno').check();
  const save = edit.getByRole('button', { name: 'Salvar treino' });
  await save.click();
  await expect(edit.getByRole('alert')).toHaveText('Não foi possível salvar. Revise os dados e tente novamente.');
  await expect(edit.getByLabel('Nome do treino')).toHaveValue('Treino A');
  const [updated] = await Promise.all([
    page.waitForRequest((request) => request.url() === `${trainingUrl}/training-1` && request.method() === 'PUT'),
    save.click(),
  ]);
  expect(updated.postDataJSON()).toMatchObject({ name: 'Treino A', student_id: student.id, show_to_student: true, exercises: [squat] });

  await expect(trainings.getByRole('heading', { name: 'Treino A', exact: true })).toBeVisible();
  await expect(trainings.getByText('Publicado')).toBeVisible();
  await expect(trainings.getByRole('status')).toHaveText('Treino atualizado com sucesso.');
  await trainings.getByRole('button', { name: 'Fechar', exact: true }).click();
  await expect(profile.getByLabel('Nome')).toHaveValue('Ana Lima Costa');
});

test('recupera falha na lista e permite abrir uma série combinada ou editar pela lista', async ({ page, isMobile }) => {
  let attempts = 0;
  const training = {
    id: 'training-1', name: 'Treino combinado', show_to_student: true, exercises: [squat, step],
    exercise_groups: [{ id: 'g1', exercise_ids: [step.id, squat.id], series: 4, rest: 75 }],
  };
  await page.route(listUrl, (route) => {
    attempts += 1;
    return attempts === 1 ? route.fulfill({ status: 503 }) : route.fulfill({ json: [training] });
  });

  await openStudentAction(page, isMobile, 'trainings');
  const trainings = page.getByRole('dialog', { name: 'Treinos de Ana Lima' });
  await expect(trainings.getByRole('alert')).toContainText('Não foi possível carregar os treinos.');
  await trainings.getByRole('button', { name: 'Tentar novamente' }).click();
  await trainings.getByRole('button', { name: 'Ver detalhes de Treino combinado' }).click();
  await expect(trainings.getByText('4 séries · 75 s de descanso ao final')).toBeVisible();
  await expect(trainings.getByRole('listitem')).toHaveText(/Subida no banco.*Agachamento/s);
  await trainings.getByRole('button', { name: 'Voltar aos treinos' }).click();
  await trainings.getByRole('button', { name: 'Editar Treino combinado' }).click();
  const edit = page.getByRole('dialog', { name: 'Editar treino' });
  await expect(edit.getByLabel('Publicar para o aluno')).toBeChecked();
  await edit.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(trainings.getByRole('heading', { name: training.name })).toBeVisible();
});
