"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Shield, Trash2, UserCheck, UserX, Users, X } from "lucide-react";
import { toast } from "sonner";
import { adminUsersApi, type AdminUserDto } from "@/features/admin/admin-users.api";
import { useAuth } from "@/features/auth/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { PageHeader, Surface } from "@/components/ui/surface";
import { formatDate } from "@/lib/utils";

export function AdminUsersView() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [isStaff, setIsStaff] = useState(false);

  const usersQuery = useQuery({
    queryKey: ["admin", "users", search],
    queryFn: () => adminUsersApi.list(search),
    staleTime: 15_000,
    retry: false,
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
  };

  const createMutation = useMutation({
    mutationFn: adminUsersApi.create,
    onSuccess: (res) => {
      toast.success(`User ${res.user.email} created`);
      setShowCreate(false);
      setEmail("");
      setPassword("");
      setFirstName("");
      setLastName("");
      setIsStaff(false);
      invalidate();
    },
    onError: (err: Error) => toast.error(err.message || "Could not create user"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<{ is_active: boolean; is_staff: boolean }> }) =>
      adminUsersApi.update(id, data),
    onSuccess: (res) => {
      toast.success(`Updated ${res.user.email}`);
      invalidate();
    },
    onError: (err: Error) => toast.error(err.message || "Could not update user"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminUsersApi.remove(id),
    onSuccess: () => {
      toast.success("User deleted");
      invalidate();
    },
    onError: (err: Error) => toast.error(err.message || "Could not delete user"),
  });

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate({
      email,
      password,
      first_name: firstName,
      last_name: lastName,
      is_staff: isStaff,
      is_active: true,
    });
  }

  const users = usersQuery.data?.users ?? [];

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        eyebrow="Administration · Accounts"
        title="User Management"
        description="Inspect registered accounts, create new student or staff users, toggle active status, or remove accounts."
        actions={
          <Button variant="gold" size="sm" onClick={() => setShowCreate((v) => !v)}>
            <Plus className="size-4" aria-hidden />
            New User
          </Button>
        }
      />

      {showCreate && (
        <Surface className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-fg">Create User Account</h2>
            <Button variant="ghost" size="xs" onClick={() => setShowCreate(false)}>
              <X className="size-4" />
            </Button>
          </div>
          <form onSubmit={handleCreate} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-fg-2">Email</label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@athenia.local"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-fg-2">Password</label>
              <Input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-fg-2">First name</label>
              <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-fg-2">Last name</label>
              <Input value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </div>
            <div className="flex items-center gap-2 sm:col-span-2">
              <input
                id="create-user-staff"
                type="checkbox"
                checked={isStaff}
                onChange={(e) => setIsStaff(e.target.checked)}
                className="size-4 rounded border-line"
              />
              <label htmlFor="create-user-staff" className="text-xs font-medium text-fg">
                Grant administrator privileges (is_staff)
              </label>
            </div>
            <div className="flex justify-end sm:col-span-2">
              <Button type="submit" variant="gold" size="sm" disabled={createMutation.isPending}>
                Create Account
              </Button>
            </div>
          </form>
        </Surface>
      )}

      <Surface className="p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-3">
          <div className="relative flex-1 max-w-md">
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search users by email or name..."
              leading={<Search />}
              className="h-9 text-xs"
            />
          </div>
        </div>

        {usersQuery.isLoading ? (
          <Skeleton className="h-48 rounded-xl" />
        ) : usersQuery.isError ? (
          <ErrorState
            title="Could not load users"
            description="Administrator permissions required."
            onRetry={() => {
              void usersQuery.refetch();
            }}
          />
        ) : users.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No users found"
            description={search ? "Try a different search query." : "No user accounts registered."}
          />
        ) : (
          <div className="divide-y divide-line-subtle">
            {users.map((u: AdminUserDto) => {
              const isSelf = currentUser?.id === u.id;
              const fullName = `${u.first_name} ${u.last_name}`.trim() || u.email;
              return (
                <div
                  key={u.id}
                  className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-fg">{fullName}</span>
                      <span className="font-mono text-xs text-fg-2">{u.email}</span>
                      {(u.is_staff || u.is_superuser) ? (
                        <Badge tone="gold">Admin</Badge>
                      ) : (
                        <Badge tone="neutral">Student</Badge>
                      )}
                      <Badge tone={u.is_active ? "success" : "danger"}>
                        {u.is_active ? "Active" : "Disabled"}
                      </Badge>
                      {isSelf && <Badge tone="info">You</Badge>}
                    </div>
                    <p className="text-xs text-fg-3">
                      Joined {formatDate(u.date_joined)}
                      {u.last_login ? ` · Last login ${formatDate(u.last_login)}` : ""}
                    </p>
                  </div>

                  {!isSelf && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        variant="secondary"
                        size="xs"
                        disabled={updateMutation.isPending}
                        onClick={() =>
                          updateMutation.mutate({ id: u.id, data: { is_active: !u.is_active } })
                        }
                      >
                        {u.is_active ? (
                          <>
                            <UserX className="size-3.5" />
                            Disable
                          </>
                        ) : (
                          <>
                            <UserCheck className="size-3.5" />
                            Enable
                          </>
                        )}
                      </Button>

                      <Button
                        variant="secondary"
                        size="xs"
                        disabled={updateMutation.isPending}
                        onClick={() =>
                          updateMutation.mutate({ id: u.id, data: { is_staff: !u.is_staff } })
                        }
                      >
                        <Shield className="size-3.5" />
                        {u.is_staff ? "Revoke Admin" : "Make Admin"}
                      </Button>

                      <Button
                        variant="ghost"
                        size="xs"
                        disabled={deleteMutation.isPending}
                        onClick={() => deleteMutation.mutate(u.id)}
                      >
                        <Trash2 className="size-3.5 text-danger" />
                        Delete
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Surface>
    </div>
  );
}
