import axios, { type InternalAxiosRequestConfig } from 'axios';
import { clearBrowserSession, readSessionUser, sessionAccessToken, sessionIdentity, sessionRevision, storeBrowserSession, type BrowserSession } from '../../auth/sessionUser';

const options = {
  baseURL: import.meta.env.VITE_BACKEND_API || import.meta.env.REACT_APP_BACKEND_API,
  timeout: 20_000,
};
// Production serves refresh cookies from the app origin through the Vercel rewrite.
const sessionBaseURL = window.location.origin === 'https://www.mypersonal.app.br'
  ? '/api/session'
  : options.baseURL;
const api = axios.create(options);
const refreshApi = axios.create({ ...options, baseURL: sessionBaseURL, withCredentials: true });
const cookieAuth = new Set(['/auth/login', '/auth/register-personal', '/auth/logout', '/auth/change-password']);
const publicAuth = new Set(['/auth/login', '/auth/register-personal', '/auth/redeem-access-link', '/auth/recaptcha', '/auth/logout']);
let refreshing: Promise<boolean> | undefined;

localStorage.removeItem('auth-token');

function refreshSession() {
  if (refreshing) return refreshing;
  const revision = sessionRevision();
  const account = sessionIdentity();
  refreshing = refreshApi.post<BrowserSession>('/auth/refresh').then(({ data }) => {
    if (revision !== sessionRevision() || account !== sessionIdentity()) return false;
    if (account && account !== (data.user.id ?? data.user.email)) return false;
    storeBrowserSession(data);
    return true;
  }).finally(() => { refreshing = undefined; });
  return refreshing;
}

api.interceptors.request.use(
  (config) => {
    const token = sessionAccessToken();
    if (config.url && cookieAuth.has(config.url)) {
      config.baseURL = sessionBaseURL;
      config.withCredentials = true;
    }
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error?.response?.data?.code === 'PASSWORD_CHANGE_REQUIRED' && window.location.pathname !== '/trocar-senha') {
      window.location.replace('/trocar-senha');
    } else if (error?.response?.status === 402 && window.location.pathname !== '/assinatura') {
      window.location.replace('/assinatura');
    } else if (error?.response?.status === 401 && !publicAuth.has(error.config?.url)) {
      const request = error.config as (InternalAxiosRequestConfig & { sessionRetried?: boolean }) | undefined;
      if (request && !request.sessionRetried && readSessionUser().type) {
        const revision = sessionRevision();
        try {
          const renewed = await refreshSession();
          if (renewed) return api({ ...request, sessionRetried: true } as typeof request);
          if (sessionRevision() !== revision) return Promise.reject(error);
        } catch (refreshError) {
          if (!axios.isAxiosError(refreshError) || refreshError.response?.status !== 401 || sessionRevision() !== revision) {
            return Promise.reject(refreshError);
          }
        }
      }
      clearBrowserSession();
      if (window.location.pathname !== '/login') {
        const returnTo = `${window.location.pathname}${window.location.search}`;
        window.location.replace(`/login?returnTo=${encodeURIComponent(returnTo)}`);
      }
    }
    return Promise.reject(error);
  },
);

export default api;
