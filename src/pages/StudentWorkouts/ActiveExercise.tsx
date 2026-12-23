import { useEffect, useMemo, useState } from 'react';
import { ArrowForward, Close, FormatListNumbered, InfoOutlined, SkipNext } from '@mui/icons-material';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControl, FormControlLabel, FormLabel, LinearProgress, Paper, Radio, RadioGroup, Skeleton, Stack, TextField, Typography } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import Template from '../../components/Template';
import { FinishStatus, Training, TrainingProgress, UserRole } from '../../domain/types';
import { getWorkoutBlockForExercise } from '../../domain/workoutBlocks';
import { usePwa } from '../../platform/PwaContext';
import api from '../@shared/api';
import RestCountdown from './RestCountdown';
import SeriesLoadInput from './SeriesLoadInput';
import VideoCard from './VideoCard';
import WorkoutElapsedTime from './WorkoutElapsedTime';
import WorkoutExerciseNavigator from './WorkoutExerciseNavigator';
import useRestTimer from './useRestTimer';
import { findNextPendingExercise, getWorkoutProgress } from './workoutProgress';
import { getWorkoutRoutes } from './workoutRoutes';

const statuses: Array<{ value: FinishStatus; label: string }> = [
  { value: 'LEVE', label: 'Leve' },
  { value: 'MODERADA', label: 'Moderada' },
  { value: 'INTENSA', label: 'Intensa' },
  { value: 'MUITO_INTENSA', label: 'Muito intensa' },
];

interface ActiveExerciseProps {
  mode?: UserRole;
}

export default function ActiveExercise({ mode = 'STUDENT' }: ActiveExerciseProps) {
  const { trainingId = '', exerciseId = '' } = useParams();
  const navigate = useNavigate();
  const { online } = usePwa();
  const [progress, setProgress] = useState<TrainingProgress | null>(null);
  const [showWorkoutTimer, setShowWorkoutTimer] = useState(false);
  const [training, setTraining] = useState<Training | null>(null);
  const [completedSeries, setCompletedSeries] = useState(0);
  const [seriesLoads, setSeriesLoads] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [finishOpen, setFinishOpen] = useState(false);
  const [status, setStatus] = useState<FinishStatus>('MODERADA');
  const [feedback, setFeedback] = useState('');
  const [finishing, setFinishing] = useState(false);
  const [savingSeries, setSavingSeries] = useState(false);
  const [exercisesOpen, setExercisesOpen] = useState(false);
  const personal = mode === 'PERSONAL';
  const routes = getWorkoutRoutes(mode, trainingId);

  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, []);

  useEffect(() => {
    if (!online) { setLoading(false); setError('Reconecte-se para retomar com segurança os dados deste treino.'); return; }
    let active = true;
    (async () => {
      setLoading(true); setError('');
      try {
        const response = await api.get<(TrainingProgress & { show_workout_timer?: boolean }) | null>('/training-progress/current');
        const current = response.data;
        const detail = await api.get<Training>(`/training-progress/${trainingId}`);
        if (active) {
          if (!current || current.training_id !== trainingId) throw new Error('no-current');
          const executionExercises = current.exercises?.length
            ? current.exercises
            : detail.data.exercises || [];
          const executionGroups = current.exercise_groups?.length
            ? current.exercise_groups
            : detail.data.exercise_groups || [];
          setProgress(current);
          setShowWorkoutTimer(current.show_workout_timer === true);
          setTraining({ ...detail.data, exercises: executionExercises, exercise_groups: executionGroups });
          sessionStorage.setItem('active-training-progress', JSON.stringify(current));
          const block = getWorkoutBlockForExercise(executionExercises, executionGroups, exerciseId);
          const blockExercises = block?.exercises || executionExercises.filter(item => item.id === exerciseId);
          const storageId = block?.isCombination ? block.id : exerciseId;
          const localSeries = Number(sessionStorage.getItem(`series:${current.id}:${storageId}`) || 0);
          const serverSeries = Array.from({ length: block?.series || blockExercises[0]?.series || 0 }, (_, index) => index + 1)
            .filter(series => blockExercises.every(item => (current.completed_series || [])
              .some(history => history.exercise_id === item.id && history.series === series))).length;
          setCompletedSeries(Math.max(serverSeries, localSeries));
          setSeriesLoads(Object.fromEntries(blockExercises.map(item => {
            const history = (current.completed_series || []).filter(entry => entry.exercise_id === item.id).sort((a, b) => a.series - b.series);
            const pendingLoad = sessionStorage.getItem(`load:${current.id}:${item.id}`);
            return [item.id, pendingLoad ?? String(history.at(-1)?.load ?? current.last_loads?.[item.id] ?? 0)];
          })));
        }
      } catch { if (active) setError('Não encontramos uma execução ativa deste treino. Volte e inicie ou retome o treino.'); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [exerciseId, online, trainingId]);

  const exercise = training?.exercises?.find(item => item.id === exerciseId);
  const exercises = useMemo(() => training?.exercises || [], [training?.exercises]);
  const groups = useMemo(() => training?.exercise_groups || [], [training?.exercise_groups]);
  const activeBlock = useMemo(() => getWorkoutBlockForExercise(exercises, groups, exerciseId), [exerciseId, exercises, groups]);
  const activeExercises = activeBlock?.exercises || (exercise ? [exercise] : []);
  const totalSeries = activeBlock?.series || exercise?.series || 0;
  const storageId = activeBlock?.isCombination ? activeBlock.id : exerciseId;
  const restKey = progress?.training_id === trainingId && exercise ? `rest:${progress.id}:${storageId}` : undefined;
  const restTimer = useRestTimer(restKey);
  const allSeriesDone = Boolean(exercise && completedSeries >= totalSeries);
  const nextPendingExercise = useMemo(() => findNextPendingExercise(exercises, progress, exerciseId, groups), [exerciseId, exercises, groups, progress]);
  const workoutSummary = useMemo(() => getWorkoutProgress(exercises, progress, groups), [exercises, groups, progress]);
  const hasRecordedSeries = Boolean(progress?.completed_series?.length);
  const workoutStartedAt = progress?.started_at ? Date.parse(progress.started_at) : NaN;

  const updateSeriesLoad = (targetExerciseId: string, value: string) => {
    setSeriesLoads(current => ({ ...current, [targetExerciseId]: value }));
    if (progress) {
      sessionStorage.setItem(`load:${progress.id}:${targetExerciseId}`, value);
    }
  };

  const adjustLoad = (targetExerciseId: string, amount: number) => {
    const parsed = Number((seriesLoads[targetExerciseId] || '0').replace(',', '.'));
    const next = Math.max(0, (Number.isFinite(parsed) ? parsed : 0) + amount);
    updateSeriesLoad(targetExerciseId, String(Math.round(next * 10) / 10));
  };

  const completeSeries = async () => {
    if (!exercise || !progress || allSeriesDone || !online || savingSeries) return;
    const exerciseLoads = activeExercises.map(item => ({ exercise_id: item.id, load: Number((seriesLoads[item.id] || '0').replace(',', '.')) }));
    if (exerciseLoads.some(item => !Number.isFinite(item.load) || item.load < 0)) {
      setError('Informe uma carga válida para cada exercício antes de concluir a série.');
      return;
    }
    const next = Math.min(completedSeries + 1, totalSeries);
    const restDuration = next < totalSeries ? (activeBlock?.rest ?? exercise.rest) : 0;
    if (restDuration > 0) restTimer.unlockAudio();
    setSavingSeries(true);
    setError('');
    try {
      const request = activeBlock?.isCombination
        ? api.post<TrainingProgress>('/training-progress/series-group', {
          id: progress.id,
          group_id: activeBlock.id,
          series: next,
          exercises: exerciseLoads,
        })
        : api.post<TrainingProgress>('/training-progress/series', {
          id: progress.id,
          exercise_id: exercise.id,
          series: next,
          load: exerciseLoads[0].load,
        });
      const { data } = await request;
      setProgress(data);
      setCompletedSeries(next);
      restTimer.startRest(restDuration);
      sessionStorage.setItem('active-training-progress', JSON.stringify(data));
      sessionStorage.setItem(`series:${progress.id}:${storageId}`, String(next));
      exerciseLoads.forEach(item => sessionStorage.setItem(`load:${progress.id}:${item.exercise_id}`, String(item.load)));
    } catch {
      setError('A série não foi registrada. A carga permanece na tela; verifique a conexão e tente novamente.');
    } finally {
      setSavingSeries(false);
    }
  };

  const continueWorkout = () => {
    if (nextPendingExercise) navigate(routes.exercise(nextPendingExercise.id));
    else setFinishOpen(true);
  };

  const skipExercise = () => {
    restTimer.clearRest();
    if (nextPendingExercise) navigate(routes.exercise(nextPendingExercise.id));
    else setFinishOpen(true);
  };

  const openFinish = () => {
    setExercisesOpen(false);
    setFinishOpen(true);
  };

  const finish = async () => {
    if (!progress || !online) return;
    setFinishing(true); setError('');
    try {
      await api.post('/training-progress/finish', { id: progress.id, status, feedback: feedback.trim() || undefined });
      sessionStorage.removeItem('active-training-progress');
      Object.keys(sessionStorage).filter((key) => key.startsWith(`series:${progress.id}:`) || key.startsWith(`rest:${progress.id}:`) || key.startsWith(`load:${progress.id}:`)).forEach((key) => sessionStorage.removeItem(key));
      navigate(routes.list, { replace: true, state: { completed: true } });
    } catch { setError('A finalização não foi confirmada pelo servidor. As séries e cargas já registradas continuam salvas; reconecte-se e tente novamente.'); setFinishOpen(false); }
    finally { setFinishing(false); }
  };

  const combination = activeBlock?.isCombination ? activeBlock : undefined;
  const restDuration = combination?.rest ?? exercise?.rest ?? 0;
  const showRest = !allSeriesDone && (restTimer.seconds !== null || (restDuration > 0 && completedSeries + 1 < totalSeries));
  const workoutProgress = !loading && workoutSummary.totalSeries > 0
    ? 100 * workoutSummary.completedSeries / workoutSummary.totalSeries
    : null;
  const seriesLabel = allSeriesDone
    ? `${totalSeries} ${totalSeries === 1 ? 'série concluída' : 'séries concluídas'}`
    : `Série ${completedSeries + 1} de ${totalSeries}${combination ? ` · ${activeExercises.length} exercícios seguidos` : ''}`;
  const instructions = combination
    ? 'Faça todos na ordem abaixo, sem pausa. O descanso começa somente depois do último.'
    : exercise?.instructions?.trim();

  return (
    <Template type={mode} pageName={training?.name || 'Treino ativo'} workoutProgress={workoutProgress}>
      <Stack
        spacing={2}
        useFlexGap
        sx={{ width: '100%', maxWidth: 680, mx: 'auto', flex: 1, pb: { xs: exercise && !loading ? 10 : 0, md: 0 } }}
      >
        {!online && <Alert severity="warning">Sem conexão. Registrar séries e concluir o treino permanecem bloqueados até a reconexão.</Alert>}
        {error && <Alert severity="error">{error}</Alert>}
        {loading ? (
          <Box role="status" aria-label="Carregando exercício">
            <Skeleton variant="text" width="65%" height={55} />
            <Skeleton variant="rounded" height={160} sx={{ mt: 2 }} />
          </Box>
        ) : exercise ? (
          <>
            <Box component="section" aria-labelledby="active-exercise-title">
              <Typography
                id="active-exercise-title"
                component="h2"
                variant="h2"
                sx={{ fontSize: { xs: '2.25rem', sm: '3rem' }, lineHeight: 1.08, overflowWrap: 'anywhere', textWrap: 'balance' }}
              >
                {combination ? 'Série combinada' : exercise.name}
              </Typography>
              <Box sx={{ mt: 0.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', columnGap: 1 }}>
                <Box sx={{ py: 0.5 }}>
                  <Typography fontWeight={750} aria-live="polite" color={allSeriesDone ? 'success.main' : 'text.primary'}>
                    {seriesLabel}
                  </Typography>
                  {!combination && !!exercise.repetitions && (
                    <Typography variant="body2" color="text.secondary">
                      {exercise.repetitions} {exercise.repetitions === 1 ? 'repetição' : 'repetições'} por série
                    </Typography>
                  )}
                </Box>
                <Button
                  startIcon={<FormatListNumbered fontSize="small" />}
                  aria-haspopup="dialog"
                  onClick={() => setExercisesOpen(true)}
                  sx={{ color: 'text.secondary', px: 1, ml: 'auto' }}
                >
                  Exercícios · {workoutSummary.completedExercises}/{workoutSummary.totalExercises}
                </Button>
              </Box>
              {totalSeries > 0 && (
                totalSeries <= 10 ? (
                  <Box
                    role="progressbar"
                    aria-label="Séries concluídas nesta etapa"
                    aria-valuemin={0}
                    aria-valuemax={totalSeries}
                    aria-valuenow={Math.min(completedSeries, totalSeries)}
                    sx={{ display: 'grid', gridTemplateColumns: `repeat(${totalSeries}, minmax(0, 1fr))`, gap: 0.5, mt: 0.5 }}
                  >
                    {Array.from({ length: totalSeries }, (_, index) => (
                      <Box
                        key={index}
                        sx={{ height: 5, borderRadius: 1, bgcolor: index < completedSeries ? 'success.main' : index === completedSeries ? 'primary.main' : 'divider' }}
                      />
                    ))}
                  </Box>
                ) : (
                  <LinearProgress
                    variant="determinate"
                    aria-label="Séries concluídas nesta etapa"
                    value={Math.min(100, 100 * completedSeries / totalSeries)}
                    sx={{ mt: 0.5, height: 5, borderRadius: 1, bgcolor: 'divider' }}
                  />
                )
              )}
              {mode === 'STUDENT' && showWorkoutTimer && progress?.training_id === trainingId && Number.isFinite(workoutStartedAt) && (
                <Box sx={{ mt: 1.5 }}><WorkoutElapsedTime startedAt={workoutStartedAt} /></Box>
              )}
            </Box>

            {!allSeriesDone && instructions && (
              <Stack direction="row" spacing={1} alignItems="flex-start" sx={{ px: 0.5 }}>
                <InfoOutlined fontSize="small" sx={{ color: 'text.secondary', mt: 0.25 }} />
                <Typography sx={{ overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>{instructions}</Typography>
              </Stack>
            )}

            <Box
              sx={{
                display: 'flex', flexDirection: 'column', flex: { xs: allSeriesDone ? 'initial' : 1, md: 'initial' },
                justifyContent: 'center',
              }}
            >
              {allSeriesDone ? (
                nextPendingExercise && (
                  <Paper sx={{ p: 2, border: '1px solid', borderColor: 'divider', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" color="text.secondary">Próximo exercício pendente</Typography>
                      <Typography variant="h4" component="h3" sx={{ mt: 0.25, overflowWrap: 'anywhere' }}>
                        {nextPendingExercise.name}
                      </Typography>
                    </Box>
                    <ArrowForward color="action" />
                  </Paper>
                )
              ) : combination ? (
                <Stack spacing={1.5}>
                  {showRest && (
                    <Paper sx={{ border: '1px solid', borderColor: 'divider', overflow: 'hidden' }}>
                      <RestCountdown label="Descanso após o último" duration={restDuration} seconds={restTimer.seconds} onAdjust={restTimer.adjustRest} />
                    </Paper>
                  )}
                  {activeExercises.map((item, itemIndex) => (
                    <Paper
                      key={item.id}
                      component="section"
                      aria-labelledby={`combination-exercise-${item.id}`}
                      sx={{ p: 2, border: '1px solid', borderColor: 'divider' }}
                    >
                      <Stack direction="row" spacing={1.5} alignItems="baseline">
                        <Typography aria-hidden="true" fontWeight={750} color="text.secondary">{itemIndex + 1}.</Typography>
                        <Typography id={`combination-exercise-${item.id}`} component="h3" variant="h4" sx={{ overflowWrap: 'anywhere' }}>
                          {item.name}
                        </Typography>
                      </Stack>
                      {!!item.repetitions && (
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                          {item.repetitions} {item.repetitions === 1 ? 'repetição' : 'repetições'} por série
                        </Typography>
                      )}
                      {item.instructions?.trim() && (
                        <Typography sx={{ mt: 0.5, overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>{item.instructions}</Typography>
                      )}
                      <Box sx={{ mt: 1.5 }}>
                        <SeriesLoadInput
                          exerciseName={item.name}
                          value={seriesLoads[item.id] || '0'}
                          hint={item.load_progression === true ? 'Progressão de carga' : undefined}
                          disabled={savingSeries}
                          onChange={(value) => updateSeriesLoad(item.id, value)}
                          onAdjust={(amount) => adjustLoad(item.id, amount)}
                        />
                      </Box>
                    </Paper>
                  ))}
                </Stack>
              ) : (
                <Paper sx={{
                  display: 'grid',
                  gridTemplateColumns: showRest ? { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 3fr) minmax(0, 2fr)' } : 'minmax(0, 1fr)',
                  border: '1px solid', borderColor: 'divider', overflow: 'hidden',
                }}>
                  <Box sx={{ p: 2 }}>
                    <SeriesLoadInput
                      value={seriesLoads[exercise.id] || '0'}
                      hint={[
                        exercise.load_progression === true && 'Progressão de carga',
                        progress?.last_loads?.[exercise.id] !== undefined && completedSeries === 0 && 'Última carga registrada, ajuste se necessário',
                      ].filter(Boolean).join(' · ')}
                      disabled={savingSeries}
                      onChange={(value) => updateSeriesLoad(exercise.id, value)}
                      onAdjust={(amount) => adjustLoad(exercise.id, amount)}
                    />
                  </Box>
                  {showRest && (
                    <Box sx={{ display: 'grid', borderStyle: 'solid', borderColor: 'divider', borderWidth: { xs: '1px 0 0', sm: '0 0 0 1px' } }}>
                      <RestCountdown duration={restDuration} seconds={restTimer.seconds} onAdjust={restTimer.adjustRest} />
                    </Box>
                  )}
                </Paper>
              )}

              {activeExercises.map(item => item.video && <VideoCard key={item.id} url={item.video} title={item.name} collapsible />)}
            </Box>
            <Box sx={{
              position: { xs: 'fixed', md: 'static' },
              insetInline: { xs: 0, md: 'auto' },
              bottom: { xs: 'calc(var(--app-bottom-nav) + var(--app-safe-bottom))', md: 'auto' },
              zIndex: { xs: (theme) => theme.zIndex.appBar + 1, md: 'auto' },
              px: { xs: 'max(16px, env(safe-area-inset-left), env(safe-area-inset-right))', md: 0 },
              py: { xs: 1, md: 0 },
              bgcolor: { xs: 'background.paper', md: 'transparent' },
              borderTopWidth: { xs: '1px', md: 0 },
              borderTopStyle: 'solid',
              borderColor: 'divider',
            }}>
              <Stack direction="row" alignItems="center" justifyContent="flex-end" spacing={1} sx={{ maxWidth: 680, mx: 'auto' }}>
                {!allSeriesDone && (
                  <Button
                    variant="text"
                    startIcon={<SkipNext fontSize="small" />}
                    disabled={savingSeries}
                    onClick={skipExercise}
                    sx={{ color: 'text.secondary', px: 1, whiteSpace: 'nowrap' }}
                  >
                    Pular por agora
                  </Button>
                )}
                <Button
                  variant="contained"
                  size="large"
                  disabled={savingSeries || (!allSeriesDone && !online)}
                  onClick={allSeriesDone ? continueWorkout : completeSeries}
                  sx={{ minHeight: 56, minWidth: { xs: 0, md: 240 }, flex: { xs: 1, md: 'initial' }, px: 1.5, py: 0.75, fontSize: (theme) => theme.typography.h5.fontSize, lineHeight: 1.2 }}
                >
                  {savingSeries ? 'Registrando série…' : allSeriesDone ? (nextPendingExercise ? 'Próxima etapa pendente' : 'Finalizar treino') : combination ? 'Concluir série combinada' : 'Concluir série'}
                </Button>
              </Stack>
            </Box>
          </>
        ) : !error && <Alert severity="error">Exercício não encontrado neste treino.</Alert>}
      </Stack>

      <WorkoutExerciseNavigator
        open={exercisesOpen}
        exercises={exercises}
        groups={groups}
        progress={progress}
        currentExerciseId={exerciseId}
        onClose={() => setExercisesOpen(false)}
        onSelect={(selected) => {
          setExercisesOpen(false);
          navigate(routes.exercise(selected.id));
        }}
        onFinish={openFinish}
      />

      <Dialog open={finishOpen} onClose={() => !finishing && setFinishOpen(false)} fullWidth maxWidth="sm" aria-labelledby="finish-title">
        <DialogTitle id="finish-title">{hasRecordedSeries ? 'Como foi o treino?' : 'Encerrar sem séries registradas?'}</DialogTitle>
        <DialogContent>
          <Stack spacing={3} sx={{ pt: 1 }}>
            {!hasRecordedSeries ? (
              <Alert severity="warning">
                {personal
                  ? 'Nenhuma série foi registrada. Você ainda pode salvar uma anotação sobre a execução.'
                  : 'Essa sessão não conta na atividade da semana. Você ainda pode deixar um comentário.'}
              </Alert>
            ) : workoutSummary.pendingExercises > 0 ? (
              <Alert severity="warning">
                Você concluiu {workoutSummary.completedSeries} de {workoutSummary.totalSeries} séries em {workoutSummary.completedExercises} de {workoutSummary.totalExercises} exercícios. O que ficou pendente será registrado como não realizado nesta execução.
              </Alert>
            ) : (
              <Alert severity="success">Todos os exercícios e séries foram concluídos.</Alert>
            )}
            {hasRecordedSeries && <Typography color="text.secondary">
              As cargas informadas em cada série serão mantidas no histórico desta execução para acompanhar sua evolução.
            </Typography>}
            <FormControl>
              <FormLabel id="intensity-label">Intensidade percebida</FormLabel>
              <RadioGroup aria-labelledby="intensity-label" value={status} onChange={(event) => setStatus(event.target.value as FinishStatus)}>
                {statuses.map((item) => <FormControlLabel key={item.value} value={item.value} control={<Radio />} label={item.label} />)}
              </RadioGroup>
            </FormControl>
            <TextField label={personal ? 'Anotações da execução (opcional)' : 'Feedback para seu personal (opcional)'} multiline minRows={3} value={feedback} onChange={(event) => setFeedback(event.target.value)} inputProps={{ maxLength: 500 }} />
            {!online && <Alert severity="warning">Reconecte-se para enviar a conclusão.</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button startIcon={<Close />} onClick={() => setFinishOpen(false)} disabled={finishing}>Voltar</Button>
          <Button variant="contained" onClick={finish} disabled={finishing || !online}>
            {finishing ? 'Enviando…' : hasRecordedSeries ? 'Concluir treino' : 'Encerrar sessão'}
          </Button>
        </DialogActions>
      </Dialog>
    </Template>
  );
}
