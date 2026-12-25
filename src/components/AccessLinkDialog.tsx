import { useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Stack, TextField } from '@mui/material';
import api from '../pages/@shared/api';

export default function AccessLinkDialog({ endpoint, name, onClose }: {
  endpoint: string; name: string; onClose: () => void;
}) {
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const [copyMessage, setCopyMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const generate = async () => {
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post<{ url: string }>(endpoint);
      setLink(data.url);
    } catch {
      setError('Não foi possível gerar o link. Confira se a conta está ativa e tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopyMessage('Link copiado.');
    } catch {
      setCopyMessage('Selecione o link para copiá-lo.');
    }
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="access-link-title">
      <DialogTitle id="access-link-title">Link de acesso</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          <DialogContentText sx={{ overflowWrap: 'anywhere' }}>
            Envie o link diretamente a {name}. O link permite definir a senha uma vez e expira em 20 minutos.
          </DialogContentText>
          {error && <Alert severity="error">{error}</Alert>}
          {link && <TextField label="Link de acesso" value={link} slotProps={{ input: { readOnly: true } }} onFocus={(event) => event.target.select()} />}
          {copyMessage && <Alert severity="info" role="status">{copyMessage}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Fechar</Button>
        {link ? <Button onClick={copy} variant="contained">Copiar link</Button> : (
          <Button onClick={generate} variant="contained" disabled={loading}>{loading ? 'Gerando…' : 'Gerar link'}</Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
