import { useState } from 'react';
import { yupResolver } from '@hookform/resolvers/yup';
import { Alert, FormControlLabel, Grid, MenuItem, Switch, TextField } from '@mui/material';
import { Controller, useForm } from 'react-hook-form';
import * as yup from 'yup';
import Modal from '../../../components/Modal';
import { getExerciseCategory } from '../../../domain/exerciseCatalog';
import { AdminDefaultExercise, DefaultExerciseInput, exerciseCategories } from '../../../domain/types';
import ExerciseVideoField, { ExerciseVideoSelection } from '../../Exercises/ExerciseVideoField';
import { getExerciseSaveError } from '../../Exercises/exerciseVideoRequest';

interface Props {
  exercise: AdminDefaultExercise | null;
  onClose: () => void;
  onSubmit: (values: DefaultExerciseInput) => Promise<void>;
}

type ExerciseFields = Omit<DefaultExerciseInput, 'videoFile' | 'removeVideo'>;

const schema: yup.ObjectSchema<ExerciseFields> = yup.object({
  name: yup.string().trim().required('Informe o nome.').min(3, 'Informe pelo menos 3 caracteres.'),
  type: yup.string().required('Selecione o grupo muscular.'),
  active: yup.boolean().defined(),
});

export default function DefaultExerciseForm({ exercise, onClose, onSubmit }: Props) {
  const [submitError, setSubmitError] = useState('');
  const [video, setVideo] = useState<ExerciseVideoSelection>({});
  const { control, handleSubmit, formState: { errors, isDirty, isSubmitting } } = useForm<ExerciseFields>({
    resolver: yupResolver(schema),
    defaultValues: {
      name: exercise?.name ?? '',
      type: getExerciseCategory(exercise?.type ?? '')?.name ?? '',
      active: exercise?.active ?? true,
    },
  });

  const close = () => {
    if ((isDirty || video.videoFile || video.removeVideo) && !window.confirm('Descartar as alterações deste exercício?')) return;
    onClose();
  };

  const submit = handleSubmit(async (values) => {
    if (isSubmitting || video.error) return;
    setSubmitError('');
    try {
      await onSubmit({ ...values, videoFile: video.videoFile, removeVideo: video.removeVideo });
    } catch (error) {
      const { videoError, submitError } = getExerciseSaveError(error);
      if (videoError) setVideo({ ...video, error: videoError });
      if (submitError) setSubmitError(submitError);
    }
  });

  return (
    <Modal open title={exercise ? 'Editar exercício padrão' : 'Cadastrar exercício padrão'} handleClose={close} handleSubmit={submit} submitting={isSubmitting} submitDisabled={Boolean(video.error)}>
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
          <ExerciseVideoField currentVideo={exercise?.video} value={video} submitting={isSubmitting} onChange={(value) => { setVideo(value); setSubmitError(''); }} />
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
