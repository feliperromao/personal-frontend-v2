import { clearBrowserSession } from '../../auth/sessionUser';
import { useLayoutEffect, useState, type FormEvent } from 'react';
import { Alert, Box, Button, Paper, Stack, Typography } from '@mui/material';
import { isAxiosError } from 'axios';
import { Link } from 'react-router-dom';
import BrandMark from '../../components/BrandMark';
import PasswordField from '../../components/forms/PasswordField';
import RecaptchaNotice from '../../auth/RecaptchaNotice';
import { recaptchaErrorMessage, useRecaptcha } from '../../auth/recaptcha';
import { usePwa } from '../../platform/PwaContext';
import ChangePasswordForm from '../Profile/ChangePasswordForm';
import api from '../@shared/api';

export default function AccessPassword({ legacy = false }: { legacy?: boolean }) {
  const [token, setToken] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const { online } = usePwa();
  const recaptcha = useRecaptcha('change_password', online && !legacy && Boolean(token));

  useLayoutEffect(() => {
    if (!legacy && window.location.hash) {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    }
  }, [legacy]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || !online) return;
    const data = new FormData(event.currentTarget);
    const password = String(data.get('password') ?? '');
    const confirm_password = String(data.get('confirm_password') ?? '');
    if (password !== confirm_password) { setError('As senhas não coincidem.'); return; }
    if (new TextEncoder().encode(password).length > 72) { setError('Use uma senha de até 72 bytes.'); return; }

    setError('');
    setSaving(true);
    try {
      const recaptcha_token = await recaptcha();
      await api.post('/auth/redeem-access-link', { token, password, confirm_password, recaptcha_token });
      clearBrowserSession();
      setDone(true);
      setToken('');
    } catch (cause) {
      setError(recaptchaErrorMessage(cause) ?? (isAxiosError(cause) && cause.response?.status === 400
        ? 'Este link expirou ou já foi utilizado. Solicite um novo link.'
        : 'Não foi possível definir a senha. Verifique a conexão e tente novamente.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box component="main" sx={{ display: 'grid', alignItems: 'start', justifyItems: 'center', minHeight: '100dvh', px: 2, pt: { xs: 4, sm: 8 } }}>
      <Stack spacing={3} sx={{ width: '100%', maxWidth: legacy ? 720 : 440 }}>
        <BrandMark />
        <Typography component="h1" variant="h3">{legacy ? 'Troque sua senha inicial' : 'Defina sua senha'}</Typography>
        {legacy ? <ChangePasswordForm /> : (
          <Paper component="form" onSubmit={submit} variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack spacing={2}>
              {done && <Alert severity="success">Senha definida. Agora você pode entrar.</Alert>}
              {!done && !token && <Alert severity="warning">Abra o link enviado a você ou solicite um novo link.</Alert>}
              {token && <>
                {!online && <Alert severity="warning">Conecte-se à internet para salvar sua senha.</Alert>}
                {error && <Alert severity="error">{error}</Alert>}
                <PasswordField name="password" label="Nova senha" required autoComplete="new-password" helperText="Use pelo menos 8 caracteres." slotProps={{ htmlInput: { minLength: 8, maxLength: 72 } }} />
                <PasswordField name="confirm_password" label="Confirmar nova senha" required autoComplete="new-password" slotProps={{ htmlInput: { minLength: 8, maxLength: 72 } }} />
                <Button type="submit" variant="contained" disabled={!online || saving}>{saving ? 'Salvando…' : 'Salvar senha'}</Button>
                <RecaptchaNotice />
              </>}
              <Button component={Link} to="/login" replace>Ir para o login</Button>
            </Stack>
          </Paper>
        )}
      </Stack>
    </Box>
  );
}
