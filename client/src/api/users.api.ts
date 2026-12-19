import type { ApiResponse, BuyerDashboardStats, User } from '@/types';
import { apiClient } from './client';

export const usersApi = {
  async getProfile(): Promise<User> {
    const res = await apiClient.get<ApiResponse<{ user: User }>>('/profile');
    return res.data.data.user;
  },

  async updateProfile(input: { name?: string; phone?: string | null }): Promise<User> {
    const res = await apiClient.patch<ApiResponse<{ user: User }>>('/profile', input);
    return res.data.data.user;
  },

  async uploadAvatar(file: File): Promise<{ avatarUrl: string; user: User }> {
    const formData = new FormData();
    formData.append('avatar', file);
    const res = await apiClient.post<ApiResponse<{ avatarUrl: string; user: User }>>(
      '/profile/avatar',
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' }
      }
    );
    return res.data.data;
  },

  async getBuyerDashboard(): Promise<BuyerDashboardStats> {
    const res = await apiClient.get<ApiResponse<BuyerDashboardStats>>('/buyer/dashboard');
    return res.data.data;
  }
};
