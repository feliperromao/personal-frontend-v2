import { useEffect, useState } from 'react';
import { Replay } from '@mui/icons-material';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
  Paper, Skeleton, Stack, TextField, Typography,
} from '@mui/material';
import Template from '../../components/Template';
import { EvolutionReport as EvolutionReportData, User, UserRole, WorkoutExecution } from '../../domain/types';
import api from '../@shared/api';
import EvolutionChart from './EvolutionChart';
import WorkoutHistory from './WorkoutHistory';

const loadNumber = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const executionDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'short' });
const self = 'self';

function formatLoad(value: number | null) {
  return value === null ? '—' : `${loadNumber.format(value)} kg`;
}

function LoadEvolution({ report }: { report: EvolutionReportData }) {
  const exercise = report.exercises.find((item) => item.id === report.selected_exercise_id);
  const { summary } = report;
  const change = summary.absolute_change;

  return (
    <Paper component="section" variant="outlined" aria-labelledby="load-evolution-title" sx={{ minWidth: 0 }}>
      <Box sx={{ px: { xs: 2, sm: 2.5 }, py: 2 }}>
        <Typography id="load-evolution-title" component="h2" variant="h4">Evolução de carga</Typography>
        {exercise ? (
          <>
            <Typography component="h3" fontWeight={750} sx={{ mt: 1 }}>{exercise.name}</Typography>
            <Typography color="text.secondary" variant="body2">Maior carga por sessão</Typography>
          </>
        ) : (
          <Typography color="text.secondary" variant="body2" sx={{ mt: 1 }}>
            O gráfico aparece quando houver séries com carga registrada.
          </Typography>
        )}
      </Box>

      {exercise && (
        <>
          <Box sx={{ px: 1.5, pb: 1.25 }}>
            <EvolutionChart points={report.points} exerciseName={exercise.name} />
          </Box>
          <Box component="dl" sx={{
            display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', m: 0,
            borderTop: 1, borderColor: 'divider', fontVariantNumeric: 'tabular-nums',
          }}>
            {[
              ['Última carga', formatLoad(summary.current_load)],
              ['Recorde', formatLoad(summary.personal_best)],
              ['Variação', report.points.length < 2 || change === null ? '—' : `${change > 0 ? '+' : ''}${formatLoad(change)}`],
              ['Primeira carga', formatLoad(summary.initial_load)],
              ['Execuções', summary.total_executions],
              ['Séries registradas', summary.total_series],
            ].map(([label, value], index) => (
              <Box key={label} sx={{
                px: { xs: 1.5, sm: 2 }, py: 1.25,
                borderLeft: index % 3 ? 1 : 0, borderTop: index >= 3 ? 1 : 0, borderColor: 'divider',
              }}>
                <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
                <Typography component="dd" variant="h5" sx={{ m: 0, mt: 0.25, fontWeight: 800 }}>{value}</Typography>
              </Box>
            ))}
          </Box>
        </>
      )}
    </Paper>
  );
}

export default function EvolutionReport({ mode = 'STUDENT' }: { mode?: UserRole }) {
  const personal = mode === 'PERSONAL';
  const [students, setStudents] = useState<User[]>([]);
  const [subjectId, setSubjectId] = useState(self);
  const [trainingId, setTrainingId] = useState('');
  const [exerciseId, setExerciseId] = useState('');
  const [report, setReport] = useState<EvolutionReportData | null>(null);
  const [loadingStudents, setLoadingStudents] = useState(personal);
  const [loadingReport, setLoadingReport] = useState(true);
  const [studentsError, setStudentsError] = useState(false);
  const [reportError, setReportError] = useState(false);
  const [studentReload, setStudentReload] = useState(0);
  const [reportReload, setReportReload] = useState(0);
  const [removing, setRemoving] = useState<WorkoutExecution | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [removalError, setRemovalError] = useState(false);
  const [feedback, setFeedback] = useState('');
  const studentId = personal && subjectId !== self ? subjectId : undefined;

  useEffect(() => {
    if (!personal) return;
    const controller = new AbortController();
    setLoadingStudents(true);
    setStudentsError(false);
    api.get<User[]>('/students/list-all', { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setStudents(Array.isArray(data) ? data : []);
      })
      .catch(() => { if (!controller.signal.aborted) setStudentsError(true); })
      .finally(() => { if (!controller.signal.aborted) setLoadingStudents(false); });
    return () => controller.abort();
  }, [personal, studentReload]);

  useEffect(() => {
    const controller = new AbortController();
    setLoadingReport(true);
    setReportError(false);
    api.get<EvolutionReportData>('/reports/evolution', {
      signal: controller.signal,
      params: {
        ...(studentId ? { student_id: studentId } : {}),
        ...(trainingId ? { training_id: trainingId } : {}),
        ...(exerciseId ? { exercise_id: exerciseId } : {}),
      },
    })
      .then(({ data }) => { if (!controller.signal.aborted) setReport(data); })
      .catch(() => { if (!controller.signal.aborted) setReportError(true); })
      .finally(() => { if (!controller.signal.aborted) setLoadingReport(false); });
    return () => controller.abort();
  }, [studentId, trainingId, exerciseId, reportReload]);

  const selectedTraining = report?.trainings.some((training) => training.id === trainingId) ? trainingId : '';
  const selectedExercise = report?.exercises.some((item) => item.id === exerciseId) ? exerciseId : '';

  function selectSubject(id: string) {
    setReport(null);
    setFeedback('');
    setTrainingId('');
    setExerciseId('');
    setSubjectId(id);
  }

  async function removeExecution() {
    if (!removing || deleting) return;
    setDeleting(true);
    setRemovalError(false);
    try {
      await api.delete(`/reports/executions/${removing.progress_id}`, { params: { student_id: studentId } });
      setRemoving(null);
      setFeedback('Treino removido do histórico.');
      setReportReload((count) => count + 1);
    } catch {
      setRemovalError(true);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Template type={mode} pageName="Progresso">
      <Stack spacing={2.5} sx={{ maxWidth: 1200, mx: 'auto' }}>
        <Paper component="section" aria-label="Filtros de progresso" variant="outlined" sx={{ p: { xs: 1.5, sm: 2.5 } }}>
          <Box sx={{
            display: 'grid', gap: 1.5,
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: `repeat(${personal ? 3 : 2}, minmax(0, 1fr))` },
          }}>
            {personal && (
              <TextField
                select SelectProps={{ native: true }} InputLabelProps={{ shrink: true }}
                sx={{ gridColumn: { sm: '1 / -1', md: 'auto' } }}
                label="Histórico de" value={subjectId} disabled={loadingStudents || deleting}
                onChange={(event) => selectSubject(event.target.value)}
              >
                <option value={self}>Meus treinos</option>
                {students.map((student) => <option key={student.id} value={student.id}>{student.name}</option>)}
              </TextField>
            )}
            <TextField
              select SelectProps={{ native: true }} InputLabelProps={{ shrink: true }}
              label="Treino executado" value={selectedTraining} disabled={loadingReport || !report?.trainings.length}
              onChange={(event) => {
                setTrainingId(event.target.value);
                setExerciseId(selectedExercise);
              }}
            >
              <option value="">Todos os treinos</option>
              {report?.trainings.map((training) => <option key={training.id} value={training.id}>{training.name}</option>)}
            </TextField>
            <TextField
              select SelectProps={{ native: true }} InputLabelProps={{ shrink: true }}
              label="Exercício" value={selectedExercise} disabled={loadingReport || !report?.exercises.length}
              onChange={(event) => {
                setTrainingId(selectedTraining);
                setExerciseId(event.target.value);
              }}
            >
              <option value="">Todos os exercícios</option>
              {report?.exercises.map((exercise) => <option key={exercise.id} value={exercise.id}>{exercise.name}</option>)}
            </TextField>
          </Box>
        </Paper>

        {studentsError && (
          <Alert severity="error" action={<Button color="inherit" onClick={() => setStudentReload((count) => count + 1)}>Tentar novamente</Button>}>
            Não foi possível carregar seus alunos.
          </Alert>
        )}
        {reportError && (
          <Alert severity="error" action={<Button color="inherit" startIcon={<Replay />} onClick={() => setReportReload((count) => count + 1)}>Tentar novamente</Button>}>
            Não foi possível carregar o progresso.
          </Alert>
        )}
        {feedback && <Alert severity="success" onClose={() => setFeedback('')}>{feedback}</Alert>}
        {!loadingReport && !reportError && report?.history_truncated && (
          <Alert severity="info">O relatório considera os 500 treinos concluídos mais recentes.</Alert>
        )}

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1.25fr) minmax(0, 1fr)' }, gap: 2.5, alignItems: 'start' }}>
          {loadingReport ? (
            <>
              <Skeleton variant="rounded" height={342} role="status" aria-label="Carregando histórico" />
              <Skeleton variant="rounded" height={342} />
            </>
          ) : report && !reportError && (
            <>
              <WorkoutHistory
                key={JSON.stringify([studentId, selectedTraining, selectedExercise])}
                history={report.history}
                filtered={Boolean(selectedTraining || selectedExercise)}
                exerciseId={selectedExercise}
                onRemove={personal ? (workout) => { setRemovalError(false); setRemoving(workout); } : undefined}
              />
              <LoadEvolution report={report} />
            </>
          )}
        </Box>
      </Stack>

      <Dialog open={Boolean(removing)} onClose={() => { if (!deleting) setRemoving(null); }}
        aria-labelledby="remove-workout-title" aria-describedby="remove-workout-description">
        <DialogTitle id="remove-workout-title">Remover este treino?</DialogTitle>
        <DialogContent>
          <DialogContentText id="remove-workout-description">
            {removing && `A sessão de ${removing.training_name}, em ${executionDate.format(new Date(removing.executed_at))}, será excluída do histórico e da evolução de carga.`}
          </DialogContentText>
          {removalError && <Alert severity="error" sx={{ mt: 2 }}>Não foi possível remover o treino. Tente novamente.</Alert>}
        </DialogContent>
        <DialogActions>
          <Button autoFocus disabled={deleting} onClick={() => setRemoving(null)}>Cancelar</Button>
          <Button color="error" variant="contained" disabled={deleting} onClick={removeExecution}>
            {deleting ? 'Removendo…' : 'Remover treino'}
          </Button>
        </DialogActions>
      </Dialog>
    </Template>
  );
}
