import { readSessionUser, sessionIdentity } from '../../auth/sessionUser';
import { isAxiosError } from 'axios';
import type { PlanTrial } from '../../domain/types';
import api from '../@shared/api';

export interface BillingUsage {
  students: number;
  exercises: number;
  trainings: number;
}

export interface BillingStatus {
  active_plan_id: string | null;
  usage?: BillingUsage | null;
  subscription_id: string | null;
  subscription_trial: PlanTrial | null;
  pending_plan_id: string | null;
  can_change_plan: boolean;
  checkout_state: 'creating' | 'open' | 'paid' | 'canceled' | 'expired' | null;
  checkout_reference: string | null;
  checkout_value: number | null;
}

export function updateStoredPlan(status: BillingStatus, account: string | undefined) {
  if (!account || account !== sessionIdentity()) return;
  const user = readSessionUser();
  if (user.type !== 'PERSONAL') return;
  localStorage.setItem('user', JSON.stringify({
    ...user,
    subscription_id: status.subscription_id,
    subscription_trial: status.subscription_trial,
    pending_subscription_id: status.pending_plan_id,
  }));
}

export async function openCheckout(planId: string) {
  const { data } = await api.post<{ url: string | null }>('/billing/checkout', { subscription_id: planId });
  if (data.url) window.location.assign(data.url);
  return Boolean(data.url);
}

export function billingError(error: unknown, fallback: string) {
  if (!isAxiosError(error)) return fallback;
  const message = error.response?.data?.message;
  if (typeof message === 'string' && [400, 403, 404, 409, 502, 503].includes(error.response?.status ?? 0)) return message;
  return fallback;
}
