import api from './api';
import type { Driver } from '@/types';

export const driverService = {
  async registerDriver(data: Omit<Driver, 'id'>): Promise<Driver> {
    const res = await api.post<Driver>('/drivers/register', data);
    return res.data;
  },

  async getAllDrivers(): Promise<Driver[]> {
    const res = await api.get<Driver[]>('/drivers');
    return res.data;
  },

  async getAvailableDrivers(): Promise<Driver[]> {
    const res = await api.get<Driver[]>('/drivers/available');
    return res.data;
  },

  async getDriverById(id: number): Promise<Driver> {
    const res = await api.get<Driver>(`/drivers/${id}`);
    return res.data;
  },

  async updateAvailability(id: number, available: boolean): Promise<Driver> {
    const res = await api.put<Driver>(`/drivers/${id}/availability`, null, {
      params: { available },
    });
    return res.data;
  },
};
