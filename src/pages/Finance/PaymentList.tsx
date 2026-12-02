import { CheckCircleOutline, EditOutlined } from '@mui/icons-material';
import {
  Box, Button, Chip, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography,
  useMediaQuery, useTheme,
} from '@mui/material';
import { FinanceStudent, formatMoney, paymentMethods } from './financeApi';

interface Props {
  students: FinanceStudent[];
  online: boolean;
  onEdit: (student: FinanceStudent) => void;
}

const moneyStyle = { whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' } as const;

function PaymentStatus({ paid }: { paid: boolean }) {
  if (paid) return <Chip size="small" icon={<CheckCircleOutline />} label="Pago" color="success" variant="outlined" />;
  return <Chip size="small" label="Pendente" variant="outlined" sx={{ color: 'text.secondary', borderColor: 'divider' }} />;
}

function PaymentAction({ student, online, onEdit }: Pick<Props, 'online' | 'onEdit'> & { student: FinanceStudent }) {
  const label = student.payment ? 'Editar pagamento' : 'Registrar pagamento';
  return (
    <Button
      aria-label={`${label} de ${student.name}`}
      startIcon={student.payment ? <EditOutlined /> : undefined}
      variant={student.payment ? 'text' : 'outlined'}
      disabled={!online}
      onClick={() => onEdit(student)}
      sx={{ px: 1.5, whiteSpace: 'nowrap' }}
    >
      {student.payment ? 'Editar' : 'Registrar pagamento'}
    </Button>
  );
}

function StudentName({ student }: { student: FinanceStudent }) {
  return (
    <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
      <Typography fontWeight={750} lineHeight={1.25}>{student.name}</Typography>
      {!student.active && <Typography variant="body2" color="text.secondary">Aluno inativo</Typography>}
    </Box>
  );
}

export default function PaymentList({ students, online, onEdit }: Props) {
  const theme = useTheme();
  const compact = useMediaQuery(theme.breakpoints.down('lg'));

  if (compact) {
    return (
      <Box component="ul" aria-label="Pagamentos por aluno" sx={{ p: 0, m: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: { sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1.5 }}>
        {students.map((student) => (
          <Paper component="li" variant="outlined" key={student.student_id} sx={{ p: 2, display: 'flex', flexDirection: 'column' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
              <StudentName student={student} />
              <PaymentStatus paid={!!student.payment} />
            </Stack>
            <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, m: 0, mt: 1.5 }}>
              <Box component="div">
                <Typography component="dt" variant="body2" color="text.secondary">Mensalidade</Typography>
                <Typography component="dd" sx={{ m: 0, ...moneyStyle }}>
                  {student.monthly_fee_cents === null ? '—' : formatMoney(student.monthly_fee_cents)}
                </Typography>
              </Box>
              <Box component="div">
                <Typography component="dt" variant="body2" color="text.secondary">Valor pago</Typography>
                <Typography component="dd" sx={{ m: 0, fontWeight: 700, ...moneyStyle }}>
                  {student.payment ? formatMoney(student.payment.amount_cents) : '—'}
                </Typography>
                {student.payment && <Typography component="dd" variant="body2" color="text.secondary" sx={{ m: 0 }}>{paymentMethods[student.payment.method]}</Typography>}
              </Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 'auto', pt: 1 }}>
              <PaymentAction student={student} online={online} onEdit={onEdit} />
            </Box>
          </Paper>
        ))}
      </Box>
    );
  }

  return (
    <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
      <Table aria-label="Pagamentos por aluno" sx={{ '& .MuiTableCell-root': { borderColor: 'divider' } }}>
        <TableHead sx={{ bgcolor: 'background.default' }}>
          <TableRow>
            <TableCell scope="col">Aluno</TableCell>
            <TableCell scope="col" align="right">Mensalidade</TableCell>
            <TableCell scope="col" align="right">Valor pago</TableCell>
            <TableCell scope="col">Forma de pagamento</TableCell>
            <TableCell scope="col">Situação</TableCell>
            <TableCell scope="col" align="right">Ação</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {students.map((student) => (
            <TableRow key={student.student_id} sx={{ '&:last-child > *': { borderBottom: 0 } }}>
              <TableCell component="th" scope="row"><StudentName student={student} /></TableCell>
              <TableCell align="right" sx={moneyStyle}>{student.monthly_fee_cents === null ? '—' : formatMoney(student.monthly_fee_cents)}</TableCell>
              <TableCell align="right" sx={{ ...moneyStyle, fontWeight: 700 }}>{student.payment ? formatMoney(student.payment.amount_cents) : '—'}</TableCell>
              <TableCell>{student.payment ? paymentMethods[student.payment.method] : '—'}</TableCell>
              <TableCell><PaymentStatus paid={!!student.payment} /></TableCell>
              <TableCell align="right"><PaymentAction student={student} online={online} onEdit={onEdit} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Paper>
  );
}
