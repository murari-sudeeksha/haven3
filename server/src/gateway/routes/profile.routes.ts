import { Router } from 'express';
import { authService } from '../../application-services/authService';
import { userService } from '../../application-services/userService';
import { AUTH_CONFIG } from '../../config/constants';
import { getEnv } from '../../config/env';
import { AppError } from '../../utils/appError';
import { asyncHandler } from '../../utils/asyncHandler';
import { sendSuccess } from '../../utils/response';
import { requireAuth } from '../middleware/authMiddleware';
import { uploadAvatarMiddleware } from '../middleware/uploadMiddleware';
import { validateRequest } from '../middleware/validateRequest';
import { changePasswordSchema } from '../validators/auth.validators';
import { updateProfileSchema } from '../validators/user.validators';

const router = Router();

router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const user = await userService.getProfile(req.user!.id);
    sendSuccess(res, 200, 'Profile retrieved successfully', { user });
  })
);

router.patch(
  '/',
  validateRequest({ body: updateProfileSchema }),
  asyncHandler(async (req, res) => {
    const user = await userService.updateProfile(req.user!.id, req.body);
    sendSuccess(res, 200, 'Profile updated successfully', { user });
  })
);

router.post(
  '/avatar',
  uploadAvatarMiddleware.single('avatar'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw AppError.badRequest('Avatar image file is required (field name: avatar)');
    }
    const user = await userService.updateAvatar(req.user!.id, req.file.filename);
    sendSuccess(res, 200, 'Avatar updated successfully', {
      avatarUrl: user.avatar,
      user
    });
  })
);

router.put(
  '/password',
  validateRequest({ body: changePasswordSchema }),
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    await authService.changePassword(req.user!.id, currentPassword, newPassword);
    const env = getEnv();
    res.clearCookie(AUTH_CONFIG.REFRESH_COOKIE_NAME, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/auth'
    });
    sendSuccess(res, 200, 'Password changed successfully. Please sign in again.', {});
  })
);

export default router;
