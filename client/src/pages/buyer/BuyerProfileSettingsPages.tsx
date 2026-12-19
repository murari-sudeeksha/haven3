import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Camera, Moon, Sun } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { authApi } from '@/api/auth.api';
import { getApiErrorMessage } from '@/api/client';
import { usersApi } from '@/api/users.api';
import { Badge, Button, Input } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { formatDate, resolveAssetUrl } from '@/lib/utils';

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  phone: z.string().trim().max(20).optional()
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .regex(/[A-Za-z]/, 'Must include at least one letter')
    .regex(/[0-9]/, 'Must include at least one number')
});

export function BuyerProfilePage() {
  const { user, setUser, logout } = useAuth();
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const profileForm = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user?.name ?? '',
      phone: user?.phone ?? ''
    }
  });

  const passwordForm = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema)
  });

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const result = await usersApi.uploadAvatar(file);
      setUser(result.user);
      toast.success('Profile avatar updated');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Avatar upload failed'));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const onProfileSubmit = async (values: z.infer<typeof profileSchema>) => {
    try {
      const updated = await usersApi.updateProfile({
        name: values.name,
        phone: values.phone ? values.phone : null
      });
      setUser(updated);
      toast.success('Profile updated');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const onPasswordSubmit = async (values: z.infer<typeof passwordSchema>) => {
    try {
      await authApi.changePassword(values);
      toast.success('Password changed. Please sign in again.');
      await logout();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Account</p>
        <h1 className="mt-1 font-display text-4xl font-semibold text-ink">My Profile</h1>
      </div>

      {/* Avatar + Summary */}
      <div className="flex flex-wrap items-center gap-6 rounded-2xl border border-stone-border bg-sand p-6 shadow-soft">
        <div className="relative">
          {user?.avatar ? (
            <img
              src={resolveAssetUrl(user.avatar) ?? ''}
              alt={user.name}
              className="h-20 w-20 rounded-full object-cover ring-2 ring-gold/40"
            />
          ) : (
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-gold-soft font-display text-3xl font-bold text-earth-deep">
              {user?.name?.charAt(0).toUpperCase() ?? 'B'}
            </span>
          )}
          <label className="absolute -bottom-1 -right-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-earth-deep text-ivory shadow transition hover:bg-gold">
            <Camera className="h-4 w-4" />
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              disabled={uploadingAvatar}
              onChange={handleAvatarChange}
            />
          </label>
        </div>
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-semibold text-ink">{user?.name}</h2>
          <p className="text-sm text-ink-muted">{user?.email}</p>
          <div className="flex items-center gap-2 pt-1">
            <Badge variant="gold">{user?.role}</Badge>
            <Badge variant="success">{user?.status}</Badge>
            <span className="text-xs text-ink-muted">Joined {formatDate(user?.created_at)}</span>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={profileForm.handleSubmit(onProfileSubmit)}
          className="space-y-4 rounded-2xl border border-stone-border bg-sand p-6 shadow-soft"
        >
          <h3 className="font-display text-2xl font-semibold text-ink">Personal Details</h3>
          <Input
            label="Full Name"
            error={profileForm.formState.errors.name?.message}
            {...profileForm.register('name')}
          />
          <Input
            label="Phone Number"
            placeholder="+91 9876543210"
            error={profileForm.formState.errors.phone?.message}
            {...profileForm.register('phone')}
          />
          <Button type="submit" isLoading={profileForm.formState.isSubmitting}>
            Save Changes
          </Button>
        </form>

        <form
          onSubmit={passwordForm.handleSubmit(onPasswordSubmit)}
          className="space-y-4 rounded-2xl border border-stone-border bg-sand p-6 shadow-soft"
        >
          <h3 className="font-display text-2xl font-semibold text-ink">Change Password</h3>
          <Input
            label="Current Password"
            type="password"
            error={passwordForm.formState.errors.currentPassword?.message}
            {...passwordForm.register('currentPassword')}
          />
          <Input
            label="New Password"
            type="password"
            error={passwordForm.formState.errors.newPassword?.message}
            {...passwordForm.register('newPassword')}
          />
          <Button type="submit" variant="outline" isLoading={passwordForm.formState.isSubmitting}>
            Update Password
          </Button>
        </form>
      </div>
    </div>
  );
}

export function BuyerSettingsPage() {
  const { theme, setTheme } = useTheme();
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Preferences</p>
        <h1 className="mt-1 font-display text-4xl font-semibold text-ink">Settings</h1>
      </div>

      <div className="space-y-4 rounded-2xl border border-stone-border bg-sand p-6 shadow-soft">
        <h2 className="font-display text-2xl font-semibold text-ink">Appearance</h2>
        <p className="text-sm text-ink-muted">
          Choose between Haven's warm light editorial theme or refined dark theme. Your preference persists across sessions.
        </p>
        <div className="flex gap-3 pt-2">
          <Button
            variant={theme === 'light' ? 'primary' : 'outline'}
            onClick={() => setTheme('light')}
          >
            <Sun className="h-4 w-4" /> Light Theme
          </Button>
          <Button
            variant={theme === 'dark' ? 'primary' : 'outline'}
            onClick={() => setTheme('dark')}
          >
            <Moon className="h-4 w-4" /> Dark Theme
          </Button>
        </div>
      </div>

      <div className="space-y-2 rounded-2xl border border-stone-border bg-sand p-6 text-sm shadow-soft">
        <h2 className="font-display text-2xl font-semibold text-ink">Account Metadata</h2>
        <p className="text-ink-muted">Email: <span className="font-medium text-ink">{user?.email}</span></p>
        <p className="text-ink-muted">Role: <span className="font-medium text-ink">{user?.role}</span></p>
        <p className="text-ink-muted">Status: <span className="font-medium text-ink">{user?.status}</span></p>
      </div>
    </div>
  );
}
