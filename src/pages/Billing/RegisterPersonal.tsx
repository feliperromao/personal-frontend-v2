import { storeBrowserSession } from '../../auth/sessionUser';
import { useCallback, useEffect, useState } from 'react';
import { yupResolver } from '@hookform/resolvers/yup';
import { Alert, Box, Button, Stack, TextField, Typography } from '@mui/material';
import { Controller, useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import * as yup from 'yup';
import RecaptchaNotice from '../../auth/RecaptchaNotice';
import { recaptchaErrorMessage, useRecaptcha } from '../../auth/recaptcha';
import PasswordField from '../../components/forms/PasswordField';
import type { SubscriptionPlan, User } from '../../domain/types';
import { usePwa } from '../../platform/PwaContext';
import api from '../@shared/api';
import BillingLayout, { billingColumns } from './BillingLayout';
import PlanOptions from './PlanOptions';
import { billingError, openCheckout } from './billingApi';

const fields = [
  { name: 'name', label: 'Nome completo', type: 'text', autoComplete: 'name' },
  { name: 'email', label: 'E-mail', type: 'email', autoComplete: 'email' },
  { name: 'phone', label: 'Celular com DDD', type: 'tel', autoComplete: 'tel' },
  { name: 'password', label: 'Senha', type: 'password', autoComplete: 'new-password' },
  { name: 'confirmation', label: 'Repetir senha', type: 'password', autoComplete: 'new-password' },
] as const;

const schema = yup.object({
  name: yup.string().trim().min(5, 'Informe pelo menos 5 caracteres.').max(120).required('Informe seu nome.'),
  email: yup.string().trim().email('Informe um e-mail válido.').max(254).required('Informe seu e-mail.'),
  phone: yup.string().trim().matches(/^\+?(?=(?:\D*\d){10})[\d ()-]{10,23}$/, 'Informe um celular com DDD.').required('Informe seu celular.'),
  password: yup.string().min(8, 'Use pelo menos 8 caracteres.').test('password-length', 'Use uma senha mais curta.', (value) => !value || new TextEncoder().encode(value).length <= 72).required('Crie uma senha.'),
  confirmation: yup.string().oneOf([yup.ref('password')], 'As senhas não coincidem.').required('Repita sua senha.'),
  subscription_id: yup.string().required('Selecione um plano.'),
});

export default function RegisterPersonal() {
  const { online } = usePwa();
  const getRecaptchaToken = useRecaptcha('register_personal', online);
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const requestedPlanId = query.get('plano');
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const { control, getValues, handleSubmit, setValue, watch, formState: { errors, isSubmitting } } = useForm<yup.InferType<typeof schema>>({
    resolver: yupResolver(schema),
    defaultValues: { name: '', email: '', phone: '', password: '', confirmation: '', subscription_id: '' },
  });

  const loadPlans = useCallback(async (signal?: AbortSignal) => {
    setLoadError(false);
    setLoading(true);
    try {
      const { data } = await api.get<SubscriptionPlan[]>('/billing/plans', { signal });
      if (signal?.aborted) return;
      setPlans(data);
      const selectedId = getValues('subscription_id');
      if (!data.some((plan) => plan.id === selectedId)) {
        setValue('subscription_id', data.find((plan) => plan.id === requestedPlanId)?.id ?? '');
      }
    } catch {
      if (!signal?.aborted) setLoadError(true);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [getValues, requestedPlanId, setValue]);

  useEffect(() => {
    const controller = new AbortController();
    void loadPlans(controller.signal);
    return () => controller.abort();
  }, [loadPlans]);

  const plan = plans.find((option) => option.id === watch('subscription_id'));
  const unavailableLinkedPlan = requestedPlanId && !plan && plans.length > 0
    && !plans.some((option) => option.id === requestedPlanId);
  const submit = handleSubmit(async ({ confirmation: _confirmation, ...values }) => {
    if (!online) return;
    setSubmitError('');
    try {
      const recaptcha_token = await getRecaptchaToken();
      const { data } = await api.post<{ access_token: string; user: User }>('/auth/register-personal', { ...values, recaptcha_token });
      storeBrowserSession(data);
      if (data.user.subscription_id) {
        navigate('/', { replace: true });
        return;
      }
      try {
        if (data.user.pending_subscription_id && await openCheckout(data.user.pending_subscription_id)) return;
        navigate('/assinatura', { replace: true });
      } catch (error) {
        navigate('/assinatura', { replace: true, state: { error: billingError(error, 'Sua conta foi criada. Tente abrir o pagamento novamente.') } });
      }
    } catch (error) {
      setSubmitError(recaptchaErrorMessage(error) ?? billingError(error, 'Não foi possível criar sua conta. Tente novamente.'));
    }
  });

  return (
    <BillingLayout
      title="Crie sua conta de personal"
      description="Preencha seus dados e escolha um plano para começar a usar o MyPersonal.App."
      action={<Button component={Link} to="/login" sx={{ px: 1 }}>Já tenho conta</Button>}
    >
      {!online && <Alert severity="warning" sx={{ mb: 3 }}>Conecte-se à internet para criar sua conta.</Alert>}
      <Box component="form" noValidate onSubmit={submit} sx={billingColumns}>
        <Stack component="section" spacing={2} aria-labelledby="registration-details">
          <Typography id="registration-details" component="h2" variant="h4">Seus dados</Typography>
          {fields.map(({ name, type, ...props }) => {
            const Input = type === 'password' ? PasswordField : TextField;
            return <Controller key={name} name={name} control={control} render={({ field: { ref, ...field } }) => (
              <Input {...field} {...props} type={type} inputRef={ref} required disabled={isSubmitting} error={Boolean(errors[name])}
                helperText={errors[name]?.message || (name === 'password' ? 'No mínimo 8 caracteres.' : undefined)}
                sx={{
                  '& .MuiOutlinedInput-root': { bgcolor: 'background.paper' },
                  '& .MuiOutlinedInput-root:not(.Mui-focused, .Mui-error, .Mui-disabled) fieldset': { borderColor: 'text.secondary' },
                }} />
            )} />;
          })}
        </Stack>
        <Stack component="section" spacing={2} aria-labelledby="registration-plans">
          <Typography id="registration-plans" component="h2" variant="h4">Escolha seu plano</Typography>
          {loading && <Typography role="status" color="text.secondary">Carregando planos…</Typography>}
          {loadError && <Alert severity="error" action={<Button color="inherit" onClick={() => loadPlans()}>Tentar novamente</Button>}>Não foi possível carregar os planos.</Alert>}
          {!loading && !loadError && plans.length === 0 && <Alert severity="info">Ainda não há planos disponíveis para cadastro.</Alert>}
          {!loading && !loadError && unavailableLinkedPlan && <Alert severity="info">O plano deste link saiu do catálogo. Escolha um dos planos disponíveis.</Alert>}
          {plans.length > 0 && (
            <Controller name="subscription_id" control={control} render={({ field }) => (
              <PlanOptions labelledBy="registration-plans" plans={plans} value={field.value} onChange={field.onChange} inputRef={field.ref} disabled={isSubmitting} error={errors.subscription_id?.message} />
            )} />
          )}
          {submitError && <Alert severity="error">{submitError}</Alert>}
          <Button type="submit" variant="contained" size="large" disabled={!online || loading || loadError || isSubmitting || !plans.length}>
            {isSubmitting ? 'Criando conta…' : plan && plan.price_brl > 0 ? 'Criar conta e ir para o pagamento' : 'Criar conta'}
          </Button>
          {plan && plan.price_brl > 0 && <Typography variant="body2" color="text.secondary">Pague uma vez por Pix ou cartão na Asaas. O acesso é liberado após a confirmação.</Typography>}
          <RecaptchaNotice />
        </Stack>
      </Box>
    </BillingLayout>
  );
}
