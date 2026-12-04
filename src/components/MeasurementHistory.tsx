import { EditOutlined } from '@mui/icons-material';
import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import { measurementFields, type StudentMeasurement } from '../domain/studentMeasurements';

const formatDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' });
const formatValue = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

export default function MeasurementHistory({ history, onEdit }: {
  history: StudentMeasurement[];
  onEdit?: (record: StudentMeasurement) => void;
}) {
  return (
    <Paper component="ol" role="list" elevation={0} sx={{ listStyle: 'none', m: 0, p: 0, border: 1, borderColor: 'divider' }}>
      {history.map((record) => {
        const date = formatDate.format(new Date(`${record.measured_on}T00:00:00Z`));
        return (
          <Box component="li" key={record.id} sx={{ p: { xs: 2, sm: 2.5 }, '& + &': { borderTop: 1, borderColor: 'divider' } }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ mb: 1.5 }}>
              <Typography component="h3" variant="h5"><time dateTime={record.measured_on}>{date}</time></Typography>
              {onEdit && (
                <Button size="small" startIcon={<EditOutlined />} aria-label={`Editar registro de ${date}`} onClick={() => onEdit(record)}>
                  Editar
                </Button>
              )}
            </Stack>
            <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 112px), 1fr))', gap: 1.5, m: 0 }}>
              {measurementFields.map(({ key, label, unit }) => {
                const value = record[key];
                if (value === undefined) return null;
                return (
                  <Box key={key}>
                    <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
                    <Typography component="dd" variant="h5" sx={{ m: 0, fontVariantNumeric: 'tabular-nums' }}>
                      {formatValue.format(value)} {unit}
                    </Typography>
                  </Box>
                );
              })}
            </Box>
          </Box>
        );
      })}
    </Paper>
  );
}
