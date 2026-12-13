"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import { adminUsersApi, type AdminUserDto } from "@/features/admin/admin-users.api";
import { useAuth } from "@/features/auth/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/states";
import { PageHeader, Surface } from "@/components/ui/surface";
import { cn, formatDate, initials } from "@/lib/utils";

type UserFilter = "all" | "students" | "admins" | "active" | "disabled";

export function AdminUsersView() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<UserFilter>("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminUserDto | null>(null);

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
      setCreateOpen(false);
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
    mutationFn: ({
      id,
      data,
    }: {
      id: number;
      data: Partial<{ is_active: boolean; is_staff: boolean }>;
    }) => adminUsersApi.update(id, data),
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
      setDeleteTarget(null);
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

  const users = useMemo(() => usersQuery.data?.users ?? [], [usersQuery.data]);

  const stats = useMemo(() => {
    const admins = users.filter((u) => u.is_staff || u.is_superuser).length;
    const active = users.filter((u) => u.is_active).length;
    const disabled = users.length - active;
    return {
      total: users.length,
      students: users.length - admins,
      admins,
      active,
      disabled,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    switch (filter) {
      case "students":
        return users.filter((u) => !u.is_staff && !u.is_superuser);
      case "admins":
        return users.filter((u) => u.is_staff || u.is_superuser);
      case "active":
        return users.filter((u) => u.is_active);
      case "disabled":
        return users.filter((u) => !u.is_active);
      default:
        return users;
    }
  }, [users, filter]);

  const filterTabs: { id: UserFilter; label: string; count: number }[] = [
    { id: "all", label: "All", count: stats.total },
    { id: "students", label: "Students", count: stats.students },
    { id: "admins", label: "Admins", count: stats.admins },
    { id: "active", label: "Active", count: stats.active },
    { id: "disabled", label: "Disabled", count: stats.disabled },
  ];

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        eyebrow="Administration · Accounts"
        title="User Management"
        description="Inspect registered accounts, create student or staff users, manage access roles, and control account status."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void usersQuery.refetch()}
              disabled={usersQuery.isFetching}
            >
              <RefreshCw
                className={cn("size-3.5", usersQuery.isFetching && "animate-spin")}
                aria-hidden
              />
              Refresh
            </Button>
            <Button variant="gold" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" aria-hidden />
              New User
            </Button>
          </div>
        }
      />

      {/* 4 Real KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Surface className="p-4">
          <div className="flex items-center justify-between text-xs text-fg-3">
            <span className="font-medium">Total Accounts</span>
            <Users className="size-4 text-gold-ink" aria-hidden />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular text-fg">
            {usersQuery.isLoading ? "—" : stats.total}
          </p>
          <p className="mt-0.5 text-[11px] text-fg-3">
            {stats.students} student{stats.students === 1 ? "" : "s"} registered
          </p>
        </Surface>

        <Surface className="p-4">
          <div className="flex items-center justify-between text-xs text-fg-3">
            <span className="font-medium">Active Accounts</span>
            <UserCheck className="size-4 text-success" aria-hidden />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular text-fg">
            {usersQuery.isLoading ? "—" : stats.active}
          </p>
          <p className="mt-0.5 text-[11px] text-fg-3">Enabled for platform sign-in</p>
        </Surface>

        <Surface className="p-4">
          <div className="flex items-center justify-between text-xs text-fg-3">
            <span className="font-medium">Administrators</span>
            <ShieldCheck className="size-4 text-gold-ink" aria-hidden />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular text-fg">
            {usersQuery.isLoading ? "—" : stats.admins}
          </p>
          <p className="mt-0.5 text-[11px] text-fg-3">Staff &amp; moderation privileges</p>
        </Surface>

        <Surface className="p-4">
          <div className="flex items-center justify-between text-xs text-fg-3">
            <span className="font-medium">Disabled Accounts</span>
            <UserX className="size-4 text-danger" aria-hidden />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold tabular text-fg">
            {usersQuery.isLoading ? "—" : stats.disabled}
          </p>
          <p className="mt-0.5 text-[11px] text-fg-3">Blocked from session creation</p>
        </Surface>
      </div>

      {/* Directory Surface */}
      <Surface className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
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

          <div
            role="tablist"
            aria-label="Filter users"
            className="flex flex-wrap items-center gap-1 rounded-xl border border-line bg-canvas p-1"
          >
            {filterTabs.map((t) => {
              const active = filter === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(t.id)}
                  className={cn(
                    "inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-all",
                    active
                      ? "bg-surface text-fg shadow-xs"
                      : "text-fg-3 hover:text-fg",
                  )}
                >
                  <span>{t.label}</span>
                  <span className="rounded-full bg-canvas px-1.5 font-mono text-[10px] text-fg-2">
                    {t.count}
                  </span>
                </button>
              );
            })}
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
        ) : filteredUsers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No users found"
            description={
              search || filter !== "all"
                ? "Try adjusting your search or filter."
                : "No user accounts registered."
            }
          />
        ) : (
          <div className="divide-y divide-line-subtle">
            {filteredUsers.map((u: AdminUserDto) => {
              const isSelf = currentUser?.id === u.id;
              const fullName = `${u.first_name} ${u.last_name}`.trim() || u.email;
              const isAdmin = u.is_staff || u.is_superuser;
              return (
                <div
                  key={u.id}
                  className="flex flex-col gap-3 rounded-lg px-2 py-3.5 transition-colors hover:bg-canvas/55 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-lg text-xs font-semibold",
                        isAdmin ? "bg-ink text-gold" : "border border-line bg-canvas text-fg-2",
                      )}
                    >
                      {initials(fullName)}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-fg">{fullName}</span>
                        <span className="font-mono text-xs text-fg-2">{u.email}</span>
                        {isAdmin ? (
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
                        {u.last_login ? ` · Last login ${formatDate(u.last_login)}` : " · Never signed in"}
                      </p>
                    </div>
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
                        onClick={() => setDeleteTarget(u)}
                        className="text-danger-ink hover:bg-danger-bg"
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

      {/* Create User Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent
          title="Create User Account"
          description="Add a new student or administrator account to Athenia."
          className="border border-line bg-surface p-6 sm:max-w-[480px]"
        >
          <form onSubmit={handleCreate} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-medium text-fg-2">Email</label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@athenia.local"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-medium text-fg-2">Password</label>
              <Input
                type="password"
                required
                minLength={8}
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
            <div className="flex items-center gap-2 rounded-lg border border-line bg-canvas px-3 py-2.5 sm:col-span-2">
              <input
                id="create-user-staff"
                type="checkbox"
                checked={isStaff}
                onChange={(e) => setIsStaff(e.target.checked)}
                className="size-4 rounded border-line accent-ink"
              />
              <label htmlFor="create-user-staff" className="text-xs font-medium text-fg">
                Grant administrator privileges (is_staff)
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="gold" size="sm" loading={createMutation.isPending}>
                Create Account
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent
          title="Delete user account?"
          description="This permanently removes the user account and its associated records."
          className="border border-line bg-surface p-6 sm:max-w-[420px]"
        >
          {deleteTarget && (
            <div className="mt-4 space-y-4">
              <div className="flex items-start gap-2.5 rounded-lg border border-danger/25 bg-danger-bg/60 p-3 text-xs text-danger-ink">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <div>
                  <p className="font-semibold">{deleteTarget.email}</p>
                  <p className="mt-0.5 text-fg-2">
                    This action cannot be undone. Consider disabling the account instead if you want to preserve learning history.
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="secondary" size="sm" onClick={() => setDeleteTarget(null)}>
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  loading={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate(deleteTarget.id)}
                >
                  Delete Account
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
