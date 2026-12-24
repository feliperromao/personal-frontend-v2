import { useCallback, useEffect, useState } from 'react';
import { ArrowForward, LogoutOutlined, Refresh } from '@mui/icons-material';
import { Alert, Box, Button, Divider, LinearProgress, linearProgressClasses, Paper, Stack, Typography } from '@mui/material';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import PasswordChangeNotice from '../../auth/PasswordChangeNotice';
import { activePlanTrial, formatTrialExpiry } from '../../domain/planTrial';
import { subscriptionResources } from '../../domain/subscriptionPlans';
import type { SubscriptionPlan } from '../../domain/types';
import { usePwa } from '../../platform/PwaContext';
import api from '../@shared/api';
import BillingLayout, { billingColumns } from './BillingLayout';
import PlanOptions, { planLimits, planPrice } from './PlanOptions';
import { billingError, openCheckout, updateStoredPlan } from './billingApi';
import type { BillingStatus, BillingUsage } from './billingApi';

function PlanUsage({ plan, usage }: { plan: SubscriptionPlan; usage: BillingUsage }) {
  return (
    <Stack spacing={1.25} sx={{ my: 1.5 }}>
      {subscriptionResources.map(({ usage: resource, limit, unlimited, label }) => {
        const used = usage[resource];
        const max = plan[limit];
        const isUnlimited = plan[unlimited];
        const percentage = max > 0 ? Math.min(100, (used / max) * 100) : 100;
        const barColor = percentage > 90 ? 'error.main'
          : percentage > 75 ? '#947700'
          : 'success.main';
        return (
          <Box key={resource}>
            <Stack direction="row" justifyContent="space-between" flexWrap="wrap" columnGap={1}>
              <Typography variant="body2">{label}</Typography>
              <Typography variant="body2" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                {isUnlimited ? `${used} · Sem limite` : `${used}/${max}`}
              </Typography>
            </Stack>
            {!isUnlimited && (
              <LinearProgress
                variant="determinate"
                value={percentage}
                aria-label={`Uso de ${label.toLowerCase()}`}
                aria-valuetext={`${used} de ${max}`}
                sx={{
                  mt: 0.5, height: 5, borderRadius: 1, bgcolor: 'divider',
                  [`& .${linearProgressClasses.bar}`]: { bgcolor: barColor },
                }}
              />
            )}
          </Box>
        );
      })}
    </Stack>
  );
}

function PlanSummary({ label, plan, value, trialUntil, usage }: {
  label: string;
  plan: SubscriptionPlan;
  value?: number | null;
  trialUntil?: string;
  usage?: BillingUsage | null;
}) {
  return (
    <Box>
      <Typography component="h2" variant="h4">{label}</Typography>
      <Stack direction="row" flexWrap="wrap" justifyContent="space-between" gap={1} sx={{ mt: 1 }}>
        <Typography variant="h5" sx={{ overflowWrap: 'anywhere' }}>{plan.name}</Typography>
        <Typography variant="h5" sx={{ fontVariantNumeric: 'tabular-nums' }}>{trialUntil ? 'Sem cobrança' : planPrice(value ?? plan.price_brl)}</Typography>
      </Stack>
      {usage
        ? <PlanUsage plan={plan} usage={usage} />
        : <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{planLimits(plan)}</Typography>}
      {trialUntil && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>Acesso disponível até {formatTrialExpiry(trialUntil, true)}.</Typography>}
    </Box>
  );
}

export default function PersonalBilling() {
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useSearchParams();
  const { online } = usePwa();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [status, setStatus] = useState<BillingStatus>();
  const [selection, setSelection] = useState<string>();
  const [error, setError] = useState((location.state as { error?: string } | null)?.error || '');
  const [loadError, setLoadError] = useState(false);
  const [working, setWorking] = useState(false);
  const [cancelRequested, setCancelRequested] = useState(false);
  const [updated, setUpdated] = useState(false);

  const refreshStatus = useCallback(async (signal?: AbortSignal) => {
    const token = localStorage.getItem('auth-token');
    const { data } = await api.get<BillingStatus>('/billing/me', { signal });
    if (signal?.aborted) return;
    updateStoredPlan(data, token);
    setStatus(data);
    if (data.checkout_state !== 'open') setCancelRequested(false);
  }, []);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoadError(false);
    try {
      const token = localStorage.getItem('auth-token');
      const [catalog, billing] = await Promise.all([
        api.get<SubscriptionPlan[]>('/billing/plans', { signal }),
        api.get<BillingStatus>('/billing/me', { signal }),
      ]);
      if (signal?.aborted) return;
      setPlans(catalog.data);
      updateStoredPlan(billing.data, token);
      setStatus(billing.data);
    } catch {
      if (!signal?.aborted) setLoadError(true);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const checkoutState = status?.checkout_state;
  const open = checkoutState === 'open';
  const creating = checkoutState === 'creating';
  useEffect(() => {
    if (!online || (!open && !creating)) return;
    const controller = new AbortController();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshStatus(controller.signal).catch(() => {});
    }, 4_000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [creating, online, open, refreshStatus]);

  const trial = activePlanTrial(status?.subscription_trial);
  const active = plans.find((option) => option.id === (trial?.subscription_id ?? status?.subscription_id));
  const pending = plans.find((option) => option.id === status?.pending_plan_id);
  const buyingTrialPlan = trial && pending?.id === trial.subscription_id && !open && !creating;
  const current = status?.pending_plan_id ?? status?.subscription_id ?? '';
  const selected = plans.find((option) => option.id === (selection ?? current));
  const changed = Boolean(selected && selected.id !== current);
  const callback = status?.checkout_reference === query.get('ref') ? query.get('checkout') : null;
  const waiting = open && callback === 'retorno';
  const waitingForClose = open && (callback === 'cancelado' || callback === 'expirado');
  const confirmed = checkoutState === 'paid' && Boolean(callback);

  const act = async (operation: () => Promise<void>) => {
    setWorking(true);
    setError('');
    try {
      await operation();
    } catch (requestError) {
      setError(billingError(requestError, 'Não foi possível concluir a solicitação. Tente novamente.'));
    } finally {
      setWorking(false);
    }
  };

  const submit = () => act(async () => {
    let pendingId = status?.pending_plan_id;
    setQuery({}, { replace: true });
    if (changed && selected) {
      const token = localStorage.getItem('auth-token');
      const { data } = await api.put<BillingStatus>('/billing/plan', { subscription_id: selected.id });
      updateStoredPlan(data, token);
      setStatus(data);
      setSelection(undefined);
      setUpdated(!data.pending_plan_id);
      pendingId = data.pending_plan_id;
    }
    if (pendingId && !(await openCheckout(pendingId))) {
      await refreshStatus();
      setUpdated(true);
    }
  });

  const cancel = () => act(async () => {
    const token = localStorage.getItem('auth-token');
    const { data } = await api.post<BillingStatus>('/billing/checkout/cancel');
    updateStoredPlan(data, token);
    setStatus(data);
    setCancelRequested(data.checkout_state === 'open');
  });

  const logout = () => {
    localStorage.removeItem('auth-token');
    localStorage.removeItem('user');
    navigate('/login', { replace: true });
  };

  const choosePlan = status?.can_change_plan && plans.length > 0;
  return (
    <BillingLayout
      title={status?.pending_plan_id && !active ? 'Ative seu plano' : 'Seu plano'}
      description={status?.pending_plan_id && !active
        ? 'Conclua o pagamento para liberar o acesso ao MyPersonal.App.'
        : 'Consulte seu plano e escolha a capacidade que atende à sua rotina.'}
      action={<Button startIcon={<LogoutOutlined />} onClick={logout}>Sair</Button>}
    >
      <Stack spacing={2} sx={{ '&:not(:empty)': { mb: 3 } }}>
        <PasswordChangeNotice />
        {!online && <Alert severity="warning">Conecte-se à internet para gerenciar seu plano.</Alert>}
        {error && <Alert severity="error">{error}</Alert>}
        {loadError && <Alert severity="error" action={<Button color="inherit" onClick={() => load()}>Tentar novamente</Button>}>Não foi possível carregar sua assinatura.</Alert>}
        {!loadError && !status && <Typography role="status" color="text.secondary">Carregando sua assinatura…</Typography>}
        {(confirmed || updated) && <Alert severity="success" role="status">{confirmed ? 'Pagamento confirmado. Seu plano está ativo.' : 'Seu plano foi atualizado.'}</Alert>}
        {status?.subscription_trial && !trial && !active && <Alert severity="info">Seu período de teste terminou. Ative um plano para voltar ao aplicativo.</Alert>}
        {waiting && !cancelRequested && <Alert severity="info" role="status">Aguardando a confirmação do pagamento pela Asaas. Esta página atualiza automaticamente.</Alert>}
        {(cancelRequested || waitingForClose) && <Alert severity="info" role="status">Aguardando a Asaas confirmar o encerramento do checkout.</Alert>}
        {creating && <Alert severity="info" role="status">Aguarde enquanto o checkout é preparado.</Alert>}
        {checkoutState === 'canceled' && <Alert severity="warning">O checkout foi cancelado. Você pode iniciar outro pagamento.</Alert>}
        {checkoutState === 'expired' && <Alert severity="warning">O checkout expirou. Gere um novo link para pagar.</Alert>}
      </Stack>
      {status && !loadError && (
        <Box sx={choosePlan ? billingColumns : { maxWidth: 520 }}>
          <Stack spacing={2}>
            <Paper variant="outlined" sx={{ p: { xs: 2.5, sm: 3 } }}>
              <Stack spacing={2} divider={<Divider flexItem />}>
                {active && <PlanSummary label={trial ? 'Plano em teste' : 'Plano atual'} plan={active} trialUntil={trial?.expires_at} usage={status.usage} />}
                {pending && !buyingTrialPlan && <PlanSummary label={trial ? 'Plano disponível para compra' : active ? 'Troca aguardando pagamento' : 'Plano selecionado'} plan={pending} value={status.checkout_value} />}
                {!active && !pending && <Typography color="text.secondary">Você ainda não tem um plano associado.</Typography>}
                {active && pending && !trial && <Typography variant="body2" color="text.secondary">Seu plano atual segue ativo até a confirmação do pagamento.</Typography>}
              </Stack>
            </Paper>
            {active && <Button component={Link} to="/" variant={confirmed || trial ? 'contained' : 'outlined'}>Ir para o aplicativo</Button>}
            {pending && !changed && !waiting && !waitingForClose && !cancelRequested && (
              <Button variant={trial ? 'outlined' : 'contained'} size="large" endIcon={<ArrowForward />} onClick={submit} disabled={working || creating || !online}>
                {working ? 'Aguarde…' : open ? 'Continuar pagamento na Asaas' : pending.price_brl === 0 ? 'Ativar plano gratuito' : buyingTrialPlan ? `Comprar plano por ${planPrice(pending.price_brl)}` : 'Ir para o pagamento na Asaas'}
              </Button>
            )}
            {open && (
              <Stack direction="row" flexWrap="wrap" gap={1}>
                <Button startIcon={<Refresh />} disabled={!online || working} onClick={() => act(() => refreshStatus())}>Verificar status</Button>
                {!waiting && !waitingForClose && !cancelRequested && <Button disabled={!online || working} onClick={cancel}>Cancelar checkout</Button>}
              </Stack>
            )}
          </Stack>
          {choosePlan && (
            <Stack component="section" spacing={2} aria-labelledby="billing-options">
              <Typography id="billing-options" component="h2" variant="h4">{trial ? 'Escolher plano' : active ? 'Trocar de plano' : 'Escolher outro plano'}</Typography>
              <PlanOptions labelledBy="billing-options" plans={plans} activePlanId={status.subscription_id} value={selected?.id ?? ''} onChange={(id) => { setUpdated(false); setSelection(id); }} disabled={working || !online} />
              <Button variant="contained" size="large" disabled={!changed || working || !online} onClick={submit}>
                {working && changed ? 'Aguarde…' : !changed ? 'Selecione outro plano' : selected?.id === status.subscription_id && pending ? 'Manter plano atual' : selected && selected.price_brl > 0 ? 'Continuar para o pagamento' : 'Ativar plano gratuito'}
              </Button>
            </Stack>
          )}
        </Box>
      )}
    </BillingLayout>
  );
}
