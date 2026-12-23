import { useId } from 'react';
import { Add, Remove } from '@mui/icons-material';
import { Box, IconButton, InputAdornment, Stack, TextField, Typography } from '@mui/material';

interface SeriesLoadInputProps {
  exerciseName?: string;
  value: string;
  hint?: string;
  disabled: boolean;
  onChange: (value: string) => void;
  onAdjust: (amount: number) => void;
}

export default function SeriesLoadInput({ exerciseName, value, hint, disabled, onChange, onAdjust }: SeriesLoadInputProps) {
  const inputId = useId();
  const hintId = `${inputId}-hint`;
  const exerciseLabel = exerciseName ? ` de ${exerciseName}` : '';
  const controlStyle = { border: '1px solid', borderColor: 'divider', borderRadius: 1, width: 48, height: 48 };

  return (
    <Stack spacing={1}>
      <Typography component="label" htmlFor={inputId} fontWeight={750}>
        {exerciseName ? 'Carga' : 'Carga desta série'}
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr) auto', alignItems: 'center', gap: 1 }}>
        <IconButton
          aria-label={`Diminuir carga${exerciseLabel} em 1 kg`}
          disabled={disabled || Number(value) <= 0}
          onClick={() => onAdjust(-1)}
          sx={controlStyle}
        >
          <Remove />
        </IconButton>
        <TextField
          id={inputId}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          type="number"
          disabled={disabled}
          slotProps={{
            htmlInput: {
              min: 0, step: 0.5, inputMode: 'decimal',
              'aria-label': `Carga${exerciseName ? exerciseLabel : ' da série'} em quilogramas`,
              'aria-describedby': hint ? hintId : undefined,
            },
            input: { endAdornment: <InputAdornment position="end">kg</InputAdornment> },
          }}
          sx={{
            '& .MuiOutlinedInput-root': { minHeight: 48, borderRadius: 1 },
            '& input': {
              textAlign: 'center', py: 0.5, px: 0.5, fontSize: '1.35rem', fontWeight: 800,
              fontVariantNumeric: 'tabular-nums', appearance: 'textfield',
              '&::-webkit-inner-spin-button, &::-webkit-outer-spin-button': { appearance: 'none', margin: 0 },
            },
            '& .MuiInputAdornment-root': { ml: 0.5 },
            '& .MuiInputAdornment-root p': { fontWeight: 650 },
          }}
        />
        <IconButton
          aria-label={`Aumentar carga${exerciseLabel} em 1 kg`}
          disabled={disabled}
          onClick={() => onAdjust(1)}
          sx={controlStyle}
        >
          <Add />
        </IconButton>
      </Box>
      {hint && <Typography id={hintId} variant="body2" color="text.secondary">{hint}</Typography>}
    </Stack>
  );
}
