import { useEffect, useRef, useState } from 'react';
import { Add, ArrowBack, ChevronRight, EditOutlined, Replay } from '@mui/icons-material';
import { Alert, Box, Button, Chip, Divider, Skeleton, Stack, Typography } from '@mui/material';
import Modal from '../../components/Modal';
import type { Training, TrainingInput } from '../../domain/types';
import api from '../@shared/api';
import TrainingForm from '../Trainings/TrainingForm';
import StudentTrainingDetails from './StudentTrainingDetails';

interface ShowTrainingsProps {
  studentId: string;
  studentName: string;
  handleClose: () => void;
}

type SavedTraining = Training & { id: string };

export default function ShowTrainings({ studentId, studentName, handleClose }: ShowTrainingsProps) {
  const [trainings, setTrainings] = useState<SavedTraining[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [detailId, setDetailId] = useState<string>();
  const [editor, setEditor] = useState<{ training?: SavedTraining }>();
  const [notice, setNotice] = useState('');
  const lastViewedId = useRef<string>();
  const backButton = useRef<HTMLButtonElement>(null);
  const lastViewedButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const request = new AbortController();
    setStatus('loading');
    api.get<SavedTraining[]>(`/trainings/student/${studentId}`, { signal: request.signal })
      .then(({ data }) => {
        if (request.signal.aborted) return;
        setTrainings(data);
        setStatus('ready');
      })
      .catch(() => {
        if (!request.signal.aborted) setStatus('error');
      });
    return () => request.abort();
  }, [attempt, studentId]);

  useEffect(() => {
    if (detailId) backButton.current?.focus();
    else lastViewedButton.current?.focus();
  }, [detailId]);

  const openEditor = (training?: SavedTraining) => {
    setNotice('');
    setEditor({ training });
  };

  const submit = async (values: TrainingInput) => {
    const id = editor?.training?.id;
    const payload = { ...values, student_id: studentId };
    const saved = id
      ? (await api.put<SavedTraining>(`/trainings/${id}`, payload)).data
      : (await api.post<{ data: SavedTraining }>('/trainings', payload)).data.data;

    setTrainings((current) => id ? current.map((training) => training.id === id ? saved : training) : [saved, ...current]);
    setEditor(undefined);
    setNotice(id ? 'Treino atualizado com sucesso.' : 'Treino criado com sucesso.');
  };

  const detail = trainings.find((training) => training.id === detailId);

  return (
    <>
      <Modal open title={`Treinos de ${studentName}`} handleClose={handleClose} closeLabel="Fechar" maxWidth="sm">
        {notice && <Alert severity="success" role="status" sx={{ mb: 2 }}>{notice}</Alert>}
        {detail ? (
          <Stack spacing={2}>
            <Stack direction="row" flexWrap="wrap" justifyContent="space-between" gap={1}>
              <Button ref={backButton} type="button" startIcon={<ArrowBack />} onClick={() => setDetailId(undefined)} sx={{ px: { xs: 1, sm: 2.25 } }}>
                Voltar aos treinos
              </Button>
              <Button type="button" variant="outlined" startIcon={<EditOutlined />} onClick={() => openEditor(detail)}>Editar treino</Button>
            </Stack>
            <StudentTrainingDetails training={detail} />
          </Stack>
        ) : (
          <Stack spacing={2}>
            <Button
              type="button"
              variant="contained"
              startIcon={<Add />}
              disabled={status === 'loading'}
              onClick={() => openEditor()}
              sx={{ alignSelf: { xs: 'stretch', sm: 'flex-end' } }}
            >
              Adicionar treino
            </Button>

            {status === 'loading' && (
              <Stack spacing={1} role="status" aria-label="Carregando treinos">
                <Skeleton variant="rounded" height={76} />
                <Skeleton variant="rounded" height={76} />
              </Stack>
            )}
            {status === 'error' && (
              <Alert severity="error">
                Não foi possível carregar os treinos.
                <Box><Button type="button" color="inherit" startIcon={<Replay />} onClick={() => setAttempt((current) => current + 1)}>Tentar novamente</Button></Box>
              </Alert>
            )}
            {status === 'ready' && !trainings.length && (
              <Box sx={{ py: 2 }}>
                <Typography component="h3" variant="h5">Nenhum treino cadastrado</Typography>
                <Typography color="text.secondary">Adicione a primeira ficha de treino deste aluno.</Typography>
              </Box>
            )}
            {status !== 'loading' && trainings.length > 0 && (
              <Stack component="ul" divider={<Divider component="li" role="presentation" />} sx={{ listStyle: 'none', m: 0, p: 0, borderBlock: 1, borderColor: 'divider' }}>
                {trainings.map((training) => {
                  const count = training.exercises?.length ?? 0;
                  return (
                    <Box
                      component="li"
                      key={training.id}
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) auto' },
                        alignItems: 'center',
                        gap: 1,
                        py: 1.5,
                      }}
                    >
                      <Box minWidth={0}>
                        <Typography component="h3" variant="h5" sx={{ overflowWrap: 'anywhere' }}>{training.name}</Typography>
                        {training.description && <Typography color="text.secondary" noWrap>{training.description}</Typography>}
                        <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1} sx={{ mt: 0.5 }}>
                          <Typography variant="body2" color="text.secondary">{count} {count === 1 ? 'exercício' : 'exercícios'}</Typography>
                          <Chip size="small" color={training.show_to_student ? 'success' : 'default'} label={training.show_to_student ? 'Publicado' : 'Rascunho'} />
                        </Stack>
                      </Box>
                      <Stack direction="row" justifyContent="flex-end" flexWrap="wrap">
                        <Button
                          ref={lastViewedId.current === training.id ? lastViewedButton : undefined}
                          type="button"
                          endIcon={<ChevronRight />}
                          aria-label={`Ver detalhes de ${training.name}`}
                          onClick={() => { lastViewedId.current = training.id; setDetailId(training.id); }}
                        >
                          Ver detalhes
                        </Button>
                        <Button type="button" startIcon={<EditOutlined />} aria-label={`Editar ${training.name}`} onClick={() => openEditor(training)}>
                          Editar
                        </Button>
                      </Stack>
                    </Box>
                  );
                })}
              </Stack>
            )}
          </Stack>
        )}
      </Modal>
      {editor && (
        <TrainingForm
          isOpen
          training={editor.training}
          assignedStudent={{ value: studentId, label: studentName }}
          onSubmit={submit}
          handleClose={() => setEditor(undefined)}
        />
      )}
    </>
  );
}
