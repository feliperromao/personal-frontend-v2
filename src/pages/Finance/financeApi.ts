import api from '../@shared/api';

export const paymentMethods = {
  PIX: 'Pix',
  CASH: 'Dinheiro',
  CREDIT_CARD: 'Cartão de crédito',
  DEBIT_CARD: 'Cartão de débito',
  BANK_TRANSFER: 'Transferência bancária',
  BOLETO: 'Boleto',
  OTHER: 'Outro',
};

export type PaymentMethod = keyof typeof paymentMethods;

interface Payment {
  amount_cents: number;
  method: PaymentMethod;
}

export interface FinanceStudent {
  student_id: string;
  name: string;
  active: boolean;
  monthly_fee_cents: number | null;
  payment: Payment | null;
}

interface MonthlyFinance {
  month: string;
  totals: { expected_cents: number; received_cents: number; active_count: number; unpaid_count: number };
  students: FinanceStudent[];
}

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export const formatMoney = (cents: number) => currency.format(cents / 100);

export const fetchMonthlyFinance = async (month: string, signal: AbortSignal) =>
  (await api.get<MonthlyFinance>(`/finance/${month}`, { signal })).data;

export const savePayment = (month: string, studentId: string, payment: Payment) =>
  api.put(`/finance/${month}/students/${studentId}`, payment);

export const removePayment = (month: string, studentId: string) =>
  api.delete(`/finance/${month}/students/${studentId}`);
