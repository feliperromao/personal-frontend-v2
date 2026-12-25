import { isAxiosError } from 'axios';
import { useEffect } from 'react';
import api from '../pages/@shared/api';

type RecaptchaAction = 'login' | 'register_personal' | 'change_password';

interface RecaptchaApi {
  ready(callback: () => void): void;
  execute(siteKey: string, options: { action: RecaptchaAction }): PromiseLike<string>;
}

let pendingConfig: Promise<{ siteKey: string; recaptcha: RecaptchaApi }> | undefined;

class RecaptchaUnavailableError extends Error {}

function withTimeout<T>(operation: PromiseLike<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new RecaptchaUnavailableError()), 10_000);
    Promise.resolve(operation).then(resolve, reject).finally(() => window.clearTimeout(timer));
  });
}

async function loadRecaptcha() {
  const { data } = await api.get<{ siteKey: string }>('/auth/recaptcha', { timeout: 5000 });
  const { siteKey } = data;
  if (!siteKey) throw new RecaptchaUnavailableError();

  const script = document.createElement('script');
  script.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(siteKey)}`;
  script.async = true;

  try {
    const recaptcha = await withTimeout(new Promise<RecaptchaApi>((resolve, reject) => {
      script.onload = () => {
        const googleApi = (window as Window & { grecaptcha?: RecaptchaApi }).grecaptcha;
        if (!googleApi) {
          reject(new RecaptchaUnavailableError());
          return;
        }
        googleApi.ready(() => resolve(googleApi));
      };
      script.onerror = () => reject(new RecaptchaUnavailableError());
      document.head.appendChild(script);
    }));
    return { siteKey, recaptcha };
  } catch (error) {
    script.remove();
    throw error;
  } finally {
    script.onload = null;
    script.onerror = null;
  }
}

function prepareRecaptcha() {
  pendingConfig ??= loadRecaptcha().catch((error: unknown) => {
    pendingConfig = undefined;
    throw error;
  });
  return pendingConfig;
}

export function useRecaptcha(action: RecaptchaAction, online: boolean) {
  useEffect(() => {
    if (online) void prepareRecaptcha().catch(() => undefined);
  }, [online]);

  return async () => {
    try {
      const { siteKey, recaptcha } = await prepareRecaptcha();
      const token = await withTimeout(recaptcha.execute(siteKey, { action }));
      if (token) return token;
    } catch {
      throw new RecaptchaUnavailableError();
    }
    throw new RecaptchaUnavailableError();
  };
}

export function recaptchaErrorMessage(error: unknown) {
  if (isAxiosError(error) && error.response?.status === 429) {
    return 'Muitas tentativas. Aguarde alguns minutos e tente novamente.';
  }
  const code = isAxiosError(error) ? error.response?.data?.code : undefined;
  if (code === 'RECAPTCHA_REJECTED') {
    return 'Não foi possível confirmar a verificação de segurança. Tente novamente.';
  }
  if (code === 'RECAPTCHA_UNAVAILABLE' || error instanceof RecaptchaUnavailableError) {
    return 'A verificação de segurança está indisponível no momento. Tente novamente em instantes.';
  }
}
