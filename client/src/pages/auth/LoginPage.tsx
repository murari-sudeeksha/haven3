import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { getApiErrorMessage } from '@/api/client';
import { BrandLogo, Button, Input } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { getDashboardPathForRole } from '@/lib/utils';

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required')
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting }
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema)
  });

  const onSubmit = async (values: LoginFormValues) => {
    try {
      const user = await login(values);
      toast.success(`Welcome back, ${user.name}`);
      const redirectFrom = (location.state as { from?: string } | null)?.from;
      const target =
        redirectFrom && !redirectFrom.startsWith('/login')
          ? redirectFrom
          : getDashboardPathForRole(user.role);
      navigate(target, { replace: true });
    } catch (err) {
      const message = getApiErrorMessage(err, 'Invalid email or password');
      setError('root', { message });
      toast.error(message);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16">
        <div className="mx-auto w-full max-w-md space-y-8">
          <BrandLogo />
          <div>
            <h1 className="font-display text-4xl font-semibold text-ink">Welcome back</h1>
            <p className="mt-2 text-sm text-ink-muted">
              Sign in to access your saved properties, inquiries, and Haven dashboard.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            {errors.root && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                {errors.root.message}
              </div>
            )}

            <Input
              label="Email Address"
              type="email"
              placeholder="you@example.com"
              autoComplete="email"
              error={errors.email?.message}
              {...register('email')}
            />

            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter your password"
              autoComplete="current-password"
              error={errors.password?.message}
              rightSlot={
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="hover:text-ink"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
              {...register('password')}
            />

            <div className="flex justify-end">
              <Link to="/forgot-password" className="text-xs font-medium text-gold hover:underline">
                Forgot password?
              </Link>
            </div>

            <Button type="submit" className="w-full" size="lg" isLoading={isSubmitting}>
              Sign In
            </Button>
          </form>

          <p className="text-center text-sm text-ink-muted">
            New to Haven?{' '}
            <Link to="/register" className="font-semibold text-gold hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>

      <div className="relative hidden overflow-hidden bg-earth-deep lg:block">
        <img
          src="https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1400&q=85"
          alt="Modern luxury residence"
          className="h-full w-full object-cover opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-earth-deep/90 via-earth-deep/30 to-transparent" />
        <div className="absolute bottom-14 left-12 right-12 text-ivory">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold-dark">
            Curated Living
          </p>
          <h2 className="mt-3 font-display text-4xl font-semibold leading-tight">
            Discover homes chosen with clarity, trust, and intelligence.
          </h2>
        </div>
      </div>
    </div>
  );
}
