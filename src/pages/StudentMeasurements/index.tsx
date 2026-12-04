import { useEffect, useState } from 'react';
import { ArrowBack, Replay } from '@mui/icons-material';
import { Alert, Box, Button, Paper, Skeleton, Stack, Typography } from '@mui/material';
import { isAxiosError } from 'axios';
import { Link } from 'react-router-dom';
import MeasurementEvolutionChart from '../../components/MeasurementEvolutionChart';
import MeasurementHistory from '../../components/MeasurementHistory';
import Template from '../../components/Template';
import type { MeasurementField, StudentMeasurement } from '../../domain/studentMeasurements';
import { usePwa } from '../../platform/PwaContext';
import api from '../@shared/api';

type ViewState =
  | { status: 'loading' | 'denied' | 'error' }
  | { status: 'ready'; history: StudentMeasurement[] };

export default function StudentMeasurementsPage() {
  const { online } = usePwa();
  const [state, setState] = useState<ViewState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [hiddenMeasurements, setHiddenMeasurements] = useState<MeasurementField[]>([]);

  useEffect(() => {
    if (!online) {
      setState({ status: 'loading' });
      return;
    }

    let activeRequest: AbortController | undefined;
    const refresh = () => {
      activeRequest?.abort();
      const request = new AbortController();
      activeRequest = request;
      setState({ status: 'loading' });
      api.get<{ data: StudentMeasurement[] }>('/students/me/measurements', { signal: request.signal })
        .then(({ data }) => {
          if (!request.signal.aborted) setState({ status: 'ready', history: data.data });
        })
        .catch((error: unknown) => {
          if (request.signal.aborted) return;
          setState({ status: isAxiosError(error) && error.response?.status === 403 ? 'denied' : 'error' });
        });
    };

    refresh();
    window.addEventListener('focus', refresh);
    return () => {
      activeRequest?.abort();
      window.removeEventListener('focus', refresh);
    };
  }, [attempt, online]);

  return (
    <Template pageName="Medidas" type="STUDENT" studentMeasurementsAccess={online && state.status === 'ready'}>
      <Stack spacing={2.5} sx={{ maxWidth: 900 }}>
        <Box>
          <Typography component="h2" variant="h2">Minhas medidas</Typography>
        </Box>
        {!online && <Alert severity="info">Conecte-se à internet para consultar suas medidas.</Alert>}
        {online && state.status === 'loading' && <Skeleton role="status" aria-label="Carregando medidas" variant="rounded" height={160} />}
        {online && state.status === 'denied' && (
          <Stack spacing={2} alignItems="flex-start">
            <Alert severity="info">Seu personal ainda não liberou o acesso às medidas.</Alert>
            <Button component={Link} to="/my-workouts" startIcon={<ArrowBack />}>Voltar aos treinos</Button>
          </Stack>
        )}
        {online && state.status === 'error' && (
          <Alert severity="error">
            Não foi possível carregar suas medidas.
            <Button color="inherit" startIcon={<Replay />} onClick={() => setAttempt((value) => value + 1)}>Tentar novamente</Button>
          </Alert>
        )}
        {online && state.status === 'ready' && (state.history.length ? (
          <>
            <MeasurementEvolutionChart history={state.history} hidden={hiddenMeasurements} onHiddenChange={setHiddenMeasurements} />
            <Box>
              <Typography component="h3" variant="h5" sx={{ mb: 1 }}>Histórico</Typography>
              <MeasurementHistory history={state.history} />
            </Box>
          </>
        ) : (
          <Paper sx={{ p: { xs: 2, sm: 3 }, border: 1, borderColor: 'divider' }}>
            <Typography component="h3" variant="h5">Nenhuma medida registrada</Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5 }}>O histórico aparecerá aqui quando seu personal registrar suas primeiras medidas.</Typography>
          </Paper>
        ))}
      </Stack>
    </Template>
  );
}
