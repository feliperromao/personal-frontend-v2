import { useCallback, useEffect, useState } from 'react';
import { Add, DeleteOutline, EditOutlined, Replay } from '@mui/icons-material';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Paper, Skeleton, Stack, Typography, useMediaQuery, useTheme } from '@mui/material';
import { DataGrid, GridActionsCellItem, GridColDef } from '@mui/x-data-grid';
import { handleOpenNotification, SNACKBAR_TYPES } from '../../../components/MySnackbar';
import Template from '../../../components/Template';
import ItemsMenu from '../../../components/table/ItemsMenu';
import { filterExercises, getExerciseCategory } from '../../../domain/exerciseCatalog';
import { DefaultExercise, DefaultExerciseInput } from '../../../domain/types';
import api from '../../@shared/api';
import ExerciseFilters from '../../Exercises/ExerciseFilters';
import DefaultExerciseForm from './DefaultExerciseForm';

const URL = '/admin/exercises';

export default function AdminExercises() {
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down('md'));
  const [exercises, setExercises] = useState<DefaultExercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState('');
  const [editor, setEditor] = useState<DefaultExercise | null>();
  const [deleting, setDeleting] = useState<DefaultExercise>();
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState(false);

  const loadExercises = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const { data } = await api.get<DefaultExercise[]>(URL);
      setExercises(data);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadExercises(); }, [loadExercises]);

  const save = async (values: DefaultExerciseInput) => {
    if (editor) await api.put(`${URL}/${editor.id}`, values);
    else await api.post(URL, values);
    handleOpenNotification(editor ? 'Exercício padrão atualizado.' : 'Exercício padrão cadastrado.', SNACKBAR_TYPES.success);
    setEditor(undefined);
    await loadExercises();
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

  const requestDelete = (exercise: DefaultExercise) => {
    setDeleteError(false);
    setDeleting(exercise);
  };
  const categoryLabel = (exercise: DefaultExercise) => getExerciseCategory(exercise.type)?.type || exercise.type || 'A definir';
  const columns: GridColDef<DefaultExercise>[] = [
    { field: 'name', headerName: 'Nome', flex: 2, minWidth: 160 },
    { field: 'type', headerName: 'Grupo muscular', flex: 1, minWidth: 135, valueGetter: (_, row) => categoryLabel(row) },
    {
      field: 'actions', type: 'actions', headerName: 'Ações', width: 80,
      getActions: ({ row }) => [
        <GridActionsCellItem key="edit" showInMenu icon={<EditOutlined />} label="Editar" onClick={() => setEditor(row)} />,
        <GridActionsCellItem key="delete" showInMenu icon={<DeleteOutline />} label="Excluir" onClick={() => requestDelete(row)} />,
      ],
    },
  ];
  const visibleExercises = filterExercises(exercises, search, group);

  return (
    <Template pageName="Administração" type="ADMIN">
      <Stack spacing={3}>
        <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'end' }} justifyContent="space-between" gap={2}>
          <Box>
            <Typography component="h2" variant="h2">Exercícios padrão</Typography>
            <Typography color="text.secondary" sx={{ mt: 1 }}>Disponíveis para todos os personals ao montar uma ficha de treino.</Typography>
          </Box>
          <Button variant="contained" startIcon={<Add />} onClick={() => setEditor(null)} sx={{ flexShrink: 0 }}>Cadastrar exercício</Button>
        </Stack>

        <ExerciseFilters search={search} group={group} onSearch={setSearch} onGroup={setGroup} />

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
            <Typography color="text.secondary" sx={{ mt: 0.5 }}>{exercises.length ? 'Tente outro nome ou grupo muscular.' : 'Cadastre um exercício para disponibilizá-lo aos personals.'}</Typography>
          </Paper>
        ) : mobile ? (
          <Stack spacing={1.5} component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
            {visibleExercises.map((exercise) => (
              <Paper key={exercise.id} component="li" sx={{ p: 2, border: 1, borderColor: 'divider' }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                  <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                    <Typography component="h3" variant="h5">{exercise.name}</Typography>
                    <Typography color="text.secondary">{categoryLabel(exercise)}</Typography>
                  </Box>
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
