import { useCallback, useEffect, useState } from 'react';
import { Add, DeleteOutline, EditOutlined, LinkOutlined, Replay, SwitchAccessShortcutAdd } from '@mui/icons-material';
import { Alert, Box, Button, Chip, IconButton, Paper, Skeleton, Stack, Typography, useMediaQuery, useTheme } from '@mui/material';
import { DataGrid, GridActionsCellItem, GridColDef } from '@mui/x-data-grid';
import { Link } from 'react-router-dom';
import DeleteDialog from '../../../components/DeleteDialog';
import AccessLinkDialog from '../../../components/AccessLinkDialog';
import { handleOpenNotification, SNACKBAR_TYPES } from '../../../components/MySnackbar';
import Template from '../../../components/Template';
import ItemsMenu from '../../../components/table/ItemsMenu';
import { activePlanTrial, formatTrialExpiry } from '../../../domain/planTrial';
import { PersonalAccount, PersonalAccountInput, SubscriptionPlan } from '../../../domain/types';
import get_erros_message from '../../../erros/get_erros_message';
import { tokens } from '../../../theme';
import api from '../../@shared/api';
import PersonalForm from './PersonalForm';
import TrialForm from './TrialForm';

const URL = '/personals';

function AccessStatus({ personal }: { personal: PersonalAccount }) {
  if (personal.blocked) return <Chip size="small" label="Bloqueado" />;
  const trial = activePlanTrial(personal.subscription_trial);
  if (trial) return <Chip size="small" color="info" label={`Teste até ${formatTrialExpiry(trial.expires_at)}`} />;
  if (!personal.subscription_id && personal.subscription_trial) return <Chip size="small" color="warning" label="Teste expirado" />;
  if (!personal.subscription_id && personal.pending_subscription_id) return <Chip size="small" color="warning" label="Pagamento pendente" />;
  return <Chip size="small" color="success" label="Ativo" />;
}

export default function AdminPersonals() {
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down('md'));
  const [personals, setPersonals] = useState<PersonalAccount[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PersonalAccount>();
  const [trialPersonal, setTrialPersonal] = useState<PersonalAccount>();
  const [accessPersonal, setAccessPersonal] = useState<PersonalAccount>();
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const fetchPersonals = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [personalsResponse, subscriptionsResponse] = await Promise.all([
        api.get<PersonalAccount[]>(URL),
        api.get<SubscriptionPlan[]>('/subscriptions'),
      ]);
      setPersonals(personalsResponse.data);
      setSubscriptions(subscriptionsResponse.data);
    } catch {
      setError('Não foi possível carregar os personals. Verifique a conexão e tente novamente.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchPersonals(); }, [fetchPersonals]);

  const openCreate = () => {
    if (subscriptions.length === 0) return;
    setEditing(undefined);
    setFormOpen(true);
  };

  const planName = (subscriptionId: string | null) => subscriptions.find((plan) => plan.id === subscriptionId)?.name || 'Sem plano';
  const planLabel = (personal: PersonalAccount) => {
    const trial = activePlanTrial(personal.subscription_trial);
    if (trial) return planName(trial.subscription_id);
    return personal.pending_subscription_id
      ? `${planName(personal.pending_subscription_id)} (pagamento pendente)`
      : planName(personal.subscription_id);
  };

  const trialPlans = (personal: PersonalAccount) => subscriptions.filter((plan) => plan.id !== personal.subscription_id);

  const openEdit = (personal: PersonalAccount) => {
    setEditing(personal);
    setFormOpen(true);
  };

  const submit = async (values: PersonalAccountInput) => {
    try {
      if (editing) await api.put(`${URL}/${editing.id}`, values);
      else {
        const { data } = await api.post<{ data: PersonalAccount }>(URL, values);
        if (!data.data.blocked) setAccessPersonal(data.data);
      }
      handleOpenNotification(editing ? 'Personal atualizado com sucesso.' : 'Personal cadastrado com sucesso.', SNACKBAR_TYPES.success);
      setFormOpen(false);
      setEditing(undefined);
      await fetchPersonals();
    } catch (requestError: any) {
      const details = get_erros_message(requestError?.response?.data?.message || 'Tente novamente.');
      handleOpenNotification(`Não foi possível salvar o personal. ${details}`, SNACKBAR_TYPES.error);
      throw requestError;
    }
  };

  const confirmDelete = async (confirmed: boolean) => {
    if (confirmed && deleteId) {
      try {
        await api.delete(`${URL}/${deleteId}`);
        handleOpenNotification('Personal excluído com sucesso.', SNACKBAR_TYPES.success);
        await fetchPersonals();
      } catch (requestError: any) {
        const details = get_erros_message(requestError?.response?.data?.message || 'Tente novamente.');
        handleOpenNotification(`Não foi possível excluir o personal. ${details}`, SNACKBAR_TYPES.error);
      }
    }
    setDeleteId(null);
  };

  const trialGranted = (personal: PersonalAccount) => {
    setPersonals((current) => current.map((item) => item.id === personal.id ? personal : item));
    setTrialPersonal(undefined);
    handleOpenNotification('Teste liberado com sucesso.', SNACKBAR_TYPES.success);
  };

  const columns: GridColDef[] = [
    { field: 'name', headerName: 'Nome', flex: 1, minWidth: 200 },
    { field: 'email', headerName: 'E-mail', flex: 1, minWidth: 220 },
    { field: 'phone', headerName: 'Celular', width: 160, valueGetter: (value) => value || '—' },
    { field: 'subscription_id', headerName: 'Plano', minWidth: 210, flex: 1, valueGetter: (_, row: PersonalAccount) => planLabel(row) },
    {
      field: 'blocked', headerName: 'Acesso', width: 165, renderCell: ({ row }) => (
        <AccessStatus personal={row} />
      ),
    },
    {
      field: 'actions', type: 'actions', headerName: 'Ações', width: 150, getActions: ({ id }) => {
        const personal = personals.find((item) => item.id === id);
        if (!personal) return [];
        const actions = [];
        if (!personal.blocked) actions.push(<GridActionsCellItem key="access" icon={<LinkOutlined />} label={`Link de acesso de ${personal.name}`} onClick={() => setAccessPersonal(personal)} />);
        if (trialPlans(personal).length > 0) actions.push(
          <GridActionsCellItem
            key="trial"
            icon={<SwitchAccessShortcutAdd />}
            color="primary"
            label={`Liberar teste para ${personal.name}`}
            title="Liberar teste"
            onClick={() => setTrialPersonal(personal)}
          />,
        );
        actions.push(<ItemsMenu key="menu" rowId={id} handleEdit={() => openEdit(personal)} handleDelete={() => setDeleteId(personal.id)} />);
        return actions;
      },
    },
  ];

  return (
    <Template pageName="Administração" type="ADMIN">
      <Stack spacing={3}>
        <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'end' }} justifyContent="space-between" gap={2}>
          <Box>
            <Typography component="h2" variant="h2">Personals</Typography>
            <Typography color="text.secondary" sx={{ mt: 1, maxWidth: '68ch' }}>
              Associe cada personal a um plano para aplicar os limites de alunos, exercícios e treinos.
            </Typography>
          </Box>
          <Button variant="contained" startIcon={<Add />} onClick={openCreate} disabled={!loading && subscriptions.length === 0}>Cadastrar personal</Button>
        </Stack>

        {error && <Alert severity="error" action={<Button color="inherit" startIcon={<Replay />} onClick={fetchPersonals}>Tentar novamente</Button>}>{error}</Alert>}
        {!loading && !error && subscriptions.length === 0 && (
          <Alert severity="warning" action={<Button color="inherit" component={Link} to="/admin/subscriptions">Criar plano</Button>}>
            Crie ao menos um plano de assinatura antes de cadastrar um personal.
          </Alert>
        )}

        {mobile ? (
          <Stack spacing={1.5}>
            {loading && [1, 2, 3].map((item) => <Skeleton key={item} variant="rounded" height={156} />)}
            {!loading && personals.map((personal) => (
              <Paper key={personal.id} sx={{ p: 2.25, border: `1px solid ${tokens.color.line}` }}>
                <Stack direction="row" alignItems="start" justifyContent="space-between" gap={1}>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography component="h3" variant="h5">{personal.name}</Typography>
                    <Typography color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{personal.email}</Typography>
                  </Box>
                  <AccessStatus personal={personal} />
                </Stack>
                <Typography variant="body2" sx={{ mt: 1.5 }}>{personal.phone || 'Celular não informado'}</Typography>
                <Typography variant="body2" color="text.secondary">{planLabel(personal)}</Typography>
                <Stack direction="row" justifyContent="flex-end" alignItems="center" gap={0.5} sx={{ mt: 1 }}>
                  {trialPlans(personal).length > 0 && (
                    <Button
                      aria-label={`Liberar teste para ${personal.name}`}
                      color="primary"
                      startIcon={<SwitchAccessShortcutAdd />}
                      onClick={() => setTrialPersonal(personal)}
                      sx={{ mr: 'auto' }}
                    >
                      Liberar teste
                    </Button>
                  )}
                  <IconButton aria-label={`Link de acesso de ${personal.name}`} disabled={personal.blocked} onClick={() => setAccessPersonal(personal)}><LinkOutlined /></IconButton>
                  <IconButton aria-label={`Editar ${personal.name}`} onClick={() => openEdit(personal)}><EditOutlined /></IconButton>
                  <IconButton aria-label={`Excluir ${personal.name}`} color="error" onClick={() => setDeleteId(personal.id)}><DeleteOutline /></IconButton>
                </Stack>
              </Paper>
            ))}
            {!loading && personals.length === 0 && !error && (
              <Paper sx={{ p: 3, border: `1px solid ${tokens.color.line}` }}>
                <Typography variant="h5">Nenhum personal cadastrado</Typography>
                <Typography color="text.secondary" sx={{ mt: 0.5 }}>Cadastre o primeiro personal para liberar o acesso à plataforma.</Typography>
                {subscriptions.length > 0
                  ? <Button startIcon={<Add />} onClick={openCreate} sx={{ mt: 2 }}>Cadastrar personal</Button>
                  : <Button component={Link} to="/admin/subscriptions" sx={{ mt: 2 }}>Criar plano de assinatura</Button>}
              </Paper>
            )}
          </Stack>
        ) : (
          <Paper sx={{ height: 620, border: `1px solid ${tokens.color.line}` }}>
            <DataGrid rows={personals} columns={columns} loading={loading} disableRowSelectionOnClick hideFooterSelectedRowCount />
          </Paper>
        )}
      </Stack>

      <PersonalForm personal={editing} subscriptions={subscriptions} open={formOpen} onClose={() => { setFormOpen(false); setEditing(undefined); }} onSubmit={submit} />
      {accessPersonal && <AccessLinkDialog name={accessPersonal.name} endpoint={`${URL}/${accessPersonal.id}/access-link`} onClose={() => setAccessPersonal(undefined)} />}
      {trialPersonal && <TrialForm personal={trialPersonal} plans={trialPlans(trialPersonal)} onClose={() => setTrialPersonal(undefined)} onGranted={trialGranted} />}
      <DeleteDialog title="Excluir personal" isOpen={Boolean(deleteId)} handleCloseDeleteDialog={confirmDelete} />
    </Template>
  );
}
