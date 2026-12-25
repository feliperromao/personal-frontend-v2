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
const refreshPath = '/auth/refresh';
const cookieAuth = new Set(['/auth/login', '/auth/register-personal', '/auth/logout', '/auth/change-password']);
const requestsWithoutSession = new Set([
  '/auth/login', '/auth/register-personal', '/auth/redeem-access-link',
  '/auth/recaptcha', '/auth/logout', '/billing/plans',
]);
let refreshing: Promise<boolean> | undefined;

localStorage.removeItem('auth-token');

function redirectToLogin() {
  clearBrowserSession();
  if (window.location.pathname === '/login') return;
  const returnTo = `${window.location.pathname}${window.location.search}`;
  window.location.replace(`/login?returnTo=${encodeURIComponent(returnTo)}`);
}

function refreshSession() {
  if (refreshing) return refreshing;
  const revision = sessionRevision();
  const account = sessionIdentity();
  const sessionUnchanged = () => revision === sessionRevision() && account === sessionIdentity();
  refreshing = refreshApi.post<BrowserSession>(refreshPath)
    .then(({ data }) => {
      if (!sessionUnchanged()) return false;
      if (account && account !== (data.user.id ?? data.user.email)) {
        redirectToLogin();
        return false;
      }
      storeBrowserSession(data);
      return true;
    })
    .catch((error: unknown) => {
      if (axios.isAxiosError(error) && error.response?.status === 401 && sessionUnchanged()) {
        redirectToLogin();
      }
      throw error;
    })
    .finally(() => { refreshing = undefined; });
  return refreshing;
}

api.interceptors.request.use(async (config) => {
  if (config.url && cookieAuth.has(config.url)) {
    config.baseURL = sessionBaseURL;
    config.withCredentials = true;
  }
  if (!sessionAccessToken() && !requestsWithoutSession.has(config.url ?? '') && readSessionUser().type) {
    const renewed = await refreshSession();
    if (!renewed) throw new axios.CanceledError();
  }
  const token = sessionAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error?.config?.url === refreshPath) throw error;
    if (error?.response?.data?.code === 'PASSWORD_CHANGE_REQUIRED' && window.location.pathname !== '/trocar-senha') {
      window.location.replace('/trocar-senha');
    } else if (error?.response?.status === 402 && window.location.pathname !== '/assinatura') {
      window.location.replace('/assinatura');
    } else if (error?.response?.status === 401 && !requestsWithoutSession.has(error.config?.url)) {
      const request = error.config as (InternalAxiosRequestConfig & { sessionRetried?: boolean }) | undefined;
      if (request && !request.sessionRetried && readSessionUser().type) {
        if (await refreshSession()) return api({ ...request, sessionRetried: true } as typeof request);
      } else {
        redirectToLogin();
      }
    }
    return Promise.reject(error);
  },
);

export default api;
