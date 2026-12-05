import { OpenInNew } from '@mui/icons-material';
import { Box, Button, Chip, Stack, Typography } from '@mui/material';
import type { Training } from '../../domain/types';
import { getWorkoutBlocks } from '../../domain/workoutBlocks';
import { resolveVideoSource } from '../StudentWorkouts/VideoCard';

export default function StudentTrainingDetails({ training }: { training: Training }) {
  const blocks = getWorkoutBlocks(training.exercises, training.exercise_groups);

  return (
    <Stack spacing={3}>
      <Box>
        <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1}>
          <Typography component="h3" variant="h4" sx={{ overflowWrap: 'anywhere' }}>{training.name}</Typography>
          <Chip size="small" color={training.show_to_student ? 'success' : 'default'} label={training.show_to_student ? 'Publicado' : 'Rascunho'} />
        </Stack>
        {training.description?.trim() && (
          <Typography color="text.secondary" sx={{ mt: 1, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{training.description}</Typography>
        )}
      </Box>

      <Box>
        <Typography component="h4" variant="h5">Sequência de exercícios</Typography>
        {!blocks.length && <Typography color="text.secondary" sx={{ mt: 1 }}>Este treino ainda não tem exercícios.</Typography>}
        {blocks.length > 0 && (
          <Box component="ol" sx={{ m: 0, mt: 1, pl: 3, '& > li::marker': { color: 'text.secondary', fontWeight: 700 } }}>
            {blocks.map((block) => (
              <Box component="li" key={block.id} sx={{ pl: 0.75, py: 1.25, borderTop: 1, borderColor: 'divider' }}>
                {block.isCombination && (
                  <Box sx={{ mb: 1 }}>
                    <Typography fontWeight={750}>Série combinada</Typography>
                    <Typography variant="body2" color="text.secondary">{block.series} {block.series === 1 ? 'série' : 'séries'} · {block.rest} s de descanso ao final</Typography>
                  </Box>
                )}
                <Stack spacing={1}>
                  {block.exercises.map((exercise) => {
                    const video = exercise.video ? resolveVideoSource(exercise.video) : undefined;
                    const prescription = [
                      !block.isCombination && `${block.series} ${block.series === 1 ? 'série' : 'séries'}`,
                      exercise.repetitions != null && `${exercise.repetitions} ${exercise.repetitions === 1 ? 'repetição' : 'repetições'}`,
                      !block.isCombination && `${block.rest} s de descanso`,
                    ].filter(Boolean).join(' · ');
                    return (
                      <Box key={exercise.id}>
                        <Typography fontWeight={750} sx={{ overflowWrap: 'anywhere' }}>{exercise.name}</Typography>
                        {prescription && <Typography variant="body2" color="text.secondary">{prescription}</Typography>}
                        {exercise.instructions?.trim() && (
                          <Typography variant="body2" sx={{ mt: 0.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{exercise.instructions}</Typography>
                        )}
                        {video && video.kind !== 'unavailable' && (
                          <Button component="a" href={video.originalUrl} target="_blank" rel="noopener noreferrer" endIcon={<OpenInNew />} aria-label={`Abrir vídeo de ${exercise.name} em nova aba`} sx={{ px: 0 }}>
                            Ver vídeo
                          </Button>
                        )}
                      </Box>
                    );
                  })}
                </Stack>
              </Box>
            ))}
          </Box>
        )}
      </Box>
    </Stack>
  );
}
