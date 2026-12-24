import { isAxiosError } from 'axios';
import { ExerciseVideoInput } from '../../domain/types';

export const maxVideoMegabytes = 20;
export const maxVideoBytes = maxVideoMegabytes * 1024 * 1024;
export const videoSizeError = `O vídeo deve ter até ${maxVideoMegabytes} MB.`;
export const invalidVideoError = 'Selecione um vídeo MP4 válido.';

export function exerciseVideoRequest({ videoFile, removeVideo, ...fields }: ExerciseVideoInput & Record<string, unknown>) {
  if (!videoFile) return { payload: removeVideo ? { ...fields, remove_video: true } : fields };

  const payload = new FormData();
  for (const [name, value] of Object.entries(fields)) payload.append(name, String(value));
  payload.append('video', videoFile);
  return { payload, config: { timeout: 5 * 60_000 } };
}

export function getExerciseSaveError(error: unknown) {
  if (isAxiosError<{ message?: string }>(error)) {
    const { status, data } = error.response ?? {};
    if (status === 413) return { videoError: videoSizeError };
    if (status === 400 && data?.message === invalidVideoError) return { videoError: invalidVideoError };
    if ((status === 400 || status === 503) && typeof data?.message === 'string') return { submitError: data.message };
  }
  return { submitError: 'Não foi possível salvar o exercício. Tente novamente.' };
}
