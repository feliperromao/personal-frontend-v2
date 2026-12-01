import type { PlanTrial } from './types';

const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' });
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export function activePlanTrial(trial?: PlanTrial | null): PlanTrial | null {
  return trial && Date.parse(trial.expires_at) > Date.now() ? trial : null;
}

export function formatTrialExpiry(expiresAt: string, includeTime = false) {
  return (includeTime ? dateTime : date).format(new Date(expiresAt));
}
