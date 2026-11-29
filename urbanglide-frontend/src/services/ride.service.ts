import api from './api';
import type { Ride, BookRideRequest } from '@/types';

export const rideService = {
  async bookRide(data: BookRideRequest): Promise<Ride> {
    const res = await api.post<Ride>('/rides/book', data);
    return res.data;
  },

  async getAllRides(): Promise<Ride[]> {
    const res = await api.get<Ride[]>('/rides');
    return res.data;
  },

  async getRideById(id: number): Promise<Ride> {
    const res = await api.get<Ride>(`/rides/${id}`);
    return res.data;
  },

  async applyPass(id: number, username: string, passCode: string): Promise<Ride> {
    const res = await api.post<Ride>(`/rides/${id}/apply-pass`, { username, passCode });
    return res.data;
  },

  async updateRideStatus(id: number, status: string): Promise<Ride> {
    const res = await api.put<Ride>(`/rides/${id}/status`, null, {
      params: { status },
    });
    return res.data;
  },

  async cancelRide(id: number, username: string, reason: string): Promise<Ride> {
    const res = await api.put<Ride>(`/rides/${id}/cancel`, { username, reason });
    return res.data;
  },

  async verifyOtp(id: number, otp: string): Promise<string> {
    const res = await api.post<string>(`/rides/${id}/verify-otp`, null, {
      params: { otp },
    });
    return res.data;
  },

  async assignDriver(rideId: number, driverId: number): Promise<Ride> {
    const res = await api.put<Ride>(`/rides/${rideId}/assign-driver`, null, {
      params: { driverId },
    });
    return res.data;
  },
};
