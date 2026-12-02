import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, SearchOutlined } from '@mui/icons-material';
import {
  Alert, Box, Button, IconButton, InputAdornment, Paper, Skeleton, Stack, TextField, Typography,
} from '@mui/material';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { ptBR } from '@mui/x-date-pickers/locales';
import dayjs from 'dayjs';
import 'dayjs/locale/pt-br';
import { Link } from 'react-router-dom';
import { handleOpenNotification, SNACKBAR_TYPES } from '../../components/MySnackbar';
import Template from '../../components/Template';
import { usePwa } from '../../platform/PwaContext';
import { fetchMonthlyFinance, FinanceStudent, formatMoney } from './financeApi';
import PaymentForm from './PaymentForm';
import PaymentList from './PaymentList';

type Report = Awaited<ReturnType<typeof fetchMonthlyFinance>>;
type ReportState = { month: string; data: Report } | { month: string; error: true };

const minMonth = dayjs('1900-01-01');
const maxMonth = dayjs('2099-12-01');
const datePickerText = {
  ...ptBR.components.MuiLocalizationProvider.defaultProps.localeText,
  openDatePickerDialogue: () => 'Escolher mês de referência',
};

const normalizeSearch = (value: string) =>
  value.trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '');

function FinanceTotals({ totals }: { totals: Report['totals'] }) {
  const items = [
    { label: 'Faturamento previsto', value: formatMoney(totals.expected_cents) },
    { label: 'Total recebido', value: formatMoney(totals.received_cents) },
    { label: 'Alunos sem pagamento', value: `${totals.unpaid_count} de ${totals.active_count}` },
  ];

  return (
    <Paper variant="outlined">
      <Box
        component="dl"
        sx={{ m: 0, display: 'grid', gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))' } }}
      >
        {items.map(({ label, value }, index) => (
          <Box
            key={label}
            sx={{
              px: { xs: 2, md: 3 }, py: { xs: 1.75, md: 2.5 },
              border: '0 solid',
              borderColor: 'divider',
              borderLeftWidth: { xs: index === 1 ? 1 : 0, sm: index ? 1 : 0 },
              borderTopWidth: { xs: index === 2 ? 1 : 0, sm: 0 },
              gridColumn: { xs: index === 2 ? 'span 2' : 'auto', sm: 'auto' },
              display: 'flex',
              flexDirection: { xs: index === 2 ? 'row' : 'column', sm: 'column' },
              justifyContent: 'space-between', alignItems: 'baseline', gap: 0.5,
            }}
          >
            <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
            <Typography
              component="dd"
              sx={{ m: 0, mt: { sm: 0.5 }, fontSize: { xs: index === 2 ? '1.1rem' : '1.45rem', md: '1.85rem' }, fontWeight: 750, lineHeight: 1.15, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}
            >
              {value}
            </Typography>
          </Box>
        ))}
      </Box>
    </Paper>
  );
}

export default function Finance() {
  const { online } = usePwa();
  const [selectedMonth, setSelectedMonth] = useState(() => dayjs().startOf('month'));
  const [report, setReport] = useState<ReportState>();
  const [reload, setReload] = useState(0);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<FinanceStudent>();
  const month = selectedMonth.format('YYYY-MM');
  const monthLabel = selectedMonth.locale('pt-br').format('MMMM [de] YYYY');
  const monthReport = report?.month === month ? report : undefined;
  const data = monthReport && 'data' in monthReport ? monthReport.data : undefined;
  const searchTerm = normalizeSearch(search);
  const filtered = data?.students.filter((student) => normalizeSearch(student.name).includes(searchTerm)) ?? [];

  useEffect(() => {
    const request = new AbortController();
    fetchMonthlyFinance(month, request.signal)
      .then((data) => { if (!request.signal.aborted) setReport({ month, data }); })
      .catch(() => { if (!request.signal.aborted) setReport({ month, error: true }); });
    return () => request.abort();
  }, [month, reload]);

  const refresh = () => {
    setReport(undefined);
    setReload((previous) => previous + 1);
  };

  return (
    <Template pageName="Financeiro" type="PERSONAL">
      <Stack spacing={{ xs: 2.5, md: 3.5 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'flex-end' }} gap={2}>
          <Box>
            <Typography component="h2" variant="h2" sx={{ fontSize: { xs: '1.75rem', sm: '2rem', lg: '3rem' } }}>Faturamento mensal</Typography>
            <Typography color="text.secondary" sx={{ mt: 0.75, maxWidth: '52ch' }}>
              A previsão usa as mensalidades atuais dos alunos ativos cadastrados até o mês selecionado.
            </Typography>
          </Box>
          <Stack direction="row" alignItems="center" spacing={0.5} sx={{ alignSelf: { xs: 'flex-start', sm: 'auto' }, flexShrink: 0 }}>
            <IconButton
              aria-label="Mês anterior"
              disabled={!selectedMonth.isAfter(minMonth, 'month')}
              onClick={() => setSelectedMonth((value) => value.subtract(1, 'month'))}
            >
              <ChevronLeft />
            </IconButton>
            <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="pt-br" localeText={datePickerText}>
              <DatePicker
                label="Mês de referência"
                views={['year', 'month']}
                openTo="month"
                format="MM/YYYY"
                value={selectedMonth}
                minDate={minMonth}
                maxDate={maxMonth.endOf('month')}
                onChange={(value, context) => {
                  if (value?.isValid() && !context.validationError) setSelectedMonth(value.startOf('month'));
                }}
                slotProps={{ textField: { size: 'small', sx: { width: 166, bgcolor: 'background.paper', borderRadius: 1 } } }}
              />
            </LocalizationProvider>
            <IconButton
              aria-label="Próximo mês"
              disabled={!selectedMonth.isBefore(maxMonth, 'month')}
              onClick={() => setSelectedMonth((value) => value.add(1, 'month'))}
            >
              <ChevronRight />
            </IconButton>
          </Stack>
        </Stack>

        {!monthReport && (
          <Box role="status" aria-label="Carregando faturamento" sx={{ display: 'grid', gap: 2 }}>
            <Skeleton variant="rounded" height={112} />
            <Skeleton variant="rounded" height={180} />
          </Box>
        )}
        {monthReport && 'error' in monthReport && (
          <Alert severity="error" action={<Button color="inherit" disabled={!online} onClick={refresh}>Tentar novamente</Button>}>
            Não foi possível carregar o faturamento deste mês.
          </Alert>
        )}

        {data && (
          <>
            <FinanceTotals totals={data.totals} />
            <Box component="section" aria-labelledby="finance-payments-title">
              <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }} justifyContent="space-between" spacing={1.5} sx={{ mb: 2 }}>
                <Typography id="finance-payments-title" component="h3" variant="h3">Pagamentos por aluno</Typography>
                {data.students.length > 0 && (
                  <TextField
                    type="search"
                    size="small"
                    label="Buscar aluno"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    sx={{ bgcolor: 'background.paper', borderRadius: 1, width: { sm: 236 } }}
                    slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchOutlined fontSize="small" /></InputAdornment> } }}
                  />
                )}
              </Stack>

              {filtered.length > 0 ? <PaymentList students={filtered} online={online} onEdit={setEditing} /> : (
                <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
                  {data.students.length > 0 ? (
                    <>
                      <Typography fontWeight={700}>Nenhum aluno encontrado</Typography>
                      <Button onClick={() => setSearch('')} sx={{ mt: 0.5, px: 1 }}>Limpar busca</Button>
                    </>
                  ) : (
                    <>
                      <Typography fontWeight={700}>Nenhum aluno disponível neste mês</Typography>
                      <Typography color="text.secondary">Cadastre um aluno ou selecione outro mês para ver os pagamentos.</Typography>
                      <Button component={Link} to="/students" sx={{ mt: 0.5, px: 1 }}>Ir para Alunos</Button>
                    </>
                  )}
                </Paper>
              )}
            </Box>
          </>
        )}
      </Stack>

      {editing && (
        <PaymentForm
          student={editing}
          month={month}
          monthLabel={monthLabel}
          online={online}
          onClose={() => setEditing(undefined)}
          onSaved={(removed) => {
            setEditing(undefined);
            setReload((previous) => previous + 1);
            handleOpenNotification(removed ? 'Registro de pagamento removido.' : 'Pagamento salvo.', SNACKBAR_TYPES.success);
          }}
        />
      )}
    </Template>
  );
}
