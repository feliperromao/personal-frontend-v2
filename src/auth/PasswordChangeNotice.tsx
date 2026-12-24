import { Alert, Button, Stack, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import { readSessionUser } from './sessionUser';

export default function PasswordChangeNotice() {
  if (readSessionUser().password_change_pending !== true) return null;

  return (
    <Alert severity="warning" role="status" sx={{ '& .MuiAlert-message': { width: '100%' }, '& .MuiAlert-icon': { alignItems: { sm: 'center' } } }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} alignItems={{ xs: 'flex-start', sm: 'center' }} justifyContent="space-between" spacing={1}>
        <Typography component="span" variant="body2">É necessário alterar a senha</Typography>
        <Button component={Link} to="/profile#alterar-senha" variant="outlined" color="inherit" sx={{ flexShrink: 0 }}>
          Alterar senha
        </Button>
      </Stack>
    </Alert>
  );
}
