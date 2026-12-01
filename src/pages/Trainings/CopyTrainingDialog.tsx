import { useState, type FormEvent } from 'react';
import { ContentCopyOutlined } from '@mui/icons-material';
import { Alert, Autocomplete, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Stack, Switch, TextField, Typography } from '@mui/material';
import { isAxiosError } from 'axios';
import type { Training } from '../../domain/types';
import api from '../@shared/api';
import type { Option } from './TrainingForm';

const noStudent: Option = { label: 'Sem aluno', value: '' };

interface CopyTrainingDialogProps {
  training: Training & { id: string };
  students: Option[];
  studentsStatus: 'loading' | 'ready' | 'error';
  retryStudents: () => void;
  onClose: () => void;
  onCopied: (training: Training) => void;
}

export default function CopyTrainingDialog({
  training, students, studentsStatus, retryStudents, onClose, onCopied,
}: CopyTrainingDialogProps) {
  const [destination, setDestination] = useState(noStudent);
  const [publish, setPublish] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const hasStudent = Boolean(destination.value);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const response = await api.post<{ data: Training }>(`/trainings/${training.id}/copy`, {
        student_id: destination.value || undefined,
        show_to_student: hasStudent && publish,
      });
      onCopied(response.data.data);
    } catch (requestError) {
      const response = isAxiosError(requestError) ? requestError.response : undefined;
      const message = response?.data?.message;
      setError(response && [400, 403, 404].includes(response.status) && typeof message === 'string'
        ? message
        : 'Não foi possível copiar o treino. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open
      fullWidth
      maxWidth="xs"
      onClose={(_, reason) => { if (!submitting && reason !== 'backdropClick') onClose(); }}
      PaperProps={{
        component: 'form',
        onSubmit: submit,
        sx: { m: { xs: 2, sm: 4 }, width: { xs: 'calc(100% - 32px)', sm: 'calc(100% - 64px)' } },
      }}
    >
      <DialogTitle variant="h5">Copiar treino</DialogTitle>
      <DialogContent>
        <Stack spacing={2.5}>
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            Cópia de <Box component="span" color="text.primary" fontWeight={700}>{training.name}</Box>
          </Typography>
          {studentsStatus === 'error' && (
            <Alert severity="warning" action={<Button color="inherit" onClick={retryStudents} disabled={submitting}>Recarregar</Button>}>
              A lista de alunos está indisponível.
            </Alert>
          )}
          <Autocomplete
            options={[noStudent, ...students.filter((student) => student.value !== training.student_id)]}
            value={destination}
            disableClearable
            disabled={submitting}
            loading={studentsStatus === 'loading'}
            loadingText="Carregando alunos…"
            noOptionsText="Nenhum aluno encontrado"
            getOptionKey={(option) => option.value}
            isOptionEqualToValue={(option, value) => option.value === value.value}
            onChange={(_, value) => { setDestination(value); setPublish(false); setError(''); }}
            renderInput={(params) => (
              <TextField {...params} label="Aluno de destino" helperText={!hasStudent && 'Sem aluno, a cópia fica disponível só para você.'} />
            )}
          />
          {hasStudent && (
            <FormControlLabel
              control={<Switch checked={publish} onChange={(_, checked) => setPublish(checked)} disabled={submitting} />}
              label="Publicar para o aluno"
            />
          )}
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
        <Button type="button" onClick={onClose} disabled={submitting}>Cancelar</Button>
        <Button type="submit" variant="contained" startIcon={<ContentCopyOutlined />} disabled={submitting}>
          {submitting ? 'Copiando…' : 'Criar cópia'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
