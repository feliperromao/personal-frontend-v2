import { useState } from 'react';
import { Add } from '@mui/icons-material';
import { FormControlLabel, Stack, Switch, TextField, Typography } from '@mui/material';
import Modal from '../../components/Modal';
import { Exercise } from '../../domain/types';

type Prescription = Pick<Exercise, 'series' | 'rest' | 'instructions' | 'load_progression'>;

interface Props {
  name: string;
  initial?: Prescription;
  inCombination?: boolean;
  onClose: () => void;
  onSubmit: (prescription: Prescription) => void;
}

export default function ExercisePrescriptionForm({ name, initial, inCombination = false, onClose, onSubmit }: Props) {
  const [series, setSeries] = useState(initial?.series?.toString() ?? '');
  const [rest, setRest] = useState(initial?.rest?.toString() ?? '');
  const [instructions, setInstructions] = useState(initial?.instructions ?? '');
  const [loadProgression, setLoadProgression] = useState(initial?.load_progression ?? false);

  return (
    <Modal
      open
      title={initial ? 'Editar exercício da ficha' : 'Configurar exercício'}
      maxWidth="sm"
      handleClose={onClose}
      handleSubmit={() => onSubmit({
        series: Number(series),
        rest: Number(rest),
        instructions: instructions.trim() || undefined,
        load_progression: loadProgression,
      })}
      submitLabel={initial ? 'Salvar alterações' : 'Adicionar à ficha'}
      submitIcon={initial ? undefined : <Add />}
    >
      <Stack spacing={2}>
        <Typography variant="h5" component="p" sx={{ overflowWrap: 'anywhere' }}>{name}</Typography>
        {!inCombination && (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField autoFocus required fullWidth label="Séries" type="number" value={series} onChange={(event) => setSeries(event.target.value)} inputProps={{ min: 1, step: 1, inputMode: 'numeric' }} />
            <TextField required fullWidth label="Descanso (segundos)" type="number" value={rest} onChange={(event) => setRest(event.target.value)} inputProps={{ min: 0, step: 1, inputMode: 'numeric' }} />
          </Stack>
        )}
        <TextField
          autoFocus={inCombination}
          label="Instruções (opcional)"
          value={instructions}
          onChange={(event) => setInstructions(event.target.value)}
          multiline
          minRows={3}
        />
        <FormControlLabel
          sx={{ m: 0, minHeight: 44, alignSelf: 'flex-start', '&:has(input:focus-visible)': { outline: '2px solid', outlineColor: 'info.main', borderRadius: 1 } }}
          control={<Switch checked={loadProgression} onChange={(_, checked) => setLoadProgression(checked)} inputProps={{ role: 'switch' }} />}
          label="Progressão de carga"
        />
      </Stack>
    </Modal>
  );
}
