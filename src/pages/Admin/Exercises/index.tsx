import { useCallback, useEffect, useState } from 'react';
import { Add, DeleteOutline, EditOutlined, Replay } from '@mui/icons-material';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, FormControlLabel, MenuItem, Paper, Skeleton, Stack, Switch, TextField, Typography, useMediaQuery, useTheme } from '@mui/material';
import { DataGrid, GridActionsCellItem, GridColDef } from '@mui/x-data-grid';
import { handleOpenNotification, SNACKBAR_TYPES } from '../../../components/MySnackbar';
import Template from '../../../components/Template';
import ItemsMenu from '../../../components/table/ItemsMenu';
import { filterExercises, getExerciseCategory } from '../../../domain/exerciseCatalog';
import { AdminDefaultExercise, DefaultExerciseInput } from '../../../domain/types';
import api from '../../@shared/api';
import ExerciseFilters from '../../Exercises/ExerciseFilters';
import DefaultExerciseForm from './DefaultExerciseForm';

const URL = '/admin/exercises';
type StatusFilter = 'all' | 'active' | 'inactive';

export default function AdminExercises() {
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down('md'));
  const [exercises, setExercises] = useState<AdminDefaultExercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [editor, setEditor] = useState<AdminDefaultExercise | null>();
  const [statusPending, setStatusPending] = useState<string[]>([]);
  const [statusError, setStatusError] = useState<string>();
  const [deleting, setDeleting] = useState<AdminDefaultExercise>();
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState(false);

  const loadExercises = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const { data } = await api.get<AdminDefaultExercise[]>(URL);
      setExercises(data);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadExercises(); }, [loadExercises]);

  const save = async ({ active, videoFile, removeVideo, ...values }: DefaultExerciseInput) => {
    const fields = { ...values, ...(!editor || active !== editor.active ? { active } : {}) };
    let payload: FormData | (typeof fields & { remove_video?: boolean }) = fields;
    if (videoFile) {
      const form = new FormData();
      for (const [name, value] of Object.entries(fields)) form.append(name, String(value));
      form.append('video', videoFile);
      payload = form;
    } else if (removeVideo) {
      payload = { ...fields, remove_video: true };
    }

    const config = videoFile ? { timeout: 5 * 60_000 } : undefined;
    if (editor) await api.put(`${URL}/${editor.id}`, payload, config);
    else await api.post(URL, payload, config);
    handleOpenNotification(editor ? 'Exercício padrão atualizado.' : 'Exercício padrão cadastrado.', SNACKBAR_TYPES.success);
    setEditor(undefined);
    await loadExercises();
  };

  const updateStatus = async (exercise: AdminDefaultExercise, active: boolean) => {
    setStatusPending((current) => [...current, exercise.id]);
    setStatusError(undefined);
    try {
      const { data } = await api.patch<AdminDefaultExercise>(`${URL}/${exercise.id}/status`, { active });
      setExercises((current) => current.map((item) => item.id === exercise.id ? { ...item, active: data.active } : item));
    } catch {
      setStatusError(exercise.name);
    } finally {
      setStatusPending((current) => current.filter((id) => id !== exercise.id));
    }
  };

  const remove = async () => {
    if (!deleting || deletePending) return;
    setDeletePending(true);
    setDeleteError(false);
    try {
      await api.delete(`${URL}/${deleting.id}`);
      setDeleting(undefined);
      setExercises((current) => current.filter((exercise) => exercise.id !== deleting.id));
      handleOpenNotification('Exercício padrão excluído.', SNACKBAR_TYPES.success);
    } catch {
      setDeleteError(true);
    } finally {
      setDeletePending(false);
    }
  };

  const requestDelete = (exercise: AdminDefaultExercise) => {
    setDeleteError(false);
    setDeleting(exercise);
  };
  const categoryLabel = (exercise: AdminDefaultExercise) => getExerciseCategory(exercise.type)?.type || exercise.type || 'A definir';
  const renderStatus = (exercise: AdminDefaultExercise, tabIndex?: number) => (
    <FormControlLabel
      sx={{ m: 0, minHeight: 44, flexShrink: 0, '&:has(input:focus-visible)': { outline: '2px solid', outlineColor: 'info.main', borderRadius: 1 } }}
      control={(
        <Switch
          checked={exercise.active}
          disabled={statusPending.includes(exercise.id)}
          onChange={(_, checked) => void updateStatus(exercise, checked)}
          onKeyDown={(event) => { if (event.key === ' ') event.stopPropagation(); }}
          inputProps={{ role: 'switch', 'aria-label': `Disponível nas fichas de treino: ${exercise.name}`, tabIndex }}
        />
      )}
      label={<Typography variant="body2" color="text.secondary" sx={{ minWidth: 36 }}>{exercise.active ? 'Ativo' : 'Inativo'}</Typography>}
    />
  );
  const columns: GridColDef<AdminDefaultExercise>[] = [
    { field: 'name', headerName: 'Nome', flex: 2, minWidth: 160 },
    { field: 'type', headerName: 'Grupo muscular', flex: 1, minWidth: 135, valueGetter: (_, row) => categoryLabel(row) },
    {
      field: 'active', headerName: 'Disponível na ficha', width: 155, sortable: false, filterable: false,
      renderCell: ({ row, tabIndex }) => renderStatus(row, tabIndex),
    },
    {
      field: 'actions', type: 'actions', headerName: 'Ações', width: 80,
      getActions: ({ row }) => [
        <GridActionsCellItem key="edit" showInMenu icon={<EditOutlined />} label="Editar" onClick={() => setEditor(row)} />,
        <GridActionsCellItem key="delete" showInMenu icon={<DeleteOutline />} label="Excluir" onClick={() => requestDelete(row)} />,
      ],
    },
  ];
  const visibleExercises = filterExercises(exercises, search, group).filter(
    (exercise) => status === 'all' || exercise.active === (status === 'active'),
  );

  return (
    <Template pageName="Administração" type="ADMIN">
      <Stack spacing={3}>
        <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'end' }} justifyContent="space-between" gap={2}>
          <Box>
            <Typography component="h2" variant="h2">Exercícios padrão</Typography>
            <Typography color="text.secondary" sx={{ mt: 1 }}>Exercícios ativos aparecem na seleção das fichas de treino.</Typography>
          </Box>
          <Button variant="contained" startIcon={<Add />} onClick={() => setEditor(null)} sx={{ flexShrink: 0 }}>Cadastrar exercício</Button>
        </Stack>

        <ExerciseFilters search={search} group={group} onSearch={setSearch} onGroup={setGroup}>
          <TextField
            id="exercise-status-filter"
            select
            label="Status"
            size="small"
            value={status}
            onChange={(event) => setStatus(event.target.value as StatusFilter)}
            sx={{ width: { xs: '100%', sm: 152 }, '& .MuiInputBase-root': { minHeight: 44, bgcolor: 'background.paper' } }}
          >
            <MenuItem value="all">Todos</MenuItem>
            <MenuItem value="active">Ativos</MenuItem>
            <MenuItem value="inactive">Inativos</MenuItem>
          </TextField>
        </ExerciseFilters>

        {statusError && (
          <Alert severity="error" onClose={() => setStatusError(undefined)}>
            Não foi possível alterar a disponibilidade de {statusError}. Tente novamente.
          </Alert>
        )}
        {loadError ? (
          <Alert severity="error" action={<Button color="inherit" startIcon={<Replay />} onClick={loadExercises}>Tentar novamente</Button>}>
            Não foi possível carregar os exercícios padrão.
          </Alert>
        ) : loading ? (
          <Stack spacing={1.5} role="status" aria-label="Carregando exercícios padrão">
            {[1, 2, 3].map((item) => <Skeleton key={item} variant="rounded" height={mobile ? 72 : 52} />)}
          </Stack>
        ) : !visibleExercises.length ? (
          <Paper sx={{ p: 3, border: 1, borderColor: 'divider' }}>
            <Typography component="h3" variant="h5">{exercises.length ? 'Nenhum exercício encontrado' : 'Nenhum exercício padrão cadastrado'}</Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5 }}>{exercises.length ? 'Altere a busca ou os filtros para ver mais exercícios.' : 'Cadastre um exercício para disponibilizá-lo aos personals.'}</Typography>
          </Paper>
        ) : mobile ? (
          <Stack spacing={1.5} component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
            {visibleExercises.map((exercise) => (
              <Paper key={exercise.id} component="li" sx={{ p: 2, border: 1, borderColor: 'divider' }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                  <Box sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                    <Typography component="h3" variant="h5">{exercise.name}</Typography>
                    <Typography color="text.secondary">{categoryLabel(exercise)}</Typography>
                  </Box>
                  {renderStatus(exercise)}
                  <ItemsMenu
                    rowId={exercise.id}
                    label={`Ações de ${exercise.name}`}
                    handleEdit={() => setEditor(exercise)}
                    handleDelete={() => requestDelete(exercise)}
                  />
                </Stack>
              </Paper>
            ))}
          </Stack>
        ) : (
          <DataGrid
            aria-label="Exercícios padrão"
            rows={visibleExercises}
            columns={columns}
            initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
            pageSizeOptions={[10, 25, 50]}
            disableRowSelectionOnClick
            hideFooterSelectedRowCount
            sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider' }}
          />
        )}
      </Stack>

      {editor !== undefined && <DefaultExerciseForm exercise={editor} onClose={() => setEditor(undefined)} onSubmit={save} />}
      <Dialog open={Boolean(deleting)} onClose={() => !deletePending && setDeleting(undefined)} aria-labelledby="delete-default-exercise" aria-describedby="delete-default-exercise-description">
        <DialogTitle id="delete-default-exercise">Excluir exercício padrão?</DialogTitle>
        <DialogContent>
          <DialogContentText id="delete-default-exercise-description">{deleting?.name} será removido do catálogo. As fichas que já usam este exercício serão preservadas.</DialogContentText>
          {deleteError && <Alert severity="error" sx={{ mt: 2 }}>Não foi possível excluir o exercício. Tente novamente.</Alert>}
        </DialogContent>
        <DialogActions>
          <Button autoFocus disabled={deletePending} onClick={() => setDeleting(undefined)}>Cancelar</Button>
          <Button variant="contained" color="error" disabled={deletePending} onClick={remove}>{deletePending ? 'Excluindo…' : 'Excluir exercício'}</Button>
        </DialogActions>
      </Dialog>
    </Template>
  );
}
