import { useEffect, useState } from 'react';
import { Add, Replay } from '@mui/icons-material';
import { Alert, Box, Button, Skeleton, Stack, TextField, Typography } from '@mui/material';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { ptBR } from '@mui/x-date-pickers/locales';
import type { DateValidationError } from '@mui/x-date-pickers/models';
import dayjs from 'dayjs';
import 'dayjs/locale/pt-br';
import MeasurementEvolutionChart from '../../components/MeasurementEvolutionChart';
import MeasurementHistory from '../../components/MeasurementHistory';
import Modal from '../../components/Modal';
import { measurementFields, type MeasurementField, type MeasurementInput, type StudentMeasurement } from '../../domain/studentMeasurements';
import api from '../@shared/api';

interface MeasurementsDialogProps {
  studentId?: string;
  studentName?: string;
  draft?: MeasurementInput;
  onDraft: (measurement: MeasurementInput) => void;
  onClose: () => void;
}

type FormValues = Partial<Record<MeasurementField, string>> & { measured_on: string };

const datePickerText = ptBR.components.MuiLocalizationProvider.defaultProps.localeText;

function toFormValues(record?: MeasurementInput): FormValues {
  return {
    measured_on: record?.measured_on ?? dayjs().format('YYYY-MM-DD'),
    ...Object.fromEntries(measurementFields.flatMap(({ key }) => (
      record?.[key] === undefined ? [] : [[key, String(record[key]).replace('.', ',')]]
    ))),
  };
}

export default function MeasurementsDialog({ studentId, studentName, draft, onDraft, onClose }: MeasurementsDialogProps) {
  const url = studentId ? `/students/${studentId}/measurements` : undefined;
  const [history, setHistory] = useState<StudentMeasurement[]>([]);
  const [hiddenMeasurements, setHiddenMeasurements] = useState<MeasurementField[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(url ? 'loading' : 'ready');
  const [attempt, setAttempt] = useState(0);
  const [editor, setEditor] = useState<{ id?: string; initial: FormValues } | null>(
    () => url ? null : { initial: toFormValues(draft) },
  );
  const [values, setValues] = useState<FormValues>(() => editor?.initial ?? toFormValues());
  const [date, setDate] = useState<dayjs.Dayjs | null>(() => dayjs(values.measured_on));
  const [dateError, setDateError] = useState<DateValidationError>(null);
  const [invalidFields, setInvalidFields] = useState<MeasurementField[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!url) return;
    const request = new AbortController();
    setStatus('loading');
    api.get<{ data: StudentMeasurement[] }>(url, { signal: request.signal })
      .then(({ data }) => {
        if (request.signal.aborted) return;
        setHistory(data.data);
        setStatus('ready');
      })
      .catch(() => { if (!request.signal.aborted) setStatus('error'); });
    return () => request.abort();
  }, [attempt, url]);

  const openEditor = (record?: StudentMeasurement) => {
    const initial = toFormValues(record);
    setValues(initial);
    setDate(dayjs(initial.measured_on));
    setDateError(null);
    setInvalidFields([]);
    setError('');
    setNotice('');
    setEditor({ id: record?.id ?? crypto.randomUUID(), initial });
  };

  const close = () => {
    const dirty = editor && (date?.format('YYYY-MM-DD') !== editor.initial.measured_on
      || measurementFields.some(({ key }) => (values[key] ?? '') !== (editor.initial[key] ?? '')));
    if (dirty && !window.confirm('Descartar as alterações deste registro?')) return;
    if (url && editor) setEditor(null);
    else onClose();
  };

  const submit = async () => {
    if (!editor || saving) return;
    if (!date?.isValid() || dateError) {
      setError('Informe uma data de medição válida.');
      return;
    }

    const measurement: MeasurementInput = { measured_on: date.format('YYYY-MM-DD') };
    const invalid: MeasurementField[] = [];
    for (const { key } of measurementFields) {
      const value = values[key]?.trim();
      if (!value) continue;
      const number = Number(value.replace(',', '.'));
      if (!/^\d+(?:[,.]\d{1,2})?$/.test(value) || number < 0.01 || number > 1000) invalid.push(key);
      else measurement[key] = number;
    }
    setInvalidFields(invalid);
    if (invalid.length || Object.keys(measurement).length === 1) {
      setError(invalid.length ? 'Revise as medidas destacadas.' : 'Preencha pelo menos uma medida.');
      return;
    }

    setError('');
    if (!url) {
      onDraft(measurement);
      return;
    }

    setSaving(true);
    try {
      const { data: { data: saved } } = await api.put<{ data: StudentMeasurement }>(`${url}/${editor.id}`, measurement);
      setHistory((current) => {
        const records = current.some(({ id }) => id === saved.id)
          ? current.map((record) => record.id === saved.id ? saved : record)
          : [saved, ...current];
        return records.sort((a, b) => b.measured_on.localeCompare(a.measured_on));
      });
      setEditor(null);
      setNotice('Registro salvo.');
    } catch {
      setError('Não foi possível salvar o registro. Verifique a conexão e tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title="Medidas corporais"
      maxWidth="sm"
      handleClose={close}
      closeLabel={editor ? (url ? 'Voltar' : 'Cancelar') : 'Fechar'}
      handleSubmit={editor ? submit : undefined}
      submitting={saving}
      submitLabel={url ? 'Salvar registro' : 'Guardar no cadastro'}
    >
      <Stack spacing={2.5}>
        {studentName && <Typography variant="h5" component="p" sx={{ overflowWrap: 'anywhere' }}>{studentName}</Typography>}
        {status === 'loading' && <Skeleton role="status" aria-label="Carregando medidas" variant="rounded" height={120} />}
        {status === 'error' && (
          <Alert severity="error">
            Não foi possível carregar as medidas.
            <Button color="inherit" startIcon={<Replay />} onClick={() => setAttempt((value) => value + 1)}>Tentar novamente</Button>
          </Alert>
        )}
        {status === 'ready' && !editor && (
          <Stack spacing={2}>
            <Stack direction="row" flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={1}>
              <Typography component="h2" variant="h5">Histórico</Typography>
              <Button type="button" variant="contained" startIcon={<Add />} onClick={() => openEditor()}>
                Novo registro
              </Button>
            </Stack>
            {notice && <Typography role="status" color="success.main">{notice}</Typography>}
            {history.length ? (
              <>
                <MeasurementEvolutionChart history={history} hidden={hiddenMeasurements} onHiddenChange={setHiddenMeasurements} />
                <MeasurementHistory history={history} onEdit={openEditor} />
              </>
            ) : (
              <Typography color="text.secondary">Nenhuma medida registrada. Adicione um registro para começar o acompanhamento.</Typography>
            )}
          </Stack>
        )}
        {editor && (
          <Stack spacing={2}>
            <Box>
              <Typography component="h2" variant="h5">{draft || (url && history.some(({ id }) => id === editor.id)) ? 'Editar registro' : 'Novo registro'}</Typography>
              <Typography color="text.secondary" sx={{ mt: 0.5 }}>Preencha as medidas que você coletou nesta data.</Typography>
            </Box>
            {error && <Alert severity="error">{error}</Alert>}
            <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="pt-br" localeText={datePickerText}>
              <DatePicker
                autoFocus
                label="Data da medição"
                format="DD/MM/YYYY"
                disabled={saving}
                value={date}
                onChange={setDate}
                onError={setDateError}
                slotProps={{
                  popper: { disablePortal: true, popperOptions: { strategy: 'fixed' } },
                  textField: { required: true },
                }}
                sx={{ alignSelf: 'flex-start', width: '100%', maxWidth: 240 }}
              />
            </LocalizationProvider>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              {measurementFields.map(({ key, label, unit }) => (
                <TextField
                  key={key}
                  label={`${label} (${unit})`}
                  value={values[key] ?? ''}
                  onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))}
                  disabled={saving}
                  error={invalidFields.includes(key)}
                  helperText={invalidFields.includes(key) ? 'Use um número entre 0,01 e 1.000, com até 2 casas decimais.' : undefined}
                  slotProps={{ htmlInput: { inputMode: 'decimal' }, inputLabel: { shrink: true } }}
                  fullWidth
                />
              ))}
            </Box>
          </Stack>
        )}
      </Stack>
    </Modal>
  );
}
