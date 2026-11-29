import api from './api';
import type { Payment, ProcessPaymentRequest } from '@/types';

export const paymentService = {
  async processPayment(data: ProcessPaymentRequest): Promise<Payment> {
    const res = await api.post<Payment>('/payments/process', data);
    return res.data;
  },

  async getAllPayments(): Promise<Payment[]> {
    const res = await api.get<Payment[]>('/payments');
    return res.data;
  },

  async getPaymentById(id: number): Promise<Payment> {
    const res = await api.get<Payment>(`/payments/${id}`);
    return res.data;
  },

  async getPaymentsByRideId(rideId: number): Promise<Payment[]> {
    const res = await api.get<Payment[]>(`/payments/ride/${rideId}`);
    return res.data;
  },

  async getPaymentsByUsername(username: string): Promise<Payment[]> {
    const res = await api.get<Payment[]>(`/payments/user/${username}`);
    return res.data;
  },
};
