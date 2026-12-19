import { useId, useRef, useState } from 'react';
import { yupResolver } from '@hookform/resolvers/yup';
import { UploadFileOutlined } from '@mui/icons-material';
import { Alert, Button, FormControlLabel, Grid, MenuItem, Stack, Switch, TextField, Typography } from '@mui/material';
import { isAxiosError } from 'axios';
import { Controller, useForm } from 'react-hook-form';
import * as yup from 'yup';
import Modal from '../../../components/Modal';
import { getExerciseCategory } from '../../../domain/exerciseCatalog';
import { AdminDefaultExercise, DefaultExerciseInput, exerciseCategories } from '../../../domain/types';

interface Props {
  exercise: AdminDefaultExercise | null;
  onClose: () => void;
  onSubmit: (values: DefaultExerciseInput) => Promise<void>;
}

type ExerciseFields = Omit<DefaultExerciseInput, 'videoFile' | 'removeVideo'>;

const maxVideoMegabytes = 20;
const maxVideoBytes = maxVideoMegabytes * 1024 * 1024;
const videoSizeError = `O vídeo deve ter até ${maxVideoMegabytes} MB.`;
const schema: yup.ObjectSchema<ExerciseFields> = yup.object({
  name: yup.string().trim().required('Informe o nome.').min(3, 'Informe pelo menos 3 caracteres.'),
  type: yup.string().required('Selecione o grupo muscular.'),
  instructions: yup.string().trim().defined(),
  active: yup.boolean().defined(),
});

export default function DefaultExerciseForm({ exercise, onClose, onSubmit }: Props) {
  const [submitError, setSubmitError] = useState('');
  const [videoFile, setVideoFile] = useState<File>();
  const [removeVideo, setRemoveVideo] = useState(false);
  const [videoError, setVideoError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const videoHelpId = useId();
  const { control, handleSubmit, formState: { errors, isDirty, isSubmitting } } = useForm<ExerciseFields>({
    resolver: yupResolver(schema),
    defaultValues: {
      name: exercise?.name ?? '',
      type: getExerciseCategory(exercise?.type ?? '')?.name ?? '',
      instructions: exercise?.instructions ?? '',
      active: exercise?.active ?? true,
    },
  });

  const close = () => {
    if ((isDirty || videoFile || removeVideo) && !window.confirm('Descartar as alterações deste exercício?')) return;
    onClose();
  };

  const submit = handleSubmit(async (values) => {
    setSubmitError('');
    if (videoError) return;
    try {
      await onSubmit({ ...values, videoFile, removeVideo });
    } catch (error) {
      if (isAxiosError<{ message?: string }>(error)) {
        const { status, data } = error.response ?? {};
        if (status === 413) {
          setVideoError(videoSizeError);
          return;
        }
        if ((status === 400 || status === 503) && typeof data?.message === 'string') {
          setSubmitError(data.message);
          return;
        }
      }
      setSubmitError('Não foi possível salvar o exercício. Tente novamente.');
    }
  });

  const selectVideo = (file?: File) => {
    if (!file) return;
    setSubmitError('');
    setVideoFile(undefined);
    if (!/\.mp4$/i.test(file.name) || !file.size) {
      setVideoError('Selecione um vídeo MP4 válido.');
      return;
    }
    if (file.size > maxVideoBytes) {
      setVideoError(videoSizeError);
      return;
    }
    setVideoError('');
    setRemoveVideo(false);
    setVideoFile(file);
  };

  return (
    <Modal open title={exercise ? 'Editar exercício padrão' : 'Cadastrar exercício padrão'} handleClose={close} handleSubmit={submit} submitting={isSubmitting} submitDisabled={Boolean(videoError)}>
      <Grid container spacing={2}>
        {submitError && <Grid item xs={12}><Alert severity="error">{submitError}</Alert></Grid>}
        <Grid item xs={12} sm={7}>
          <Controller name="name" control={control} render={({ field: { ref, ...field } }) => (
            <TextField {...field} inputRef={ref} autoFocus label="Nome" required fullWidth error={Boolean(errors.name)} helperText={errors.name?.message} />
          )} />
        </Grid>
        <Grid item xs={12} sm={5}>
          <Controller name="type" control={control} render={({ field: { ref, ...field } }) => (
            <TextField {...field} inputRef={ref} select label="Grupo muscular" required fullWidth error={Boolean(errors.type)} helperText={errors.type?.message}>
              {exerciseCategories.map((category) => <MenuItem key={category.name} value={category.name}>{category.type}</MenuItem>)}
            </TextField>
          )} />
        </Grid>
        <Grid item xs={12}>
          <Controller name="instructions" control={control} render={({ field }) => (
            <TextField {...field} label="Instruções (opcional)" multiline minRows={3} fullWidth />
          )} />
        </Grid>
        <Grid item xs={12}>
          <Stack spacing={0.75}>
            <Typography fontWeight={700}>Vídeo (opcional)</Typography>
            <Typography id={videoHelpId} variant="body2" color="text.secondary">MP4 de até {maxVideoMegabytes} MB.</Typography>
            <input
              ref={fileInput}
              type="file"
              accept=".mp4,video/mp4"
              hidden
              disabled={isSubmitting}
              onChange={(event) => {
                selectVideo(event.currentTarget.files?.[0]);
                event.currentTarget.value = '';
              }}
            />
            <Typography role="status" variant="body2" sx={{ overflowWrap: 'anywhere' }}>
              {videoFile ? `Arquivo selecionado: ${videoFile.name}` : removeVideo ? 'O vídeo será removido ao salvar.' : exercise?.video ? 'Vídeo cadastrado.' : null}
            </Typography>
            {videoError && <Alert severity="error">{videoError}</Alert>}
            <Stack direction="row" gap={1} flexWrap="wrap">
              <Button
                variant="outlined"
                startIcon={<UploadFileOutlined />}
                aria-describedby={videoHelpId}
                disabled={isSubmitting}
                onClick={() => fileInput.current?.click()}
              >
                {videoFile || (exercise?.video && !removeVideo) ? 'Trocar vídeo' : 'Selecionar vídeo'}
              </Button>
              {(videoFile || videoError || exercise?.video) && (
                <Button disabled={isSubmitting} onClick={() => {
                  if (videoFile || videoError) {
                    setVideoFile(undefined);
                    setVideoError('');
                  } else {
                    setRemoveVideo(!removeVideo);
                  }
                  setSubmitError('');
                }}>
                  {videoFile || videoError ? 'Limpar seleção' : removeVideo ? 'Manter vídeo' : 'Remover vídeo'}
                </Button>
              )}
            </Stack>
            {isSubmitting && videoFile && <Typography role="status" variant="body2">Enviando vídeo…</Typography>}
          </Stack>
        </Grid>
        <Grid item xs={12}>
          <Controller name="active" control={control} render={({ field }) => (
            <FormControlLabel
              sx={{ m: 0, minHeight: 44, '&:has(input:focus-visible)': { outline: '2px solid', outlineColor: 'info.main', borderRadius: 1 } }}
              control={<Switch checked={field.value} onChange={(_, checked) => field.onChange(checked)} onBlur={field.onBlur} inputRef={field.ref} inputProps={{ role: 'switch' }} />}
              label="Disponível nas fichas de treino"
              disabled={isSubmitting}
            />
          )} />
        </Grid>
      </Grid>
    </Modal>
  );
}
