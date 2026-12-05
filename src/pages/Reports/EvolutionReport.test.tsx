import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from '../@shared/api';
import EvolutionReport from './EvolutionReport';

vi.mock('../../components/Template', () => ({
  default: ({ children, pageName }: { children: React.ReactNode; pageName: string }) => <main><h1>{pageName}</h1>{children}</main>,
}));
vi.mock('../@shared/api', () => ({ default: { get: vi.fn(), delete: vi.fn() } }));

const report = {
  subject: { id: 'student-1', name: 'Ana', type: 'STUDENT' },
  trainings: [{ id: 't1', name: 'Treino A' }],
  exercises: [{ id: 'exercise-1', name: 'Supino inclinado', executions: 2, personal_best: 25 }],
  history: [{
    progress_id: 'p2', training_id: 't1', training_name: 'Treino A', executed_at: '2026-10-08T10:00:00Z',
    started_at: '2026-10-08T09:15:00Z', finish_status: 'INTENSA', finish_feedback: null, completed_series: 3,
    exercises: [{ id: 'exercise-1', name: 'Supino inclinado', planned_series: 3, loads: [22.5, 25, 25] }],
  }],
  selected_exercise_id: 'exercise-1',
  summary: { initial_load: 20, current_load: 25, absolute_change: 5, percentage_change: 25, personal_best: 25, total_executions: 2, total_series: 5 },
  points: [
    { progress_id: 'p1', training_id: 't1', training_name: 'Treino A', executed_at: '2026-10-01T10:00:00Z', max_load: 20, average_load: 19, completed_series: 2, planned_series: 3, loads: [18, 20] },
    { progress_id: 'p2', training_id: 't1', training_name: 'Treino A', executed_at: '2026-10-08T10:00:00Z', max_load: 25, average_load: 24.2, completed_series: 3, planned_series: 3, loads: [22.5, 25, 25] },
  ],
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((complete) => { resolve = complete; });
  return { promise, resolve };
}

describe('relatório de evolução', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(api.get).mockResolvedValue({ data: report } as never);
  });

  it('mostra a linha de evolução e os números de cada treino para o aluno', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><EvolutionReport mode="STUDENT" /></MemoryRouter>);

    expect(screen.getByRole('heading', { name: 'Progresso' })).toBeInTheDocument();
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/reports/evolution', expect.objectContaining({ params: {} })));
    expect(await screen.findByRole('img', { name: /Evolução de carga em Supino inclinado/ })).toBeInTheDocument();
    expect(screen.getByText('+5 kg')).toBeInTheDocument();
    expect(screen.getAllByText('25 kg').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /Remover/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Treino A/ }));
    expect(await screen.findByText(/cargas de 22,5 · 25 · 25 kg/)).toBeInTheDocument();
  });

  it('abre a evolução do próprio personal e permite alternar para um aluno', async () => {
    vi.mocked(api.get).mockImplementation((url) => Promise.resolve({
      data: url === '/students/list-all'
        ? [{ id: 'student-1', name: 'Ana', email: 'ana@example.com' }]
        : report,
    }) as never);
    const user = userEvent.setup();

    render(<MemoryRouter><EvolutionReport mode="PERSONAL" /></MemoryRouter>);

    expect(screen.getByRole('heading', { name: 'Progresso' })).toBeInTheDocument();
    const subjectSelect = screen.getByRole('combobox', { name: 'Histórico de' });
    expect(subjectSelect).toHaveValue('self');
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/reports/evolution', expect.objectContaining({ params: {} })));
    expect(await screen.findByRole('img', { name: /Evolução de carga em Supino inclinado/ })).toBeInTheDocument();

    await user.selectOptions(subjectSelect, 'student-1');

    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/reports/evolution', expect.objectContaining({ params: { student_id: 'student-1' } })));
  });

  it('descarta a resposta anterior quando o personal troca rapidamente de pessoa', async () => {
    const ownRequest = deferred<{ data: typeof report }>();
    const studentReport = {
      ...report,
      subject: { id: 'student-1', name: 'Ana', type: 'STUDENT' },
      exercises: [{ id: 'exercise-2', name: 'Remada baixa', executions: 1, personal_best: 35 }],
      selected_exercise_id: 'exercise-2',
      points: report.points.map((point) => ({ ...point, max_load: 35 })),
    };
    vi.mocked(api.get).mockImplementation((url, config) => {
      if (url === '/students/list-all') return Promise.resolve({ data: [{ id: 'student-1', name: 'Ana' }] }) as never;
      if ((config?.params as { student_id?: string } | undefined)?.student_id === 'student-1') return Promise.resolve({ data: studentReport }) as never;
      return ownRequest.promise as never;
    });
    const user = userEvent.setup();

    render(<MemoryRouter><EvolutionReport mode="PERSONAL" /></MemoryRouter>);
    const subjectSelect = await screen.findByRole('combobox', { name: 'Histórico de' });
    await waitFor(() => expect(subjectSelect).toBeEnabled());
    await user.selectOptions(subjectSelect, 'student-1');

    expect(await screen.findByRole('heading', { name: 'Remada baixa' })).toBeInTheDocument();
    ownRequest.resolve({ data: report });
    await Promise.resolve();
    expect(screen.getByRole('heading', { name: 'Remada baixa' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Supino inclinado' })).not.toBeInTheDocument();
  });

  it('combina filtros e recarrega os dados depois que o personal remove uma sessão do aluno', async () => {
    let removed = false;
    vi.mocked(api.get).mockImplementation(async (url) => ({
      data: url === '/students/list-all'
        ? [{ id: 'student-1', name: 'Ana' }]
        : { ...report, history: removed ? [] : report.history },
    }) as never);
    vi.mocked(api.delete).mockImplementation(async () => {
      removed = true;
      return { status: 204 } as never;
    });
    const user = userEvent.setup();
    render(<MemoryRouter><EvolutionReport mode="PERSONAL" /></MemoryRouter>);

    const subjectSelect = screen.getByRole('combobox', { name: 'Histórico de' });
    await waitFor(() => expect(subjectSelect).toBeEnabled());
    await user.selectOptions(subjectSelect, 'student-1');
    await screen.findByRole('button', { name: /Remover execução/ });
    await user.selectOptions(screen.getByRole('combobox', { name: 'Treino executado' }), 't1');
    const exerciseSelect = screen.getByRole('combobox', { name: 'Exercício' });
    await waitFor(() => expect(exerciseSelect).toBeEnabled());
    await user.selectOptions(exerciseSelect, 'exercise-1');
    const params = { student_id: 'student-1', training_id: 't1', exercise_id: 'exercise-1' };
    await waitFor(() => expect(api.get).toHaveBeenLastCalledWith('/reports/evolution', expect.objectContaining({ params })));

    await user.click(await screen.findByRole('button', { name: /Remover execução/ }));
    expect(screen.getByRole('dialog', { name: 'Remover este treino?' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remover treino' }));

    expect(api.delete).toHaveBeenCalledWith('/reports/executions/p2', { params: { student_id: 'student-1' } });
    expect(await screen.findByText('Treino removido do histórico.')).toBeInTheDocument();
    expect(await screen.findByText('Nenhuma sessão para estes filtros')).toBeInTheDocument();
  });
});
