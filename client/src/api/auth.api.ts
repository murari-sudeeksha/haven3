import type { ApiResponse, AuthPayload, User } from '@/types';
import { apiClient, setStoredAccessToken } from './client';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role: 'BUYER' | 'SELLER';
  phone?: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export const authApi = {
  async register(input: RegisterInput): Promise<AuthPayload> {
    const res = await apiClient.post<ApiResponse<AuthPayload>>('/auth/register', input);
    setStoredAccessToken(res.data.data.accessToken);
    return res.data.data;
  },

  async login(input: LoginInput): Promise<AuthPayload> {
    const res = await apiClient.post<ApiResponse<AuthPayload>>('/auth/login', input);
    setStoredAccessToken(res.data.data.accessToken);
    return res.data.data;
  },

  async refresh(): Promise<AuthPayload> {
    const res = await apiClient.post<ApiResponse<AuthPayload>>('/auth/refresh', {});
    setStoredAccessToken(res.data.data.accessToken);
    return res.data.data;
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post('/auth/logout', {});
    } finally {
      setStoredAccessToken(null);
    }
  },

  async me(): Promise<User> {
    const res = await apiClient.get<ApiResponse<{ user: User }>>('/auth/me');
    return res.data.data.user;
  },

  async changePassword(input: ChangePasswordInput): Promise<void> {
    await apiClient.put('/auth/change-password', input);
    setStoredAccessToken(null);
  }
};
