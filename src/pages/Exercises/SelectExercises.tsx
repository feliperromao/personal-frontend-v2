import { useEffect, useId, useState } from 'react';
import { Add, CheckBox, CheckBoxOutlineBlank, Close, Replay } from '@mui/icons-material';
import { Alert, Box, Button, Dialog, IconButton, List, ListItem, ListItemButton, ListItemIcon, ListItemText, Pagination, Skeleton, Stack, Tab, Tabs, Typography, useMediaQuery, useTheme } from '@mui/material';
import { filterExercises, getExerciseCategory } from '../../domain/exerciseCatalog';
import { DefaultExercise, Exercise, ExerciseInput, ExerciseVideoInput } from '../../domain/types';
import { handleOpenNotification, SNACKBAR_TYPES } from '../../components/MySnackbar';
import api from '../@shared/api';
import ExerciseFilters from './ExerciseFilters';
import ExerciseForm from './ExerciseForm';
import { exerciseVideoRequest } from './exerciseVideoRequest';
import ExercisePrescriptionForm from './ExercisePrescriptionForm';

const URL = '/exercises';
const PAGE_SIZE = 10;

interface PersonalExercisesPage {
  data: Exercise[];
  total_documents: number;
  per_page: number;
}

interface Props {
  selected: Exercise[];
  handleClose: () => void;
  addExercise: (exercise: Exercise) => void;
  removeExercise: (id: string) => void;
}

export default function SelectExercises({ selected, handleClose, addExercise, removeExercise }: Props) {
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down('sm'));
  const [source, setSource] = useState<'personal' | 'catalog'>('catalog');
  const [personalExercises, setPersonalExercises] = useState<Exercise[]>([]);
  const [catalog, setCatalog] = useState<DefaultExercise[] | null>(null);
  const [page, setPage] = useState(1);
  const [personalPages, setPersonalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState('');
  const [showExerciseForm, setShowExerciseForm] = useState(false);
  const [configuring, setConfiguring] = useState<DefaultExercise>();
  const id = useId();
  const selectedIds = new Set(selected.map((exercise) => exercise.id));

  useEffect(() => {
    if (source !== 'personal') return;
    const controller = new AbortController();
    setLoading(true);
    setLoadError(false);

    async function load() {
      try {
        const { data } = await api.get<PersonalExercisesPage>(URL, {
          signal: controller.signal,
          params: { page, search, exercise_type: group },
        });
        if (controller.signal.aborted) return;
        setPersonalExercises(data.data);
        setPersonalPages(Math.ceil(data.total_documents / data.per_page));
      } catch {
        if (!controller.signal.aborted) setLoadError(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [source, page, search, group, refresh]);

  useEffect(() => {
    if (source !== 'catalog' || catalog !== null) return;
    const controller = new AbortController();
    setLoading(true);
    setLoadError(false);

    async function load() {
      try {
        const { data } = await api.get<DefaultExercise[]>(`${URL}/defaults`, { signal: controller.signal });
        if (!Array.isArray(data)) throw new Error('Catálogo inválido');
        if (!controller.signal.aborted) setCatalog(data);
      } catch {
        if (!controller.signal.aborted) setLoadError(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [source, catalog, refresh]);

  const catalogItems = source === 'catalog' ? filterExercises(catalog ?? [], search, group) : [];
  const rows: DefaultExercise[] = source === 'catalog' ? catalogItems.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) : personalExercises;
  const pages = source === 'catalog' ? Math.ceil(catalogItems.length / PAGE_SIZE) : personalPages;
  const showLoading = source === 'catalog' && catalog !== null ? false : loading;
  const showError = !(source === 'catalog' && catalog !== null) && loadError;

  const handleSaveExercise = async (values: ExerciseInput & ExerciseVideoInput) => {
    const { payload, config } = exerciseVideoRequest({ ...values });
    const { data } = await api.post<{ data: Exercise }>(URL, payload, config);
    addExercise(data.data);
    setShowExerciseForm(false);
    setRefresh((current) => current + 1);
    handleOpenNotification('Exercício cadastrado com sucesso!', SNACKBAR_TYPES.success);
  };

  return (
    <Dialog
      fullScreen={mobile}
      fullWidth
      maxWidth="sm"
      open
      onClose={handleClose}
      aria-labelledby={`${id}-title`}
      PaperProps={{ sx: { borderRadius: { xs: 0, sm: 2 } } }}
    >
      <Box sx={{ position: 'sticky', top: 0, zIndex: 2, bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider', px: 2, pt: 'calc(16px + env(safe-area-inset-top))' }}>
        <Box sx={{ maxWidth: 840, mx: 'auto' }}>
          <Stack direction="row" alignItems="center" spacing={1} mb={1}>
            <IconButton edge="start" onClick={handleClose} aria-label="Fechar seletor de exercícios"><Close /></IconButton>
            <Typography variant="h5" component="h2" id={`${id}-title`}>Adicionar exercícios</Typography>
          </Stack>
          <Tabs value={source} onChange={(_, value) => { setSource(value); setPage(1); }} aria-label="Origem dos exercícios" variant="fullWidth" sx={{ maxWidth: 420 }}>
            <Tab value="catalog" label="Exercícios padrão" id={`${id}-catalog`} aria-controls={`${id}-panel`} />
            <Tab value="personal" label="Meus exercícios" id={`${id}-personal`} aria-controls={`${id}-panel`} />
          </Tabs>
        </Box>
      </Box>

      <Stack role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${source}`} spacing={2} sx={{ px: 2, pt: 2, pb: 'calc(24px + env(safe-area-inset-bottom))' }}>
        <ExerciseFilters search={search} group={group} onSearch={(value) => { setSearch(value); setPage(1); }} onGroup={(value) => { setGroup(value); setPage(1); }} />

        {showError ? (
          <Alert severity="error" action={<Button color="inherit" startIcon={<Replay />} onClick={() => setRefresh((current) => current + 1)}>Tentar novamente</Button>}>
            Não foi possível carregar os exercícios.
          </Alert>
        ) : showLoading ? (
          <Stack spacing={1} role="status" aria-label="Carregando exercícios">
            {[1, 2, 3].map((item) => <Skeleton key={item} variant="rounded" height={52} />)}
          </Stack>
        ) : !rows.length ? (
          <Typography color="text.secondary" sx={{ py: 2 }}>
            {search.trim() || group ? 'Nenhum exercício encontrado. Tente outro nome ou grupo muscular.' : source === 'catalog' ? 'Nenhum exercício padrão disponível.' : 'Você ainda não cadastrou exercícios.'}
          </Typography>
        ) : (
          <List disablePadding sx={{ borderTop: 1, borderColor: 'divider' }}>
            {source === 'catalog' ? rows.map((exercise) => {
              const added = selectedIds.has(exercise.id);
              const category = getExerciseCategory(exercise.type)?.type || exercise.type;
              return (
                <ListItem key={exercise.id} disableGutters divider sx={{ gap: 1.5, py: 1 }}>
                  <ListItemText
                    primary={exercise.name}
                    secondary={category}
                    sx={{ minWidth: 0, overflowWrap: 'anywhere', '& .MuiListItemText-primary': { fontWeight: 750 } }}
                  />
                  <Button
                    sx={{ flexShrink: 0 }}
                    aria-label={`${added ? 'Remover' : 'Adicionar'} ${exercise.name}`}
                    onClick={() => added ? removeExercise(exercise.id) : setConfiguring(exercise)}
                  >
                    {added ? 'Remover' : 'Adicionar'}
                  </Button>
                </ListItem>
              );
            }) : personalExercises.map((exercise) => {
              const added = selectedIds.has(exercise.id);
              return (
                <ListItem key={exercise.id} disablePadding divider>
                  <ListItemButton aria-pressed={added} onClick={() => added ? removeExercise(exercise.id) : addExercise(exercise)}>
                    <ListItemIcon>{added ? <CheckBox color="primary" /> : <CheckBoxOutlineBlank />}</ListItemIcon>
                    <ListItemText
                      primary={exercise.name}
                      secondary={`${exercise.series} séries${exercise.instructions ? ` · ${exercise.instructions}` : ''}`}
                      sx={{ minWidth: 0, overflowWrap: 'anywhere', '& .MuiListItemText-primary': { fontWeight: 750 } }}
                    />
                  </ListItemButton>
                </ListItem>
              );
            })}
          </List>
        )}
        {!showLoading && !showError && pages > 1 && <Pagination count={pages} page={page} onChange={(_, value) => setPage(value)} sx={{ alignSelf: 'center' }} />}
        {source === 'personal' && <Button startIcon={<Add />} onClick={() => setShowExerciseForm(true)} sx={{ alignSelf: 'flex-start' }}>Cadastrar exercício</Button>}
      </Stack>

      <ExerciseForm isOpen={showExerciseForm} onSubmit={handleSaveExercise} handleClose={() => setShowExerciseForm(false)} />
      {configuring && (
        <ExercisePrescriptionForm name={configuring.name} onClose={() => setConfiguring(undefined)} onSubmit={(values) => {
          const { id, name, type, video } = configuring;
          addExercise({ id, name, type, video, ...values, personal_id: '' });
          setConfiguring(undefined);
        }} />
      )}
    </Dialog>
  );
}
