import { useEffect, useState } from 'react';
import { Replay } from '@mui/icons-material';
import { Alert, Box, Button, Skeleton, Stack, TextField, Typography } from '@mui/material';
import Modal from '../../components/Modal';
import { anamnesisFields, anamnesisSections, type AnamnesisAnswers, type StudentAnamnesis } from '../../domain/studentAnamnesis';
import api from '../@shared/api';

interface AnamnesisDialogProps {
  studentId?: string;
  studentName?: string;
  draft?: AnamnesisAnswers;
  onSave: (answers: AnamnesisAnswers) => void;
  onClose: () => void;
}

export default function AnamnesisDialog({ studentId, studentName, draft, onSave, onClose }: AnamnesisDialogProps) {
  const url = studentId ? `/students/${studentId}/anamnesis` : undefined;
  const [answers, setAnswers] = useState<AnamnesisAnswers>(draft ?? {});
  const [initial, setInitial] = useState(answers);
  const [loading, setLoading] = useState(Boolean(url));
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    setLoading(true);
    setLoadError(false);
    api.get<{ data: StudentAnamnesis | null }>(url, { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        const saved = data.data ?? {};
        setAnswers(saved);
        setInitial(saved);
        setLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setLoadError(true);
        setLoading(false);
      });
    return () => controller.abort();
  }, [url, loadAttempt]);

  const close = () => {
    const dirty = anamnesisFields.some(({ name }) => (answers[name] ?? '') !== (initial[name] ?? ''));
    if (dirty && !window.confirm('Descartar as alterações da anamnese?')) return;
    onClose();
  };

  const submit = async () => {
    if (loading || loadError || submitting) return;
    const filled = Object.fromEntries(anamnesisFields.flatMap(({ name }) => {
      const value = answers[name]?.trim();
      return value ? [[name, value]] : [];
    }));
    if (!Object.keys(filled).length) {
      setError('Preencha pelo menos um campo da anamnese.');
      return;
    }

    setError('');
    if (!url) {
      onSave(filled);
      return;
    }

    setSubmitting(true);
    try {
      await api.put(url, filled);
      onSave(filled);
    } catch {
      setError('Não foi possível salvar a anamnese. Verifique a conexão e tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      title="Anamnese"
      maxWidth="md"
      handleClose={close}
      handleSubmit={submit}
      submitting={submitting}
      submitDisabled={loading || loadError}
      submitLabel={studentId ? 'Salvar ficha' : 'Guardar no cadastro'}
    >
      <Stack spacing={3}>
        {studentName && <Typography variant="h5" component="p" sx={{ overflowWrap: 'anywhere' }}>{studentName}</Typography>}
        {!studentId && <Typography color="text.secondary">A ficha será salva junto com o cadastro do aluno.</Typography>}
        {loading && (
          <Stack spacing={2} role="status" aria-label="Carregando anamnese">
            <Skeleton variant="rounded" height={84} />
            <Skeleton variant="rounded" height={84} />
          </Stack>
        )}
        {loadError && (
          <Alert severity="error" action={<Button color="inherit" startIcon={<Replay />} onClick={() => setLoadAttempt((attempt) => attempt + 1)}>Tentar novamente</Button>}>
            Não foi possível carregar a anamnese.
          </Alert>
        )}
        {error && <Alert severity="error">{error}</Alert>}
        {!loading && !loadError && anamnesisSections.map(({ title, fields }) => (
          <Box component="fieldset" key={title} sx={{ border: 0, borderTop: 1, borderColor: 'divider', m: 0, p: 0, minWidth: 0 }}>
            <Typography component="legend" variant="h5" sx={{ pr: 1.5 }}>{title}</Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 2, pt: 2 }}>
              {fields.map(({ name, label, ...options }, index) => (
                <TextField
                  key={name}
                  name={name}
                  label={label}
                  placeholder={'placeholder' in options ? options.placeholder : undefined}
                  fullWidth
                  multiline
                  minRows={2}
                  maxRows={6}
                  disabled={submitting}
                  value={answers[name] ?? ''}
                  onChange={(event) => setAnswers((current) => ({ ...current, [name]: event.target.value }))}
                  slotProps={{ htmlInput: { maxLength: 2000 }, inputLabel: { shrink: true } }}
                  sx={{ gridColumn: fields.length % 2 === 1 && index === fields.length - 1 ? '1 / -1' : undefined }}
                />
              ))}
            </Box>
          </Box>
        ))}
      </Stack>
    </Modal>
  );
}
