import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { adminApi } from '@/api/admin.api';
import { getApiErrorMessage } from '@/api/client';
import { Badge, Button, ErrorState, Skeleton } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { formatDate } from '@/lib/utils';
import type { UserRole, UserStatus } from '@/types';

export function AdminUsersPage() {
  const { user: currentAdmin } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'' | UserRole>('');
  const [statusFilter, setStatusFilter] = useState<'' | UserStatus>('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'users', search, roleFilter, statusFilter],
    queryFn: () =>
      adminApi.listUsers({
        search: search.trim() || undefined,
        role: roleFilter || undefined,
        status: statusFilter || undefined,
        page: 1,
        limit: 50
      })
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: UserStatus }) =>
      adminApi.setUserStatus(id, status),
    onSuccess: (u) => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast.success(`User status set to ${u.status}`);
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const roleMutation = useMutation({
    mutationFn: ({ id, role }: { id: string; role: UserRole }) =>
      adminApi.setUserRole(id, role),
    onSuccess: (u) => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast.success(`User role updated to ${u.role}`);
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteUser(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      toast.success('User deleted');
    },
    onError: (err) => toast.error(getApiErrorMessage(err))
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Directory</p>
        <h1 className="mt-1 font-display text-4xl font-semibold text-ink">User Management</h1>
      </div>

      <div className="flex flex-wrap gap-3 rounded-2xl border border-stone-border bg-sand p-4 shadow-soft">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email..."
            className="h-10 w-full rounded-xl border border-stone-border bg-ivory pl-9 pr-3 text-sm text-ink focus:border-gold focus:outline-none"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as '' | UserRole)}
          className="h-10 rounded-xl border border-stone-border bg-ivory px-3 text-sm text-ink"
        >
          <option value="">All Roles</option>
          <option value="BUYER">BUYER</option>
          <option value="SELLER">SELLER</option>
          <option value="ADMIN">ADMIN</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as '' | UserStatus)}
          className="h-10 rounded-xl border border-stone-border bg-ivory px-3 text-sm text-ink"
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="INACTIVE">INACTIVE</option>
        </select>
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-stone-border bg-sand shadow-soft">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-stone-border bg-cream/60 text-[11px] uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-border">
              {(data?.items ?? []).map((u) => {
                const isSelf = u.id === currentAdmin?.id;
                return (
                  <tr key={u.id} className="hover:bg-cream/40">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink">{u.name} {isSelf && <span className="text-[10px] text-gold">(You)</span>}</p>
                      <p className="text-[11px] text-ink-muted">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        disabled={isSelf || roleMutation.isPending}
                        value={u.role}
                        onChange={(e) =>
                          roleMutation.mutate({ id: u.id, role: e.target.value as UserRole })
                        }
                        className="rounded-lg border border-stone-border bg-ivory px-2 py-1 text-xs font-medium text-ink disabled:opacity-60"
                      >
                        <option value="BUYER">BUYER</option>
                        <option value="SELLER">SELLER</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={u.status === 'ACTIVE' ? 'success' : 'danger'}>{u.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{formatDate(u.created_at)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isSelf}
                          onClick={() =>
                            statusMutation.mutate({
                              id: u.id,
                              status: u.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
                            })
                          }
                        >
                          {u.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        </Button>
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => {
                            if (window.confirm(`Delete user "${u.email}"?`)) {
                              deleteMutation.mutate(u.id);
                            }
                          }}
                          className="rounded-full p-2 text-red-600 hover:bg-red-50 disabled:opacity-35 dark:hover:bg-red-950/30"
                          aria-label="Delete user"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
