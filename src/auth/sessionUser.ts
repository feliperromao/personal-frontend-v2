import type { User } from '../domain/types';

export interface BrowserSession {
  access_token: string;
  user: Partial<User>;
}

let accessToken: string | null = null;
let revision = 0;

export const sessionAccessToken = () => accessToken;
export const sessionRevision = () => revision;
export function sessionIdentity() {
  const user = readSessionUser();
  return user.id ?? user.email;
}

export function storeBrowserSession(session: BrowserSession) {
  revision++;
  accessToken = session.access_token;
  localStorage.removeItem('auth-token');
  localStorage.setItem('user', JSON.stringify(session.user));
}

export function clearBrowserSession() {
  revision++;
  accessToken = null;
  localStorage.removeItem('auth-token');
  localStorage.removeItem('user');
}

export function readSessionUser(): Partial<User> {
  try {
    return JSON.parse(localStorage.getItem('user') || '{}') ?? {};
  } catch {
    return {};
  }
}
