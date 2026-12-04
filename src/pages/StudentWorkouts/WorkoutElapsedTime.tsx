import { useEffect, useState } from 'react';
import { Stack, Typography } from '@mui/material';

export default function WorkoutElapsedTime({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const update = () => setNow(Date.now());
    const interval = window.setInterval(update, 1000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  const elapsedSeconds = Math.max(0, Math.floor((now - startedAt) / 1000));
  const hours = Math.floor(elapsedSeconds / 3600);
  const minutes = Math.floor(elapsedSeconds / 60) % 60;
  const seconds = elapsedSeconds % 60;
  const time = (hours ? [hours, minutes, seconds] : [minutes, seconds])
    .map((part) => String(part).padStart(2, '0')).join(':');

  return (
    <Stack direction="row" alignItems="baseline" spacing={1} sx={{ mr: 'auto' }}>
      <Typography component="span" variant="body2" color="text.secondary">Tempo de treino</Typography>
      <Typography component="span" role="timer" aria-label="Tempo de treino" fontWeight={750} sx={{ fontVariantNumeric: 'tabular-nums' }}>
        {time}
      </Typography>
    </Stack>
  );
}
