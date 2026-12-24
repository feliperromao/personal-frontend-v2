import { useEffect, useMemo, useState } from 'react';
import { yupResolver } from '@hookform/resolvers/yup';
import { Alert, Grid, MenuItem, TextField } from '@mui/material';
import { Controller, useForm } from 'react-hook-form';
import * as yup from 'yup';
import Modal from '../../components/Modal';
import { Exercise, ExerciseInput, ExerciseVideoInput, exerciseCategories } from '../../domain/types';
import ExerciseVideoField, { ExerciseVideoSelection } from './ExerciseVideoField';
import { getExerciseSaveError } from './exerciseVideoRequest';

interface ExerciseFormProps {
  exercise?: Exercise | null;
  isOpen: boolean;
  onSubmit: (exercise: ExerciseInput & ExerciseVideoInput) => Promise<void> | void;
  handleClose: () => void;
}

const emptyExercise: ExerciseInput = { name: '', type: '', instructions: '', rest: 30, series: 4 };

export const toExerciseInput = (exercise?: Exercise | null): ExerciseInput => ({
  name: exercise?.name ?? '',
  type: exercise?.type ?? '',
  instructions: exercise?.instructions ?? '',
  rest: Number(exercise?.rest ?? 30),
  series: Number(exercise?.series ?? 4),
});

const schema: yup.ObjectSchema<ExerciseInput> = yup.object({
  name: yup.string().trim().min(3, 'Informe pelo menos 3 caracteres.').required('Informe o nome.'),
  type: yup.string().required('Selecione o grupo muscular.'),
  instructions: yup.string().trim().default(''),
  rest: yup.number().typeError('Informe um número.').min(0, 'O descanso não pode ser negativo.').required(),
  series: yup.number().typeError('Informe um número.').integer('Use um número inteiro.').min(1, 'Informe ao menos 1 série.').required(),
}).noUnknown();

export default function ExerciseForm({ exercise, isOpen, onSubmit, handleClose }: ExerciseFormProps) {
  const [submitError, setSubmitError] = useState('');
  const [video, setVideo] = useState<ExerciseVideoSelection>({});
  const { control, handleSubmit, reset, formState: { errors, isSubmitting, isDirty } } = useForm<ExerciseInput>({ resolver: yupResolver(schema), defaultValues: emptyExercise });
  useEffect(() => {
    if (!isOpen) return;
    reset(toExerciseInput(exercise));
    setSubmitError('');
    setVideo({});
  }, [exercise, isOpen, reset]);
  const close = () => {
    if ((isDirty || video.videoFile || video.removeVideo) && !window.confirm('Descartar as alterações deste exercício?')) return;
    handleClose();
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
  const numericFields = useMemo(() => [
    { name: 'rest' as const, label: 'Descanso (segundos)' },
    { name: 'series' as const, label: 'Séries' },
  ], []);

  return (
    <Modal open={isOpen} title={exercise ? 'Editar exercício' : 'Cadastrar exercício'} handleClose={close} handleSubmit={submit} submitting={isSubmitting} submitDisabled={Boolean(video.error)}>
      <Grid container spacing={2} sx={{ pt: 0.5 }}>
        {submitError && <Grid item xs={12}><Alert severity="error">{submitError}</Alert></Grid>}
        <Grid item xs={12} md={7}><Controller name="name" control={control} render={({ field }) => <TextField {...field} autoFocus label="Nome" required fullWidth error={Boolean(errors.name)} helperText={errors.name?.message} />} /></Grid>
        <Grid item xs={12} md={5}><Controller name="type" control={control} render={({ field }) => <TextField {...field} select label="Grupo muscular" required fullWidth error={Boolean(errors.type)} helperText={errors.type?.message}>{exerciseCategories.map((item) => <MenuItem key={item.name} value={item.name}>{item.type}</MenuItem>)}</TextField>} /></Grid>
        <Grid item xs={12}><Controller name="instructions" control={control} render={({ field }) => <TextField {...field} label="Instruções (opcional)" multiline minRows={3} fullWidth error={Boolean(errors.instructions)} helperText={errors.instructions?.message || 'Se necessário, descreva os cuidados ou pontos de atenção.'} />} /></Grid>
        {numericFields.map((item) => <Grid key={item.name} item xs={12} md={6}><Controller name={item.name} control={control} render={({ field }) => <TextField {...field} label={item.label} type="number" required fullWidth error={Boolean(errors[item.name])} helperText={errors[item.name]?.message} onChange={(event) => field.onChange(Number(event.target.value))} inputProps={{ min: 0 }} />} /></Grid>)}
        <Grid item xs={12}>
          <ExerciseVideoField currentVideo={exercise?.video} value={video} submitting={isSubmitting} onChange={(value) => { setVideo(value); setSubmitError(''); }} />
        </Grid>
      </Grid>
    </Modal>
  );
}
