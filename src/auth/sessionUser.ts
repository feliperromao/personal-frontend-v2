import type { User } from '../domain/types';

export function readSessionUser(): Partial<User> {
  try {
    return JSON.parse(localStorage.getItem('user') || '{}') ?? {};
  } catch {
    return {};
  }
}
