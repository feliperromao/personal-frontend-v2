import { useEffect, useState } from 'react';
import { yupResolver } from '@hookform/resolvers/yup';
import { Alert, Checkbox, FormControlLabel, Grid, InputAdornment, TextField } from '@mui/material';
import { Controller, useForm } from 'react-hook-form';
import * as yup from 'yup';
import Modal from '../../../components/Modal';
import { subscriptionResources } from '../../../domain/subscriptionPlans';
import { SubscriptionPlan, SubscriptionPlanInput } from '../../../domain/types';

interface SubscriptionFormProps {
  plan?: SubscriptionPlan;
  open: boolean;
  onClose: () => void;
  onSubmit: (plan: SubscriptionPlanInput) => Promise<void>;
}

const emptyPlan: SubscriptionPlanInput = {
  name: '',
  max_students: 1,
  max_exercises: 1,
  max_training: 1,
  unlimited_students: false,
  unlimited_exercises: false,
  unlimited_training: false,
  price_brl: 0,
};

const resourceLimit = (flag: typeof subscriptionResources[number]['unlimited'], singular: string) => (
  yup.number().when(flag, {
    is: true,
    then: (limit) => limit.strip(),
    otherwise: (limit) => limit.typeError('Informe um número.').integer('Use um número inteiro.')
      .min(1, `Informe pelo menos 1 ${singular}.`).required('Informe um limite.'),
  })
);

const schema: yup.ObjectSchema<SubscriptionPlanInput> = yup.object({
  name: yup.string().trim().required('Informe o nome do plano.'),
  max_students: resourceLimit('unlimited_students', 'aluno'),
  max_exercises: resourceLimit('unlimited_exercises', 'exercício'),
  max_training: resourceLimit('unlimited_training', 'treino'),
  unlimited_students: yup.boolean().required(),
  unlimited_exercises: yup.boolean().required(),
  unlimited_training: yup.boolean().required(),
  price_brl: yup.number().typeError('Informe um valor.').min(0, 'O preço não pode ser negativo.').required(),
});

export default function SubscriptionForm({ plan, open, onClose, onSubmit }: SubscriptionFormProps) {
  const [submitError, setSubmitError] = useState('');
  const { control, handleSubmit, reset, formState: { errors, isDirty, isSubmitting } } = useForm<SubscriptionPlanInput>({
    resolver: yupResolver(schema),
    defaultValues: emptyPlan,
    shouldFocusError: true,
  });

  useEffect(() => {
    if (!open) return;
    reset(plan ? {
      name: plan.name,
      max_students: plan.max_students,
      max_exercises: plan.max_exercises,
      max_training: plan.max_training,
      unlimited_students: plan.unlimited_students ?? false,
      unlimited_exercises: plan.unlimited_exercises ?? false,
      unlimited_training: plan.unlimited_training ?? false,
      price_brl: plan.price_brl,
    } : emptyPlan);
    setSubmitError('');
  }, [open, plan, reset]);

  const close = () => {
    if (isDirty && !window.confirm('Descartar as alterações deste plano?')) return;
    onClose();
  };

  const submit = handleSubmit(async (values) => {
    setSubmitError('');
    try {
      await onSubmit(values);
    } catch {
      setSubmitError('Não foi possível salvar. Revise os dados e tente novamente.');
    }
  });

  return (
    <Modal open={open} title={plan ? 'Editar plano' : 'Criar plano'} handleClose={close} handleSubmit={submit} submitting={isSubmitting}>
      <Grid container spacing={2} sx={{ pt: 0.5 }}>
        {submitError && <Grid item xs={12}><Alert severity="error">{submitError}</Alert></Grid>}
        <Grid item xs={12}>
          <Controller name="name" control={control} render={({ field }) => (
            <TextField {...field} autoFocus label="Nome do plano" required fullWidth error={Boolean(errors.name)} helperText={errors.name?.message} />
          )} />
        </Grid>
        {subscriptionResources.map(({ limit, unlimited, label }) => (
          <Grid item xs={12} sm={4} key={limit}>
            <Controller name={unlimited} control={control} render={({ field: flag }) => (
              <>
                <Controller name={limit} control={control} render={({ field: { ref, ...field }, fieldState: { error } }) => (
                  <TextField
                    {...field}
                    inputRef={ref}
                    value={flag.value || !Number.isFinite(field.value) ? '' : field.value}
                    label={`Máx. ${label.toLowerCase()}`}
                    type="number"
                    disabled={flag.value}
                    required={!flag.value}
                    fullWidth
                    error={!flag.value && Boolean(error)}
                    helperText={flag.value ? undefined : error?.message}
                    inputProps={{ min: 1, step: 1 }}
                    onChange={(event) => field.onChange(event.target.value === '' ? NaN : Number(event.target.value))}
                  />
                )} />
                <FormControlLabel
                  sx={{ m: 0, minHeight: 44 }}
                  control={<Checkbox name={flag.name} inputRef={flag.ref} checked={flag.value} onBlur={flag.onBlur} onChange={(_, checked) => flag.onChange(checked)} />}
                  label={`${label} ilimitados`}
                />
              </>
            )} />
          </Grid>
        ))}
        <Grid item xs={12} sm={6}>
          <Controller name="price_brl" control={control} render={({ field }) => (
            <TextField
              {...field}
              label="Valor de ativação"
              type="number"
              required
              fullWidth
              error={Boolean(errors.price_brl)}
              helperText={errors.price_brl?.message || 'Pagamento único ao ativar ou trocar para este plano. Informe zero para um plano gratuito.'}
              inputProps={{ min: 0, step: 0.01 }}
              InputProps={{ startAdornment: <InputAdornment position="start">R$</InputAdornment> }}
              onChange={(event) => field.onChange(Number(event.target.value))}
            />
          )} />
        </Grid>
      </Grid>
    </Modal>
  );
}
