import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Eye, EyeOff, Home } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { getApiErrorMessage } from '@/api/client';
import { BrandLogo, Button, Input } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { cn, getDashboardPathForRole } from '@/lib/utils';

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().email('Valid email address is required'),
  phone: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || /^[+\d\s\-()]{7,20}$/.test(v), 'Enter a valid phone number'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Za-z]/, 'Must include at least one letter')
    .regex(/[0-9]/, 'Must include at least one number'),
  role: z.enum(['BUYER', 'SELLER'])
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'SELLER' ? 'SELLER' : 'BUYER';
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting }
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: initialRole }
  });

  const selectedRole = watch('role');

  const onSubmit = async (values: RegisterFormValues) => {
    try {
      const user = await registerUser({
        name: values.name,
        email: values.email,
        password: values.password,
        role: values.role,
        ...(values.phone ? { phone: values.phone } : {})
      });
      toast.success('Account created successfully!');
      navigate(getDashboardPathForRole(user.role), { replace: true });
    } catch (err) {
      const message = getApiErrorMessage(err, 'Unable to create account');
      setError('root', { message });
      toast.error(message);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16">
        <div className="mx-auto w-full max-w-md space-y-7">
          <BrandLogo />
          <div>
            <h1 className="font-display text-4xl font-semibold text-ink">Create your Haven account</h1>
            <p className="mt-2 text-sm text-ink-muted">
              Join as a buyer to save & inquire on homes, or as a seller to list properties.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {errors.root && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                {errors.root.message}
              </div>
            )}

            <div className="space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                I want to
              </p>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { role: 'BUYER' as const, label: 'Buy a Home', sub: 'Search & inquire', icon: Home },
                  { role: 'SELLER' as const, label: 'List Property', sub: 'Sell & manage', icon: Building2 }
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = selectedRole === opt.role;
                  return (
                    <button
                      key={opt.role}
                      type="button"
                      onClick={() => setValue('role', opt.role)}
                      className={cn(
                        'flex items-center gap-3 rounded-xl border p-3 text-left transition',
                        active
                          ? 'border-gold bg-gold-soft/60 text-earth-deep dark:bg-gold/15 dark:text-ivory'
                          : 'border-stone-border bg-sand text-ink hover:border-gold/50'
                      )}
                    >
                      <Icon className={cn('h-5 w-5 shrink-0', active ? 'text-gold' : 'text-ink-muted')} />
                      <div>
                        <p className="text-xs font-semibold">{opt.label}</p>
                        <p className="text-[11px] text-ink-muted">{opt.sub}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <Input
              label="Full Name"
              placeholder="Aarav Mehta"
              error={errors.name?.message}
              {...register('name')}
            />
            <Input
              label="Email Address"
              type="email"
              placeholder="you@example.com"
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label="Phone (Optional)"
              placeholder="+91 9876543210"
              error={errors.phone?.message}
              {...register('phone')}
            />
            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Min 8 chars, letters & numbers"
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

            <Button type="submit" className="w-full" size="lg" isLoading={isSubmitting}>
              Create {selectedRole === 'SELLER' ? 'Seller' : 'Buyer'} Account
            </Button>
          </form>

          <p className="text-center text-sm text-ink-muted">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-gold hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>

      <div className="relative hidden overflow-hidden bg-earth-deep lg:block">
        <img
          src="https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1400&q=85"
          alt="Luxury Indian villa"
          className="h-full w-full object-cover opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-earth-deep/90 via-earth-deep/30 to-transparent" />
        <div className="absolute bottom-14 left-12 right-12 text-ivory">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold-dark">
            Verified Marketplace
          </p>
          <h2 className="mt-3 font-display text-4xl font-semibold leading-tight">
            Only published listings from active sellers appear in public discovery.
          </h2>
        </div>
      </div>
    </div>
  );
}
