import { useId, useRef } from 'react';
import { UploadFileOutlined } from '@mui/icons-material';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { ExerciseVideoInput } from '../../domain/types';
import VideoCard from '../StudentWorkouts/VideoCard';
import { invalidVideoError, maxVideoBytes, maxVideoMegabytes, videoSizeError } from './exerciseVideoRequest';

export interface ExerciseVideoSelection extends ExerciseVideoInput {
  error?: string;
}

interface Props {
  currentVideo?: string;
  value: ExerciseVideoSelection;
  onChange: (value: ExerciseVideoSelection) => void;
  submitting: boolean;
}

export default function ExerciseVideoField({ currentVideo, value, onChange, submitting }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const helpId = useId();
  const { videoFile, removeVideo, error } = value;
  const hasSelection = Boolean(videoFile || error);

  const selectVideo = (file?: File) => {
    if (!file) return;
    if (!/\.mp4$/i.test(file.name) || !file.size) {
      onChange({ removeVideo, error: invalidVideoError });
    } else if (file.size > maxVideoBytes) {
      onChange({ removeVideo, error: videoSizeError });
    } else {
      onChange({ videoFile: file });
    }
  };

  return (
    <Stack spacing={0.75}>
      <Typography fontWeight={700}>Vídeo (opcional)</Typography>
      <Typography id={helpId} variant="body2" color="text.secondary">MP4 de até {maxVideoMegabytes} MB.</Typography>
      <input
        ref={fileInput}
        type="file"
        accept=".mp4,video/mp4"
        hidden
        disabled={submitting}
        onChange={(event) => {
          selectVideo(event.currentTarget.files?.[0]);
          event.currentTarget.value = '';
        }}
      />
      <Typography role="status" variant="body2" sx={{ overflowWrap: 'anywhere' }}>
        {videoFile ? `Arquivo selecionado: ${videoFile.name}` : removeVideo ? 'O vídeo será removido ao salvar.' : null}
      </Typography>
      {videoFile ? (
        <VideoCard file={videoFile} preview collapsible />
      ) : currentVideo && !removeVideo ? (
        <VideoCard url={currentVideo} preview collapsible />
      ) : null}
      {error && <Alert severity="error">{error}</Alert>}
      <Stack direction="row" gap={1} flexWrap="wrap">
        <Button variant="outlined" startIcon={<UploadFileOutlined />} aria-describedby={helpId} disabled={submitting} onClick={() => fileInput.current?.click()}>
          {videoFile || (currentVideo && !removeVideo) ? 'Trocar vídeo' : 'Selecionar vídeo'}
        </Button>
        {(hasSelection || currentVideo) && (
          <Button disabled={submitting} onClick={() => onChange({ removeVideo: hasSelection ? removeVideo : !removeVideo })}>
            {hasSelection ? 'Limpar seleção' : removeVideo ? 'Manter vídeo' : 'Remover vídeo'}
          </Button>
        )}
      </Stack>
      {submitting && videoFile && <Typography role="status" variant="body2">Enviando vídeo…</Typography>}
    </Stack>
  );
}
