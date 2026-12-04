import { Link, Typography } from '@mui/material';

export default function RecaptchaNotice() {
  return (
    <Typography variant="body2" color="text.secondary">
      Protegido pelo reCAPTCHA. Aplicam-se a{' '}
      <Link href="https://policies.google.com/privacy?hl=pt-BR" color="inherit" target="_blank" rel="noopener noreferrer">
        Política de Privacidade
      </Link>{' '}
      e os{' '}
      <Link href="https://policies.google.com/terms?hl=pt-BR" color="inherit" target="_blank" rel="noopener noreferrer">
        Termos de Serviço
      </Link>{' '}
      do Google.
    </Typography>
  );
}
