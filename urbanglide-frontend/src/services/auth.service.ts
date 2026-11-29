import api from './api';
import type { User, LoginRequest, LoginOtpChallengeResponse, RegisterRequest, AuthLoginResponse } from '@/types';

function isAuthLoginResponse(value: unknown): value is AuthLoginResponse {
  return typeof value === 'object'
    && value !== null
    && 'message' in value
    && typeof value.message === 'string'
    && 'token' in value
    && typeof value.token === 'string'
    && value.token.length > 0;
}

function isLoginOtpChallengeResponse(value: unknown): value is LoginOtpChallengeResponse {
  return typeof value === 'object'
    && value !== null
    && 'message' in value
    && typeof value.message === 'string'
    && 'challengeId' in value
    && typeof value.challengeId === 'string'
    && value.challengeId.length > 0
    && 'expiresInSeconds' in value
    && typeof value.expiresInSeconds === 'number';
}

function isUser(value: unknown): value is User {
  return typeof value === 'object'
    && value !== null
    && 'id' in value
    && typeof value.id === 'number'
    && 'username' in value
    && typeof value.username === 'string'
    && 'role' in value
    && typeof value.role === 'string';
}

export const authService = {
  async register(data: RegisterRequest): Promise<User> {
    const res = await api.post<User>('/auth/register', data);
    return res.data;
  },

  async requestLoginOtp(data: LoginRequest): Promise<LoginOtpChallengeResponse> {
    const res = await api.post<unknown>('/auth/login', data);
    if (!isLoginOtpChallengeResponse(res.data)) {
      throw new Error('The authentication service did not start email verification. The backend may be unavailable.');
    }
    return res.data;
  },

  async verifyLoginOtp(challengeId: string, otp: string): Promise<AuthLoginResponse> {
    const res = await api.post<unknown>('/auth/verify-otp', { challengeId, otp });
    if (!isAuthLoginResponse(res.data)) {
      throw new Error('The authentication service did not return a login session.');
    }
    return res.data;
  },

  async resendLoginOtp(challengeId: string): Promise<void> {
    await api.post('/auth/resend-otp', { challengeId });
  },

  async getUserByIdentity(identity: string, token?: string): Promise<User> {
    const res = await api.get<unknown>(`/auth/user/${encodeURIComponent(identity)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!isUser(res.data)) {
      throw new Error('The authentication service returned an invalid user profile.');
    }
    return res.data;
  },
};
