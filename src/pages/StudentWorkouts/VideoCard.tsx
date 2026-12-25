import { useEffect, useId, useMemo, useState } from 'react';
import { ExpandLess, ExpandMore, PlayCircleOutline } from '@mui/icons-material';
import { Alert, Box, Button, Collapse, Typography } from '@mui/material';
import { tokens } from '../../theme';

type VideoCardProps = {
  title?: string;
  collapsible?: boolean;
  preview?: boolean;
} & ({ url: string; file?: never } | { file: File; url?: never });

export type VideoSource =
  | { kind: 'iframe'; embedUrl: string; provider: string }
  | { kind: 'file'; embedUrl: string; provider: string }
  | { kind: 'external' }
  | { kind: 'unavailable' };

const youtubeHosts = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtube-nocookie.com']);
const driveHosts = new Set(['drive.google.com', 'docs.google.com']);
const vimeoHosts = new Set(['vimeo.com', 'www.vimeo.com', 'player.vimeo.com']);
const directVideoExtensions = /\.(mp4|webm|ogg|mov)$/i;

function validYouTubeId(value: string | null | undefined) {
  return value && /^[a-zA-Z0-9_-]{11}$/.test(value) ? value : null;
}

export function resolveVideoSource(rawUrl: string): VideoSource {
  try {
    const parsed = new URL(rawUrl.trim());
    if (!['http:', 'https:'].includes(parsed.protocol)) return { kind: 'unavailable' };
    const hostname = parsed.hostname.toLowerCase();
    const parts = parsed.pathname.split('/').filter(Boolean);

    if (youtubeHosts.has(hostname)) {
      const candidate = hostname === 'youtu.be'
        ? parts[0]
        : parsed.pathname === '/watch'
          ? parsed.searchParams.get('v')
          : ['embed', 'shorts', 'live'].includes(parts[0])
            ? parts[1]
            : null;
      const id = validYouTubeId(candidate);
      if (id) {
        return {
          kind: 'iframe',
          embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0`,
          provider: 'YouTube',
        };
      }
    }

    if (driveHosts.has(hostname)) {
      const fileIndex = parts.indexOf('d');
      const id = fileIndex >= 0 ? parts[fileIndex + 1] : parsed.searchParams.get('id');
      if (id && /^[a-zA-Z0-9_-]+$/.test(id)) {
        return {
          kind: 'iframe',
          embedUrl: `https://drive.google.com/file/d/${id}/preview`,
          provider: 'Google Drive',
        };
      }
    }

    if (vimeoHosts.has(hostname)) {
      const id = [...parts].reverse().find((part) => /^\d+$/.test(part));
      if (id) {
        return {
          kind: 'iframe',
          embedUrl: `https://player.vimeo.com/video/${id}`,
          provider: 'Vimeo',
        };
      }
    }

    if (directVideoExtensions.test(parsed.pathname)) {
      return { kind: 'file', embedUrl: parsed.toString(), provider: 'Arquivo de vídeo' };
    }

    return { kind: 'external' };
  } catch {
    return { kind: 'unavailable' };
  }
}

function FileVideo({ url, file, title }: { url?: string; file?: File; title: string }) {
  const [localVideo, setLocalVideo] = useState<{ file: File; url: string }>();
  const [failedUrl, setFailedUrl] = useState<string>();

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setLocalVideo({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const videoUrl = file ? (localVideo?.file === file ? localVideo.url : undefined) : url;
  return (
    <>
      <Box
        component="video"
        src={videoUrl}
        title={title}
        controls
        playsInline
        preload="metadata"
        onError={() => setFailedUrl(videoUrl)}
        sx={{ width: '100%', aspectRatio: '16 / 9', bgcolor: tokens.color.ink, borderRadius: 2, display: 'block', objectFit: 'contain' }}
      >
        Seu navegador não consegue reproduzir este vídeo.
      </Box>
      {videoUrl && failedUrl === videoUrl && (
        <Alert severity="warning" sx={{ mt: 1 }}>
          {url && URL.canParse(url) && new URL(url).searchParams.has('Key-Pair-Id')
            ? 'Não foi possível reproduzir o vídeo. Reabra esta tela para atualizar o acesso.'
            : 'Não foi possível reproduzir o vídeo.'}
        </Alert>
      )}
    </>
  );
}

export default function VideoCard({ url, file, title = 'exercício', collapsible = false, preview = false }: VideoCardProps) {
  const source = useMemo(() => url ? resolveVideoSource(url) : undefined, [url]);
  const [expanded, setExpanded] = useState(!collapsible);
  const contentId = useId();
  const previewHeading = file ? 'Vídeo selecionado' : 'Vídeo atual';
  const heading = preview ? previewHeading : 'Demonstração em vídeo';
  const accessibleTitle = preview ? heading : `${heading}: ${title}`;

  if (source?.kind === 'unavailable' || (!file && !source)) {
    return <Alert severity="warning">{preview ? 'O endereço do vídeo atual é inválido.' : 'O endereço do vídeo é inválido. Avise seu personal para atualizar o exercício.'}</Alert>;
  }

  if (source?.kind === 'external') {
    return (
      <Alert severity="info" icon={<PlayCircleOutline />} action={preview && url && (
        <Button color="inherit" href={url} target="_blank" rel="noopener noreferrer">Abrir vídeo atual</Button>
      )}>
        O vídeo não está disponível para reprodução no aplicativo.
      </Alert>
    );
  }

  const buttonLabel = preview ? `${expanded ? 'Ocultar' : 'Ver'} ${heading.toLowerCase()}` : heading;

  return (
    <Box component="section" aria-label={accessibleTitle} sx={{ mt: preview ? 0 : 2 }}>
      {collapsible ? (
        <Button
          fullWidth
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          aria-controls={contentId}
          startIcon={<PlayCircleOutline />}
          endIcon={expanded ? <ExpandLess /> : <ExpandMore />}
          sx={{
            minHeight: preview ? 44 : 56,
            px: 0,
            justifyContent: 'flex-start',
            borderBlock: `1px solid ${tokens.color.line}`,
            borderRadius: 0,
            '& .MuiButton-endIcon': { ml: 'auto' },
          }}
        >
          <Box component="span" sx={{ display: 'block', minWidth: 0, textAlign: 'left' }}>
            <Typography component="span" variant={preview ? 'inherit' : 'h5'} sx={{ display: 'block' }}>{buttonLabel}</Typography>
            {!preview && (
              <Typography component="span" variant="body2" color="text.secondary" sx={{ display: 'block' }}>
                {expanded ? 'Ocultar demonstração' : `Reprodução via ${source?.provider}`}
              </Typography>
            )}
          </Box>
        </Button>
      ) : (
        <Box sx={{ mb: 1 }}>
          <Typography component="h3" variant="h5">{heading}</Typography>
          {!preview && <Typography variant="body2" color="text.secondary">Reprodução via {source?.provider}</Typography>}
        </Box>
      )}
      <Collapse
        in={expanded}
        timeout="auto"
        unmountOnExit
        onEntered={(player) => { if (preview) player.scrollIntoView({ block: 'nearest' }); }}
      >
        <Box id={contentId} sx={{ pt: collapsible ? 1 : 0 }}>
          {file || source?.kind === 'file' ? (
            <FileVideo url={source?.embedUrl} file={file} title={accessibleTitle} />
          ) : (
            <Box sx={{ aspectRatio: '16 / 9', bgcolor: tokens.color.ink, borderRadius: 2, overflow: 'hidden' }}>
              <Box
                component="iframe"
                src={source?.embedUrl}
                title={accessibleTitle}
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                sx={{ width: '100%', height: '100%', display: 'block', border: 0 }}
              />
            </Box>
          )}
        </Box>
      </Collapse>
    </Box>
  );
}
