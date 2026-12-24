import { useEffect, useMemo, useRef, useState } from 'react';
import { yupResolver } from '@hookform/resolvers/yup';
import { AssignmentOutlined, FormatListNumbered, StraightenOutlined } from '@mui/icons-material';
import { Alert, Button, FormControlLabel, Grid, Stack, Switch, TextField, Typography } from '@mui/material';
import { Controller, useForm } from 'react-hook-form';
import * as yup from 'yup';
import Modal from '../../components/Modal';
import type { AnamnesisAnswers } from '../../domain/studentAnamnesis';
import type { MeasurementInput } from '../../domain/studentMeasurements';
import { User } from '../../domain/types';
import get_erros_message from '../../erros/get_erros_message';
import AnamnesisDialog from './AnamnesisDialog';
import MeasurementsDialog from './MeasurementsDialog';
import ShowTrainings from './ShowTrainings';
import { whatsappNumber } from './studentAccessWhatsapp';

interface StudentsFormProps {
  user?: User | null;
  isOpen: boolean;
  onSubmit: (values: StudentFormValues, drafts: StudentFormDrafts) => Promise<void> | void;
  handleClose: () => void;
}

const studentSchema = (editing: boolean) => yup.object({
  name: yup.string().trim().min(5, 'Informe pelo menos 5 caracteres.').required('Informe o nome.'),
  email: yup.string().email('Informe um e-mail válido.').required('Informe o e-mail.'),
  password: yup.string().test('password-required', 'Informe uma senha.', (value) => editing || Boolean(value)).test('password-size', 'A senha deve ter pelo menos 8 caracteres.', (value) => !value || value.length >= 8).default(''),
  confirm_password: yup.string()
    .test('confirmation-required', 'Repita a senha.', (value, { parent }) => Boolean(value) || (editing && !parent.password))
    .test('confirmation-match', 'As senhas não coincidem.', (value, { parent }) => !value || value === parent.password)
    .default(''),
  phone: yup.string().required('Informe o celular.').test(
    'whatsapp-number',
    'Informe um celular com DDD ou use + seguido do código do país.',
    (value) => editing || !value || Boolean(whatsappNumber(value)),
  ),
  birthdate: yup.string().required('Informe a data de nascimento.'),
  weight: yup.number().typeError('Informe um número.').min(1, 'Informe um peso válido.').required(),
  height: yup.number().typeError('Informe um número.').min(1, 'Informe uma altura válida.').required(),
  monthly_value_brl: yup.number().typeError('Informe um número.').min(0, 'O valor não pode ser negativo.').required(),
  blocked: yup.boolean().required(),
  show_workout_timer: yup.boolean().required(),
  show_anamnesis: yup.boolean().required(),
  show_measurements: yup.boolean().required(),
}).stripUnknown();

export type StudentFormValues = yup.InferType<ReturnType<typeof studentSchema>>;
export interface StudentFormDrafts {
  anamnesis?: AnamnesisAnswers;
  initialMeasurement?: MeasurementInput;
}

const emptyUser: StudentFormValues = {
  name: '', email: '', password: '', confirm_password: '', phone: '', birthdate: '',
  weight: 0, height: 0, monthly_value_brl: 0, blocked: false, show_workout_timer: false, show_anamnesis: false, show_measurements: false,
};

export default function StudentsForm({ user, isOpen, onSubmit, handleClose }: StudentsFormProps) {
  const editing = Boolean(user?.id);
  const [submitError, setSubmitError] = useState('');
  const submitErrorRef = useRef<HTMLDivElement>(null);
  const [anamnesisOpen, setAnamnesisOpen] = useState(false);
  const [anamnesisDraft, setAnamnesisDraft] = useState<AnamnesisAnswers>();
  const [anamnesisSaved, setAnamnesisSaved] = useState(false);
  const [measurementsOpen, setMeasurementsOpen] = useState(false);
  const [trainingsOpen, setTrainingsOpen] = useState(false);
  const [initialMeasurement, setInitialMeasurement] = useState<MeasurementInput>();
  const schema = useMemo(() => studentSchema(editing), [editing]);
  const { control, getValues, handleSubmit, reset, formState: { errors, isSubmitting, isDirty } } = useForm<StudentFormValues>({ resolver: yupResolver(schema), defaultValues: emptyUser, shouldFocusError: true });

  useEffect(() => {
    setAnamnesisOpen(false);
    setAnamnesisDraft(undefined);
    setAnamnesisSaved(false);
    setMeasurementsOpen(false);
    setTrainingsOpen(false);
    setInitialMeasurement(undefined);
    if (isOpen) {
      reset(user ? {
        ...emptyUser, ...user, password: '', confirm_password: '',
        show_workout_timer: user.show_workout_timer === true,
        show_anamnesis: user.show_anamnesis === true,
        show_measurements: user.show_measurements === true,
      } : emptyUser);
      setSubmitError('');
    }
  }, [isOpen, reset, user]);

  useEffect(() => {
    if (submitError) submitErrorRef.current?.focus();
  }, [submitError]);

  const close = () => {
    if ((isDirty || anamnesisDraft || initialMeasurement) && !window.confirm('Descartar as alterações deste aluno?')) return;
    handleClose();
  };

  const submit = handleSubmit(async (values) => {
    setSubmitError('');
    try { await onSubmit(values, { anamnesis: anamnesisDraft, initialMeasurement }); }
    catch (requestError: any) {
      const detail = requestError?.response?.data?.message;
      setSubmitError(detail?.length
        ? `Não foi possível salvar o aluno. ${get_erros_message(detail)}`
        : 'Não foi possível salvar o aluno. Tente novamente.');
    }
  });

  const field = (name: keyof StudentFormValues, label: string, options: { type?: string; required?: boolean; helperText?: string } = {}) => (
    <Controller name={name} control={control} render={({ field: input }) => (
      <TextField
        {...input}
        label={label}
        type={options.type}
        required={options.required !== false}
        fullWidth
        error={Boolean(errors[name])}
        helperText={errors[name]?.message ?? options.helperText}
        onChange={(event) => input.onChange(options.type === 'number' ? Number(event.target.value) : event.target.value)}
        InputLabelProps={options.type === 'date' ? { shrink: true } : undefined}
      />
    )} />
  );

  return (<>
    <Modal
      open={isOpen}
      title={editing ? 'Editar aluno' : 'Cadastrar aluno'}
      handleClose={close}
      handleSubmit={submit}
      submitting={isSubmitting}
    >
      <Grid container spacing={2} sx={{ pt: 0.5 }}>
        {submitError && <Grid item xs={12}><Alert ref={submitErrorRef} tabIndex={-1} severity="error">{submitError}</Alert></Grid>}
        {editing && (
          <Grid item xs={12}>
            <Button type="button" variant="outlined" startIcon={<FormatListNumbered />} disabled={isSubmitting} onClick={() => setTrainingsOpen(true)}>
              Treinos do aluno
            </Button>
          </Grid>
        )}
        <Grid item xs={12}>{field('name', 'Nome')}</Grid>
        <Grid item xs={12}>{field('email', 'E-mail', { type: 'email' })}</Grid>
        <Grid item xs={12} md={6}>{field('password', 'Senha', { type: 'password', required: !editing })}</Grid>
        <Grid item xs={12} md={6}>{field('confirm_password', 'Repetir senha', { type: 'password', required: !editing })}</Grid>
        <Grid item xs={12} md={6}>{field('phone', 'Celular', {
          type: 'tel',
          helperText: editing ? undefined : 'Informe o DDD do celular usado no WhatsApp.',
        })}</Grid>
        <Grid item xs={12} md={6}>{field('birthdate', 'Data de nascimento', { type: 'date' })}</Grid>
        <Grid item xs={12} md={4}>{field('weight', 'Peso (kg)', { type: 'number' })}</Grid>
        <Grid item xs={12} md={4}>{field('height', 'Altura (cm)', { type: 'number' })}</Grid>
        <Grid item xs={12} md={4}>{field('monthly_value_brl', 'Mensalidade (R$)', { type: 'number' })}</Grid>
        <Grid item xs={12}>
          <Controller name="blocked" control={control} render={({ field: input }) => (
            <FormControlLabel control={<Switch checked={!input.value} onChange={(event) => input.onChange(!event.target.checked)} />} label="Permitir acesso ao aplicativo" />
          )} />
          <Controller name="show_workout_timer" control={control} render={({ field: input }) => (
            <FormControlLabel
              control={<Switch checked={input.value} onChange={(_, checked) => input.onChange(checked)} />}
              label="Exibir tempo de treino"
              disabled={isSubmitting}
              sx={{ display: 'flex', width: 'fit-content', minHeight: 44 }}
            />
          )} />
        </Grid>
        <Grid item xs={12}>
          <Stack spacing={1} useFlexGap sx={{ pt: 2, borderTop: 1, borderColor: 'divider', alignItems: 'flex-start' }}>
            <Button
              type="button"
              variant="outlined"
              startIcon={<AssignmentOutlined />}
              disabled={isSubmitting}
              onClick={() => setAnamnesisOpen(true)}
            >
              {editing || anamnesisDraft ? 'Abrir anamnese' : 'Preencher anamnese'}
            </Button>
            {anamnesisDraft && <Typography role="status" variant="body2" color="text.secondary">A ficha será salva com o cadastro.</Typography>}
            {anamnesisSaved && <Typography role="status" variant="body2" color="success.main">Anamnese salva.</Typography>}
            <Controller name="show_anamnesis" control={control} render={({ field: input }) => (
              <FormControlLabel
                control={<Switch checked={input.value} onChange={(_, checked) => input.onChange(checked)} />}
                label="Liberar anamnese para o aluno"
                disabled={isSubmitting}
                sx={{ display: 'flex', width: 'fit-content', minHeight: 44 }}
              />
            )} />
          </Stack>
        </Grid>
        <Grid item xs={12}>
          <Stack spacing={1} useFlexGap sx={{ pt: 2, borderTop: 1, borderColor: 'divider', alignItems: 'flex-start' }}>
            <Button
              type="button"
              variant="outlined"
              startIcon={<StraightenOutlined />}
              disabled={isSubmitting}
              onClick={() => setMeasurementsOpen(true)}
            >
              Medidas corporais
            </Button>
            {initialMeasurement && <Typography role="status" variant="body2" color="text.secondary">O registro será salvo com o cadastro.</Typography>}
            <Controller name="show_measurements" control={control} render={({ field: input }) => (
              <FormControlLabel
                control={<Switch checked={input.value} onChange={(_, checked) => input.onChange(checked)} />}
                label="Liberar medidas para o aluno"
                disabled={isSubmitting}
                sx={{ display: 'flex', width: 'fit-content', minHeight: 44 }}
              />
            )} />
          </Stack>
        </Grid>
      </Grid>
    </Modal>
    {isOpen && trainingsOpen && user?.id && (
      <ShowTrainings key={user.id} studentId={user.id} studentName={user.name} handleClose={() => setTrainingsOpen(false)} />
    )}
    {isOpen && anamnesisOpen && (
      <AnamnesisDialog
        studentId={user?.id}
        studentName={getValues('name').trim()}
        draft={anamnesisDraft}
        onClose={() => setAnamnesisOpen(false)}
        onSave={(answers) => {
          if (editing) setAnamnesisSaved(true);
          else setAnamnesisDraft(answers);
          setAnamnesisOpen(false);
        }}
      />
    )}
    {isOpen && measurementsOpen && (
      <MeasurementsDialog
        studentId={user?.id}
        studentName={getValues('name').trim()}
        draft={initialMeasurement}
        onClose={() => setMeasurementsOpen(false)}
        onDraft={(measurement) => {
          setInitialMeasurement(measurement);
          setMeasurementsOpen(false);
        }}
      />
    )}
  </>);
}
