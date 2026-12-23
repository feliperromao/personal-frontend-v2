import { Add, Remove, TimerOutlined } from '@mui/icons-material';
import { Box, Button, Stack, Typography } from '@mui/material';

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
  const running = seconds !== null && seconds > 0;

  return (
    <Stack spacing={1} sx={{ px: 2, py: 1.5, bgcolor: running ? 'background.paper' : 'background.default' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, justifyContent: 'space-between' }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <TimerOutlined fontSize="small" color={running ? 'primary' : 'action'} />
          <Box>
            <Typography fontWeight={750}>{label}</Typography>
            {seconds !== 0 && (
              <Typography variant="body2" color="text.secondary">
                {running ? 'Em andamento' : 'Tempo previsto entre séries'}
              </Typography>
            )}
            <Typography role="status" variant="body2" color="success.main" fontWeight={700}>
              {seconds === 0 ? 'Descanso concluído' : ''}
            </Typography>
          </Box>
        </Stack>
        <Typography
          component="div"
          role="timer"
          aria-label={label}
          color={running ? 'primary.main' : seconds === 0 ? 'success.main' : 'text.primary'}
          sx={{ fontSize: '2.25rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums', lineHeight: 1.1 }}
        >
          {minutes}:{remainingSeconds}
        </Typography>
      </Box>
      {running && (
        <Stack direction="row" gap={1} flexWrap="wrap" justifyContent="flex-end">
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
                sx={{ minWidth: 68, px: 1, gap: 0.5 }}
              >
                <Icon sx={{ fontSize: 16 }} />
                10 s
              </Button>
            );
          })}
        </Stack>
      )}
    </Stack>
  );
}
