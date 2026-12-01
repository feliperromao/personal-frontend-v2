import { useState } from 'react';
import { Add } from '@mui/icons-material';
import { Stack, TextField, Typography } from '@mui/material';
import Modal from '../../components/Modal';
import { Exercise } from '../../domain/types';

type Prescription = Pick<Exercise, 'series' | 'rest'>;

interface Props {
  name: string;
  initial?: Prescription;
  onClose: () => void;
  onSubmit: (prescription: Prescription) => void;
}

export default function ExercisePrescriptionForm({ name, initial, onClose, onSubmit }: Props) {
  const [series, setSeries] = useState(initial?.series?.toString() ?? '');
  const [rest, setRest] = useState(initial?.rest?.toString() ?? '');

  return (
    <Modal
      open
      title={initial ? 'Editar séries e descanso' : 'Configurar exercício'}
      handleClose={onClose}
      handleSubmit={() => onSubmit({ series: Number(series), rest: Number(rest) })}
      submitLabel={initial ? 'Salvar alterações' : 'Adicionar à ficha'}
      submitIcon={initial ? undefined : <Add />}
    >
      <Stack spacing={2}>
        <Typography variant="h5" component="p" sx={{ overflowWrap: 'anywhere' }}>{name}</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField autoFocus required fullWidth label="Séries" type="number" value={series} onChange={(event) => setSeries(event.target.value)} inputProps={{ min: 1, step: 1, inputMode: 'numeric' }} />
          <TextField required fullWidth label="Descanso (segundos)" type="number" value={rest} onChange={(event) => setRest(event.target.value)} inputProps={{ min: 0, step: 1, inputMode: 'numeric' }} />
        </Stack>
      </Stack>
    </Modal>
  );
}
