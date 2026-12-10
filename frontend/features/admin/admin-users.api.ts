import { api } from "@/lib/api/client";

export interface AdminUserDto {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  is_staff: boolean;
  is_superuser: boolean;
  is_active: boolean;
  date_joined: string;
  last_login: string | null;
}

export const adminUsersApi = {
  list: (q?: string) =>
    api.get<{ users: AdminUserDto[] }>(
      q?.trim() ? `/auth/admin/users/?q=${encodeURIComponent(q.trim())}` : "/auth/admin/users/",
    ),

  create: (input: {
    email: string;
    password: string;
    first_name?: string;
    last_name?: string;
    is_staff?: boolean;
    is_active?: boolean;
  }) => api.post<{ user: AdminUserDto }>("/auth/admin/users/", input),

  update: (
    id: number,
    input: Partial<{
      email: string;
      first_name: string;
      last_name: string;
      is_staff: boolean;
      is_active: boolean;
    }>,
  ) => api.patch<{ user: AdminUserDto }>(`/auth/admin/users/${id}/`, input),

  remove: (id: number) => api.delete<void>(`/auth/admin/users/${id}/`),
};
