import { Add, Remove } from '@mui/icons-material';
import { Button, Stack, Typography } from '@mui/material';

interface RestCountdownProps {
  label?: string;
  duration: number;
  seconds: number | null;
  onAdjust: (seconds: number) => void;
}

export default function RestCountdown({ label = 'Descanso', duration, seconds, onAdjust }: RestCountdownProps) {
  const totalSeconds = Math.ceil(seconds ?? duration);
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const remainingSeconds = String(totalSeconds % 60).padStart(2, '0');

  return (
    <Stack spacing={0.5} alignItems="flex-start">
      <Typography fontWeight={650}>{label}</Typography>
      <Typography
        component="div"
        role="timer"
        aria-label={label}
        sx={{
          fontSize: { xs: '3.2rem', sm: '4rem' },
          fontWeight: 800,
          fontVariantNumeric: 'tabular-nums',
          lineHeight: 1.15,
          borderBottom: '6px solid',
          borderColor: seconds === null ? 'info.main' : seconds === 0 ? 'success.main' : 'primary.main',
        }}
      >
        {minutes}:{remainingSeconds}
      </Typography>
      {seconds !== null && seconds > 0 && (
        <Stack direction="row" spacing={0.5}>
          {([-10, 10] as const).map((adjustment) => {
            const decrease = adjustment < 0;
            const Icon = decrease ? Remove : Add;
            return (
              <Button
                key={adjustment}
                variant="outlined"
                size="small"
                aria-label={`${decrease ? 'Diminuir' : 'Aumentar'} descanso em 10 segundos`}
                onClick={() => onAdjust(adjustment)}
                sx={{ minWidth: 54, minHeight: 44, px: 0.5, gap: 0.25, whiteSpace: 'nowrap' }}
              >
                <Icon sx={{ fontSize: 16 }} />
                10 s
              </Button>
            );
          })}
        </Stack>
      )}
      <Typography role="status" variant="body2" color="success.main" fontWeight={700}>
        {seconds === 0 ? 'Descanso concluído' : ''}
      </Typography>
    </Stack>
  );
}
