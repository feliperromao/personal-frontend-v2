import { useState } from 'react';
import { EventAvailableOutlined } from '@mui/icons-material';
import { Alert, MenuItem, Stack, TextField, Typography } from '@mui/material';
import Modal from '../../../components/Modal';
import { activePlanTrial, formatTrialExpiry } from '../../../domain/planTrial';
import type { PersonalAccount, SubscriptionPlan } from '../../../domain/types';
import api from '../../@shared/api';
import { billingError } from '../../Billing/billingApi';

interface TrialFormProps {
  personal: PersonalAccount;
  plans: SubscriptionPlan[];
  onClose: () => void;
  onGranted: (personal: PersonalAccount) => void;
}

export default function TrialForm({ personal, plans, onClose, onGranted }: TrialFormProps) {
  const trial = activePlanTrial(personal.subscription_trial);
  const preferredPlan = trial?.subscription_id ?? personal.pending_subscription_id;
  const [planId, setPlanId] = useState(() => plans.find((plan) => plan.id === preferredPlan)?.id ?? (plans.length === 1 ? plans[0].id : ''));
  const [duration, setDuration] = useState('30');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [planError, setPlanError] = useState(false);

  const submit = async () => {
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      const { data } = await api.put<PersonalAccount>(`/personals/${personal.id}/trial`, {
        subscription_id: planId,
        duration_days: Number(duration),
      });
      onGranted(data);
    } catch (requestError) {
      setError(billingError(requestError, 'Não foi possível liberar o teste. Tente novamente.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open title="Liberar teste" handleClose={onClose} handleSubmit={submit} submitting={submitting} submitLabel="Liberar acesso" submitIcon={<EventAvailableOutlined />}>
      <Stack spacing={2} sx={{ width: { sm: 400 } }}>
        <div>
          <Typography variant="h5" sx={{ overflowWrap: 'anywhere' }}>{personal.name}</Typography>
          <Typography color="text.secondary">O acesso ao plano começa agora, sem cobrança, e termina automaticamente.</Typography>
        </div>
        {trial && <Typography variant="body2" color="text.secondary">Teste atual até {formatTrialExpiry(trial.expires_at, true)}. Ao confirmar, o novo período começa hoje.</Typography>}
        {error && <Alert severity="error">{error}</Alert>}
        <TextField
          autoFocus
          select
          required
          label="Plano para teste"
          value={planId}
          onChange={(event) => { setPlanId(event.target.value); setPlanError(false); }}
          onInvalid={() => setPlanError(true)}
          error={planError}
          helperText={planError ? 'Selecione o plano que será liberado.' : undefined}
          disabled={submitting}
        >
          {plans.map((plan) => <MenuItem key={plan.id} value={plan.id}>{plan.name}</MenuItem>)}
        </TextField>
        <TextField
          required
          type="number"
          label="Duração em dias"
          value={duration}
          onChange={(event) => setDuration(event.target.value)}
          inputProps={{ min: 1, step: 1 }}
          helperText="Dias corridos a partir da liberação."
          disabled={submitting}
        />
      </Stack>
    </Modal>
  );
}
