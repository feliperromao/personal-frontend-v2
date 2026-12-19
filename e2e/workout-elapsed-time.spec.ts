import { expect, test } from '@playwright/test';

const exercises = [
  { id: 'e1', name: 'Supino inclinado', series: 3, rest: 60, load_progression: true },
  { id: 'e2', name: 'Remada baixa', series: 3, rest: 45, load_progression: false },
];

test('atualiza o tempo do treino desde o início e mantém a contagem ao trocar de exercício', async ({ page }) => {
  const startedAt = new Date('2026-12-04T12:00:00Z');
  await page.clock.install({ time: startedAt });
  await page.clock.pauseAt(new Date(startedAt.getTime() + 12 * 60_000));
  await page.addInitScript(() => {
    localStorage.setItem('auth-token', 'workout-timer-token');
    localStorage.setItem('user', JSON.stringify({ id: 's1', name: 'Ana Aluna', type: 'STUDENT' }));
  });

  let showWorkoutTimer = true;
  const progress = { id: 'p1', training_id: 't1', started_at: startedAt.toISOString(), exercises };
  await page.route('**/training-progress/t1', (route) => route.fulfill({
    json: { id: 't1', name: 'Treino A', exercises },
  }));
  await page.route('**/training-progress/current', (route) => route.fulfill({
    json: { ...progress, show_workout_timer: showWorkoutTimer },
  }));
  await page.route('**/training-progress/series', (route) => route.fulfill({
    json: {
      ...progress,
      completed_series: [{ exercise_id: 'e1', series: 1, load: 0, completed_at: new Date(startedAt.getTime() + 12 * 60_000).toISOString() }],
    },
  }));

  await page.goto('/my-workouts/t1/exercises/e1');
  await expect(page.getByText('Progressão de carga')).toBeVisible();
  await expect(page.getByRole('spinbutton', { name: 'Carga da série em quilogramas' })).toHaveAccessibleDescription('Progressão de carga');
  const timer = page.getByRole('timer', { name: 'Tempo de treino' });
  await expect(timer).toHaveText('12:00');
  await page.clock.runFor(3000);
  await expect(timer).toHaveText('12:03');

  await page.getByRole('button', { name: 'Concluir série' }).click();
  await expect(page.getByText('Série 2 de 3')).toBeVisible();
  await expect(timer).toHaveText('12:03');
  await expect(page.getByRole('timer', { name: 'Descanso' })).toHaveText('01:00');

  await page.getByRole('button', { name: /Exercícios/ }).click();
  await page.getByRole('button', { name: 'Fazer Remada baixa' }).click();
  await page.clock.runFor(300);
  await expect(page.getByRole('heading', { name: 'Remada baixa' })).toBeVisible();
  await expect(page.getByText('Progressão de carga')).toHaveCount(0);
  await expect(timer).toHaveText('12:03');

  await page.reload();
  await expect(timer).toHaveText('12:03');

  showWorkoutTimer = false;
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Remada baixa' })).toBeVisible();
  await expect(timer).toHaveCount(0);
});
