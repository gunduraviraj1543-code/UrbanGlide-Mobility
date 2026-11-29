import api from './api';
import type { PassQuote, SubscriptionPlan, UserSubscription } from '@/types';

export const subscriptionService = {
  async getAllPlans(): Promise<SubscriptionPlan[]> {
    const res = await api.get<SubscriptionPlan[]>('/subscriptions/plans');
    return res.data;
  },

  async getPlanById(id: number): Promise<SubscriptionPlan> {
    const res = await api.get<SubscriptionPlan>(`/subscriptions/plans/${id}`);
    return res.data;
  },

  async purchaseSubscription(username: string, planId: number): Promise<UserSubscription> {
    const res = await api.post<UserSubscription>('/subscriptions/purchase', null, {
      params: { username, planId },
    });
    return res.data;
  },

  async getUserSubscriptions(username: string): Promise<UserSubscription[]> {
    const res = await api.get<UserSubscription[]>(`/subscriptions/user/${username}`);
    return res.data;
  },

  async simulatePayment(subscriptionId: number, paymentMethod: string): Promise<UserSubscription> {
    const res = await api.post<UserSubscription>(`/subscriptions/demo-payment/${subscriptionId}`, null, {
      params: { paymentMethod },
    });
    return res.data;
  },

  async validatePass(
    username: string,
    passCode: string,
    rideId: number | undefined,
    fare: number,
  ): Promise<PassQuote> {
    const res = await api.post<PassQuote>('/subscriptions/validate-pass', {
      username,
      passCode,
      rideId,
      fare,
    });
    return res.data;
  },

};
