import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Info } from 'lucide-react';
import { z } from 'zod';
import { BrandLogo, Button, Input } from '@/components/ui';

const schema = z.object({
  email: z.string().trim().email('Enter a valid email address')
});

export function ForgotPasswordPage() {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors }
  } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });

  const onSubmit = () => {
    setError('root', {
      message:
        'Password reset email API (POST /api/auth/forgot-password) is not yet available on the backend. Authenticated users can change their password under Dashboard → Profile.'
    });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-ivory px-6 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-stone-border bg-sand p-8 shadow-card">
        <BrandLogo />
        <div>
          <h1 className="font-display text-3xl font-semibold text-ink">Forgot password</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Enter your account email to request a password reset link.
          </p>
        </div>

        <div className="flex gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            The backend currently provides <code>PUT /api/auth/change-password</code> for signed-in users. Email reset token endpoints are not yet exposed.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {errors.root && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {errors.root.message}
            </p>
          )}
          <Input
            label="Email Address"
            type="email"
            placeholder="you@example.com"
            error={errors.email?.message}
            {...register('email')}
          />
          <Button type="submit" className="w-full">Request Reset Link</Button>
        </form>

        <div className="flex justify-between text-xs text-ink-muted">
          <Link to="/login" className="hover:text-gold">← Back to login</Link>
          <Link to="/reset-password" className="hover:text-gold">Have a token?</Link>
        </div>
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const resetSchema = z
    .object({
      token: z.string().min(6, 'Reset token is required'),
      newPassword: z.string().min(8, 'Password must be at least 8 characters'),
      confirmPassword: z.string()
    })
    .refine((d) => d.newPassword === d.confirmPassword, {
      message: 'Passwords do not match',
      path: ['confirmPassword']
    });

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors }
  } = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema) });

  const onSubmit = () => {
    setError('root', {
      message:
        'Password reset confirmation API (POST /api/auth/reset-password) is not yet implemented on the backend.'
    });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-ivory px-6 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-stone-border bg-sand p-8 shadow-card">
        <BrandLogo />
        <div>
          <h1 className="font-display text-3xl font-semibold text-ink">Reset password</h1>
          <p className="mt-1 text-sm text-ink-muted">Choose a new strong password for your account.</p>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {errors.root && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {errors.root.message}
            </p>
          )}
          <Input label="Reset Token" error={errors.token?.message} {...register('token')} />
          <Input label="New Password" type="password" error={errors.newPassword?.message} {...register('newPassword')} />
          <Input label="Confirm Password" type="password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
          <Button type="submit" className="w-full">Reset Password</Button>
        </form>
        <Link to="/login" className="block text-center text-xs text-ink-muted hover:text-gold">
          ← Back to login
        </Link>
      </div>
    </div>
  );
}

export function UnauthorizedPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-ivory px-6 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gold">403 Forbidden</p>
      <h1 className="mt-3 font-display text-5xl font-semibold text-ink">Access Restricted</h1>
      <p className="mt-2 max-w-md text-sm text-ink-muted">
        Your account role does not have permission to view this page.
      </p>
      <div className="mt-7 flex gap-3">
        <Link to="/"><Button variant="outline">Back Home</Button></Link>
        <Link to="/login"><Button>Switch Account</Button></Link>
      </div>
    </div>
  );
}
