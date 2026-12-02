import { useRef, useState } from 'react';
import { isAxiosError } from 'axios';
import { Alert, Box, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import Modal from '../../components/Modal';
import { FinanceStudent, formatMoney, PaymentMethod, paymentMethods, removePayment, savePayment } from './financeApi';

interface Props {
  student: FinanceStudent;
  month: string;
  monthLabel: string;
  online: boolean;
  onClose: () => void;
  onSaved: (removed: boolean) => void;
}

function parseAmount(value: string) {
  const normalized = value.trim();
  if (!/^\d{1,7}([,.]\d{1,2})?$/.test(normalized)) return 0;
  const [reais, cents = ''] = normalized.split(/[,.]/);
  return Number(reais) * 100 + Number(cents.padEnd(2, '0'));
}

export default function PaymentForm({ student, month, monthLabel, online, onClose, onSaved }: Props) {
  const initialCents = student.payment?.amount_cents ?? student.monthly_fee_cents ?? 0;
  const [amount, setAmount] = useState(initialCents > 0 ? (initialCents / 100).toFixed(2).replace('.', ',') : '');
  const [method, setMethod] = useState<PaymentMethod | ''>(student.payment?.method ?? '');
  const [removing, setRemoving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const amountInput = useRef<HTMLInputElement>(null);
  const methodInput = useRef<HTMLInputElement>(null);
  const cents = parseAmount(amount);

  const handleSubmit = async () => {
    if (submitting || !online) return;
    setError('');
    if (!removing) {
      setSubmitted(true);
      if (!cents || !method) {
        (cents ? methodInput : amountInput).current?.focus();
        return;
      }
    }

    setSubmitting(true);
    try {
      if (removing) await removePayment(month, student.student_id);
      else if (method) await savePayment(month, student.student_id, { amount_cents: cents, method });
      onSaved(removing);
    } catch (requestError) {
      const unavailable = isAxiosError(requestError) && requestError.response?.status === 404;
      setError(unavailable
        ? 'Este aluno não está mais disponível para este mês. Feche o formulário e atualize a lista.'
        : 'Não foi possível salvar a alteração. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      title={removing ? 'Remover pagamento' : student.payment ? 'Editar pagamento' : 'Registrar pagamento'}
      handleClose={onClose}
      handleSubmit={handleSubmit}
      submitting={submitting}
      submitDisabled={!online}
      submitLabel={removing ? 'Confirmar remoção' : 'Salvar pagamento'}
    >
      <Stack spacing={2} sx={{ width: { sm: 380 }, maxWidth: '100%' }}>
        <Box>
          <Typography variant="h4" component="p" sx={{ overflowWrap: 'anywhere' }}>{student.name}</Typography>
          <Typography color="text.secondary">
            {monthLabel}
            {student.monthly_fee_cents !== null && ` · Mensalidade de ${formatMoney(student.monthly_fee_cents)}`}
          </Typography>
        </Box>
        {!online && <Alert severity="warning">Conecte-se à internet para salvar alterações.</Alert>}
        {error && <Alert severity="error">{error}</Alert>}
        {removing ? (
          <>
            <Alert severity="warning">O valor sairá do total recebido neste mês.</Alert>
            <Button autoFocus type="button" disabled={submitting} onClick={() => { setRemoving(false); setError(''); }}>
              Voltar à edição
            </Button>
          </>
        ) : (
          <>
            <TextField
              autoFocus
              label="Valor pago (R$)"
              inputRef={amountInput}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              error={submitted && !cents}
              helperText={submitted && !cents ? 'Informe um valor de R$ 0,01 a R$ 9.999.999,99.' : undefined}
              slotProps={{ htmlInput: { inputMode: 'decimal' } }}
              disabled={submitting}
              fullWidth
            />
            <TextField
              select
              label="Forma de pagamento"
              id="finance-payment-method"
              inputRef={methodInput}
              value={method}
              onChange={(event) => setMethod(event.target.value as PaymentMethod)}
              error={submitted && !method}
              helperText={submitted && !method ? 'Selecione a forma de pagamento.' : undefined}
              disabled={submitting}
              fullWidth
            >
              {Object.entries(paymentMethods).map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
            </TextField>
            {student.payment && <Button type="button" color="error" disabled={submitting} onClick={() => { setRemoving(true); setError(''); }} sx={{ alignSelf: 'flex-start' }}>Remover registro</Button>}
          </>
        )}
      </Stack>
    </Modal>
  );
}
