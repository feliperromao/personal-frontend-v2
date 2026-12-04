import { useEffect, useState } from 'react';
import { ArrowBack, Replay } from '@mui/icons-material';
import { Alert, Box, Button, Paper, Skeleton, Stack, Typography } from '@mui/material';
import { isAxiosError } from 'axios';
import { Link } from 'react-router-dom';
import Template from '../../components/Template';
import { anamnesisSections, type StudentAnamnesis } from '../../domain/studentAnamnesis';
import { usePwa } from '../../platform/PwaContext';
import api from '../@shared/api';

type ViewState =
  | { status: 'loading' | 'denied' | 'offline' | 'error' }
  | { status: 'ready'; sheet: StudentAnamnesis | null };

const dateFormat = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });

export default function StudentAnamnesisPage() {
  const { online } = usePwa();
  const [state, setState] = useState<ViewState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!online) {
      setState({ status: 'offline' });
      return;
    }

    let controller: AbortController | undefined;
    const load = () => {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      setState({ status: 'loading' });
      api.get<{ data: StudentAnamnesis | null }>('/students/me/anamnesis', { signal: request.signal })
        .then(({ data }) => {
          if (!request.signal.aborted) setState({ status: 'ready', sheet: data.data });
        })
        .catch((error: unknown) => {
          if (request.signal.aborted) return;
          setState({ status: isAxiosError(error) && error.response?.status === 403 ? 'denied' : 'error' });
        });
    };

    load();
    window.addEventListener('focus', load);
    return () => {
      controller?.abort();
      window.removeEventListener('focus', load);
    };
  }, [attempt, online]);

  const sheet = state.status === 'ready' ? state.sheet : null;

  return (
    <Template pageName="Anamnese" type="STUDENT" studentAnamnesisAccess={state.status === 'ready'}>
      <Stack spacing={2.5} sx={{ maxWidth: 820 }}>
        {state.status === 'loading' && (
          <Stack spacing={2} role="status" aria-label="Carregando anamnese">
            <Skeleton variant="rounded" width="45%" height={40} />
            <Skeleton variant="rounded" height={160} />
          </Stack>
        )}
        {state.status === 'denied' && (
          <Stack spacing={2} alignItems="flex-start">
            <Alert severity="info">Seu personal ainda não liberou o acesso à anamnese.</Alert>
            <Button component={Link} to="/my-workouts" startIcon={<ArrowBack />}>Voltar aos treinos</Button>
          </Stack>
        )}
        {state.status === 'offline' && <Alert severity="info">Conecte-se à internet para consultar sua anamnese.</Alert>}
        {state.status === 'error' && (
          <Alert severity="error" action={<Button color="inherit" startIcon={<Replay />} onClick={() => setAttempt((value) => value + 1)}>Tentar novamente</Button>}>
            Não foi possível carregar sua anamnese.
          </Alert>
        )}
        {state.status === 'ready' && !sheet && (
          <Paper sx={{ p: { xs: 2.5, sm: 3 } }}>
            <Typography component="h2" variant="h4">Sua ficha ainda não foi preenchida</Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5 }}>As informações aparecem aqui depois que seu personal preencher a ficha.</Typography>
          </Paper>
        )}
        {sheet && (
          <>
            <Box>
              <Typography component="h2" variant="h2">Minha anamnese</Typography>
              <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>
                Atualizada em <time dateTime={sheet.updated_at}>{dateFormat.format(new Date(sheet.updated_at))}</time>
              </Typography>
            </Box>
            <Paper sx={{ p: { xs: 2.5, sm: 3.5 } }}>
              <Stack spacing={3} divider={<Box sx={{ borderBottom: 1, borderColor: 'divider' }} />}>
                {anamnesisSections.map(({ title, fields }) => {
                  const answered = fields.filter(({ name }) => Boolean(sheet[name]));
                  if (!answered.length) return null;
                  return (
                    <Box component="section" key={title}>
                      <Typography component="h3" variant="h4">{title}</Typography>
                      <Box component="dl" sx={{ display: 'grid', gap: 2, m: 0, mt: 1.5 }}>
                        {answered.map(({ name, label }) => (
                          <Box key={name}>
                            <Typography component="dt" variant="body2" fontWeight={700}>{label}</Typography>
                            <Typography component="dd" sx={{ m: 0, mt: 0.25, maxWidth: '70ch', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                              {sheet[name]}
                            </Typography>
                          </Box>
                        ))}
                      </Box>
                    </Box>
                  );
                })}
              </Stack>
            </Paper>
          </>
        )}
      </Stack>
    </Template>
  );
}
