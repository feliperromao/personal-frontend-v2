import { useNavigate } from 'react-router-dom';
import api from '../pages/@shared/api';
import { handleOpenNotification, SNACKBAR_TYPES } from '../components/MySnackbar';
import { clearBrowserSession } from './sessionUser';

export function useLogout() {
  const navigate = useNavigate();
  return async () => {
    try {
      await api.post('/auth/logout');
      clearBrowserSession();
      navigate('/login', { replace: true });
    } catch {
      handleOpenNotification('Não foi possível encerrar a sessão. Verifique a conexão e tente novamente.', SNACKBAR_TYPES.error);
    }
  };
}
