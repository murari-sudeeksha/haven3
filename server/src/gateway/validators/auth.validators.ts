import { z } from 'zod';
import { PUBLIC_REGISTRATION_ROLES } from '../../config/constants';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().email('Valid email address is required').max(255).toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password must be at most 72 characters')
    .regex(/[A-Za-z]/, 'Password must include at least one letter')
    .regex(/[0-9]/, 'Password must include at least one number'),
  // ADMIN self-registration is strictly prohibited.
  role: z.enum(PUBLIC_REGISTRATION_ROLES, {
    errorMap: () => ({ message: 'Role must be BUYER or SELLER' })
  }),
  phone: z
    .string()
    .trim()
    .min(7, 'Phone number is too short')
    .max(20, 'Phone number is too long')
    .regex(/^[+\d\s\-()]+$/, 'Invalid phone number format')
    .optional()
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z.string().min(1, 'Password is required').max(72)
});

export const refreshSchema = z
  .object({
    refreshToken: z.string().min(1).optional()
  })
  .optional();

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(72),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .max(72, 'New password must be at most 72 characters')
    .regex(/[A-Za-z]/, 'New password must include at least one letter')
    .regex(/[0-9]/, 'New password must include at least one number')
});
