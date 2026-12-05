import { useState } from 'react';
import { DeleteOutline, ExpandMore, HistoryOutlined } from '@mui/icons-material';
import { Box, Button, ButtonBase, Collapse, IconButton, Paper, Stack, Typography } from '@mui/material';
import { WorkoutExecution } from '../../domain/types';
import { tokens } from '../../theme';

const day = new Intl.DateTimeFormat('pt-BR', { day: '2-digit' });
const month = new Intl.DateTimeFormat('pt-BR', { month: 'short' });
const fullDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'short' });
const loadNumber = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const pageSize = 5;

const intensities = {
  LEVE: 'Leve',
  MODERADA: 'Moderada',
  INTENSA: 'Intensa',
  MUITO_INTENSA: 'Muito intensa',
};

function duration(start: string | null, end: Date) {
  if (!start) return null;
  const minutes = Math.round((end.getTime() - new Date(start).getTime()) / 60_000);
  if (!Number.isFinite(minutes) || minutes < 0) return null;
  if (minutes < 1) return 'Menos de 1 min';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return minutes % 60 ? `${hours} h ${minutes % 60} min` : `${hours} h`;
}

interface WorkoutHistoryProps {
  history: WorkoutExecution[];
  filtered: boolean;
  exerciseId: string;
  onRemove?: (workout: WorkoutExecution) => void;
}

export default function WorkoutHistory({ history, filtered, exerciseId, onRemove }: WorkoutHistoryProps) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [visible, setVisible] = useState(pageSize);

  return (
    <Paper component="section" variant="outlined" aria-labelledby="workout-history-title" sx={{ minWidth: 0 }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ px: { xs: 2, sm: 2.5 }, py: 2 }}>
        <Typography id="workout-history-title" component="h2" variant="h4">Histórico de treinos</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
          {history.length} {history.length === 1 ? 'sessão' : 'sessões'}
        </Typography>
      </Stack>
      {history.length === 0 ? (
        <Box sx={{ px: { xs: 2, sm: 2.5 }, py: 3, borderTop: 1, borderColor: 'divider' }}>
          <HistoryOutlined color="action" aria-hidden="true" />
          <Typography fontWeight={750}>{filtered ? 'Nenhuma sessão para estes filtros' : 'Nenhum treino registrado'}</Typography>
          <Typography color="text.secondary" variant="body2">
            {filtered ? 'Altere os filtros para consultar outras sessões.' : 'Os treinos finalizados aparecem aqui.'}
          </Typography>
        </Box>
      ) : (
        <Box component="ul" sx={{ p: 0, m: 0, listStyle: 'none' }}>
          {history.slice(0, visible).map((workout) => {
            const date = new Date(workout.executed_at);
            const elapsed = duration(workout.started_at, date);
            const open = expanded === workout.progress_id;
            const detailsId = `execution-${workout.progress_id}`;
            const exerciseDetails = exerciseId
              ? workout.exercises.filter((exercise) => exercise.id === exerciseId)
              : workout.exercises;

            return (
              <Box key={workout.progress_id} component="li" sx={{ borderTop: 1, borderColor: 'divider' }}>
                <Stack direction="row" alignItems="center" sx={{ pr: onRemove ? { xs: 0.75, sm: 1.25 } : 0 }}>
                  <ButtonBase
                    aria-controls={open ? detailsId : undefined}
                    aria-expanded={open}
                    aria-label={`${workout.training_name}, ${fullDate.format(date)}`}
                    onClick={() => setExpanded(open ? null : workout.progress_id)}
                    sx={{
                      flex: 1,
                      minWidth: 0,
                      justifyContent: 'flex-start',
                      textAlign: 'left',
                      gap: { xs: 1.25, sm: 1.75 },
                      px: { xs: 1.5, sm: 2 },
                      py: 1.25,
                      color: open ? 'primary.main' : 'text.primary',
                      '&:hover': { backgroundColor: 'action.hover' },
                      '&.Mui-focusVisible': { outline: `2px solid ${tokens.color.info}`, outlineOffset: -3 },
                    }}
                  >
                    <Box aria-hidden="true" sx={{
                      width: 45, flexShrink: 0, py: 0.75, textAlign: 'center', bgcolor: 'background.default',
                      borderRadius: 1, fontVariantNumeric: 'tabular-nums',
                    }}>
                      <Typography component="span" display="block" sx={{ fontSize: '1.35rem', lineHeight: 1, fontWeight: 800 }}>
                        {day.format(date)}
                      </Typography>
                      <Typography component="span" variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', fontWeight: 750 }}>
                        {month.format(date).replace('.', '')}
                      </Typography>
                    </Box>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography fontWeight={750} sx={{ overflowWrap: 'anywhere' }}>{workout.training_name}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {[elapsed, `${workout.completed_series} ${workout.completed_series === 1 ? 'série' : 'séries'}`].filter(Boolean).join(' · ')}
                      </Typography>
                    </Box>
                    <ExpandMore aria-hidden="true" sx={{ flexShrink: 0, transform: open ? 'rotate(180deg)' : undefined }} />
                  </ButtonBase>
                  {onRemove && (
                    <IconButton aria-label={`Remover execução de ${workout.training_name}, ${fullDate.format(date)}`} onClick={() => onRemove(workout)}
                      sx={{ width: 44, height: 44, '&:hover': { color: 'error.main' } }}>
                      <DeleteOutline fontSize="small" />
                    </IconButton>
                  )}
                </Stack>

                <Collapse in={open} unmountOnExit>
                  <Box id={detailsId} sx={{ pt: 1, pb: 2, px: { xs: 2, sm: 2.5 } }}>
                    <Typography component="time" dateTime={workout.executed_at} variant="body2" color="text.secondary">
                      {fullDate.format(date)}
                    </Typography>
                    {workout.finish_status && <Typography variant="body2">Intensidade · {intensities[workout.finish_status]}</Typography>}
                    {workout.finish_feedback && (
                      <Typography variant="body2" sx={{ mt: 1, overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>{workout.finish_feedback}</Typography>
                    )}
                    {exerciseDetails.length > 0 ? (
                      <Box component="ul" sx={{ p: 0, mb: 0, mt: 1.5, listStyle: 'none' }}>
                        {exerciseDetails.map((exercise) => (
                          <Box key={exercise.id} component="li" sx={{ borderTop: 1, borderColor: 'divider', py: 1 }}>
                            <Typography fontWeight={750}>{exercise.name}</Typography>
                            <Typography variant="body2" color="text.secondary">
                              {exercise.loads.length} de {exercise.planned_series} séries · cargas de {exercise.loads.map((load) => loadNumber.format(load)).join(' · ')} kg
                            </Typography>
                          </Box>
                        ))}
                      </Box>
                    ) : (
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Nenhuma série com carga registrada.</Typography>
                    )}
                  </Box>
                </Collapse>
              </Box>
            );
          })}
        </Box>
      )}
      {visible < history.length && (
        <Box sx={{ px: 2, py: 1, borderTop: 1, borderColor: 'divider' }}>
          <Button onClick={() => setVisible((count) => count + pageSize)}>Ver mais treinos</Button>
        </Box>
      )}
    </Paper>
  );
}
