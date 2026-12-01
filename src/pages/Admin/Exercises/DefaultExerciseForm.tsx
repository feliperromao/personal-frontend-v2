import { useState } from 'react';
import { yupResolver } from '@hookform/resolvers/yup';
import { Alert, Grid, MenuItem, TextField } from '@mui/material';
import { Controller, useForm } from 'react-hook-form';
import * as yup from 'yup';
import Modal from '../../../components/Modal';
import { getExerciseCategory } from '../../../domain/exerciseCatalog';
import { DefaultExercise, DefaultExerciseInput, exerciseCategories } from '../../../domain/types';

interface Props {
  exercise: DefaultExercise | null;
  onClose: () => void;
  onSubmit: (values: DefaultExerciseInput) => Promise<void>;
}

const schema: yup.ObjectSchema<DefaultExerciseInput> = yup.object({
  name: yup.string().trim().required('Informe o nome.').min(3, 'Informe pelo menos 3 caracteres.'),
  type: yup.string().required('Selecione o grupo muscular.'),
  instructions: yup.string().trim().defined(),
  video: yup.string().trim().matches(/^https?:\/\/\S+$/i, { excludeEmptyString: true, message: 'Informe uma URL que comece com http:// ou https://.' }).defined(),
});

export default function DefaultExerciseForm({ exercise, onClose, onSubmit }: Props) {
  const [submitError, setSubmitError] = useState(false);
  const { control, handleSubmit, formState: { errors, isDirty, isSubmitting } } = useForm<DefaultExerciseInput>({
    resolver: yupResolver(schema),
    defaultValues: {
      name: exercise?.name ?? '',
      type: getExerciseCategory(exercise?.type ?? '')?.name ?? '',
      instructions: exercise?.instructions ?? '',
      video: exercise?.video ?? '',
    },
  });

  const close = () => {
    if (isDirty && !window.confirm('Descartar as alterações deste exercício?')) return;
    onClose();
  };

  const submit = handleSubmit(async (values) => {
    setSubmitError(false);
    try {
      await onSubmit(values);
    } catch {
      setSubmitError(true);
    }
  });

  return (
    <Modal open title={exercise ? 'Editar exercício padrão' : 'Cadastrar exercício padrão'} handleClose={close} handleSubmit={submit} submitting={isSubmitting}>
      <Grid container spacing={2}>
        {submitError && <Grid item xs={12}><Alert severity="error">Não foi possível salvar o exercício. Revise os dados e tente novamente.</Alert></Grid>}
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
          <Controller name="video" control={control} render={({ field: { ref, ...field } }) => (
            <TextField {...field} inputRef={ref} label="URL do vídeo (opcional)" type="url" fullWidth error={Boolean(errors.video)} helperText={errors.video?.message} />
          )} />
        </Grid>
      </Grid>
    </Modal>
  );
}
