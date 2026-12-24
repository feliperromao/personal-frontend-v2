import type { User } from '../domain/types';

export function readSessionUser(): Partial<User> {
  try {
    return JSON.parse(localStorage.getItem('user') || '{}') ?? {};
  } catch {
    return {};
  }
}

export function clearPasswordChangeReminder(token: string | null) {
  if (!token || token !== localStorage.getItem('auth-token')) return;
  const user = readSessionUser();
  if (user.password_change_pending !== true) return;
  localStorage.setItem('user', JSON.stringify({ ...user, password_change_pending: false }));
}
