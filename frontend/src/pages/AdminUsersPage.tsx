import { useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, UserPlus } from "lucide-react";
import { useCurrentUser } from "../features/auth/useCurrentUser";
import { apiDelete, apiGet, apiPatch, apiPost } from "../lib/api-client";

type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "user";
  status: "active" | "inactive";
  createdAt: string;
  updatedAt: string;
};

type ApiResponse<T> = {
  data: T;
  meta: unknown;
};

type UserForm = {
  name: string;
  email: string;
  password: string;
  role: "admin" | "user";
  status: "active" | "inactive";
};

const emptyForm: UserForm = {
  name: "",
  email: "",
  password: "",
  role: "user",
  status: "active"
};

export function AdminUsersPage() {
  const queryClient = useQueryClient();
  const meQuery = useCurrentUser();
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<UserForm>(emptyForm);
  const [error, setError] = useState("");

  const usersQuery = useQuery({
    queryKey: ["admin-users", search],
    queryFn: () =>
      apiGet<ApiResponse<AdminUser[]>>(
        `/admin/users${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ""}`
      )
  });

  const createMutation = useMutation({
    mutationFn: (value: UserForm) => apiPost<ApiResponse<AdminUser>>("/admin/users", value),
    onSuccess: () => {
      setForm(emptyForm);
      setShowCreate(false);
      setError("");
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (mutationError: Error) => setError(mutationError.message)
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<AdminUser> }) =>
      apiPatch<ApiResponse<AdminUser>>(`/admin/users/${id}`, data),
    onSuccess: () => {
      setError("");
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (mutationError: Error) => setError(mutationError.message)
  });

  const resetMutation = useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) =>
      apiPost<ApiResponse<{ passwordReset: boolean }>>(`/admin/users/${id}/reset-password`, {
        password
      }),
    onSuccess: () => setError(""),
    onError: (mutationError: Error) => setError(mutationError.message)
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiDelete<ApiResponse<{ deleted: boolean }>>(`/admin/users/${id}`),
    onSuccess: () => {
      setError("");
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (mutationError: Error) => setError(mutationError.message)
  });

  if (meQuery.isLoading) return null;
  if (meQuery.data?.data.role !== "admin") return <Navigate to="/" replace />;

  const users = usersQuery.data?.data ?? [];

  function submitCreate(event: FormEvent) {
    event.preventDefault();
    createMutation.mutate(form);
  }

  function resetPassword(user: AdminUser) {
    const password = window.prompt(`Password baru untuk ${user.email}`);
    if (!password) return;
    resetMutation.mutate({ id: user.id, password });
  }

  function deleteUser(user: AdminUser) {
    if (!window.confirm(`Hapus user ${user.email}? Tindakan ini tidak dapat dibatalkan.`)) return;
    deleteMutation.mutate(user.id);
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sage">Administrasi</p>
          <h1 className="mt-1 text-2xl font-semibold text-ink">Manajemen user</h1>
          <p className="mt-1 text-sm text-sage">Kelola akun, role, status, dan password user.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((open) => !open)}
          className="flex min-h-11 items-center gap-2 rounded-xl bg-juniper px-4 text-sm font-medium text-white"
        >
          <UserPlus className="h-4 w-4" />
          Tambah user
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {showCreate && (
        <form onSubmit={submitCreate} className="grid gap-3 rounded-2xl border border-quiet bg-paper p-4 md:grid-cols-2">
          <label className="text-sm text-ink">
            Nama
            <input
              required
              minLength={2}
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              className="mt-1 min-h-11 w-full rounded-xl border border-quiet bg-mist px-3"
            />
          </label>
          <label className="text-sm text-ink">
            Email
            <input
              required
              type="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              className="mt-1 min-h-11 w-full rounded-xl border border-quiet bg-mist px-3"
            />
          </label>
          <label className="text-sm text-ink">
            Password
            <input
              required
              type="password"
              minLength={12}
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
              className="mt-1 min-h-11 w-full rounded-xl border border-quiet bg-mist px-3"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm text-ink">
              Role
              <select
                value={form.role}
                onChange={(event) => setForm({ ...form, role: event.target.value as UserForm["role"] })}
                className="mt-1 min-h-11 w-full rounded-xl border border-quiet bg-mist px-3"
              >
                <option value="user">User</option>
                <option value="admin">Admin</option>
              </select>
            </label>
            <label className="text-sm text-ink">
              Status
              <select
                value={form.status}
                onChange={(event) => setForm({ ...form, status: event.target.value as UserForm["status"] })}
                className="mt-1 min-h-11 w-full rounded-xl border border-quiet bg-mist px-3"
              >
                <option value="active">Aktif</option>
                <option value="inactive">Nonaktif</option>
              </select>
            </label>
          </div>
          <div className="md:col-span-2">
            <button
              disabled={createMutation.isPending}
              type="submit"
              className="min-h-11 rounded-xl bg-juniper px-4 text-sm font-medium text-white disabled:opacity-60"
            >
              Simpan
            </button>
          </div>
        </form>
      )}

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-sage" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Cari nama atau email"
          className="min-h-11 w-full rounded-xl border border-quiet bg-paper pl-9 pr-3 text-sm"
        />
      </div>

      {usersQuery.isLoading && <p className="text-sm text-sage">Memuat user...</p>}
      {!usersQuery.isLoading && users.length === 0 && (
        <p className="rounded-xl border border-quiet bg-paper p-4 text-sm text-sage">Tidak ada user.</p>
      )}

      <div className="overflow-x-auto rounded-2xl border border-quiet bg-paper">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-quiet bg-mist text-xs uppercase text-sage">
            <tr>
              <th className="p-3">Nama</th>
              <th className="p-3">Email</th>
              <th className="p-3">Role</th>
              <th className="p-3">Status</th>
              <th className="p-3">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-b border-quiet last:border-0">
                <td className="p-3 font-medium text-ink">{user.name}</td>
                <td className="p-3 text-sage">{user.email}</td>
                <td className="p-3">
                  <select
                    value={user.role}
                    onChange={(event) =>
                      updateMutation.mutate({
                        id: user.id,
                        data: { role: event.target.value as AdminUser["role"] }
                      })
                    }
                    className="min-h-9 rounded-lg border border-quiet bg-mist px-2"
                  >
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                  </select>
                </td>
                <td className="p-3">
                  <select
                    value={user.status}
                    onChange={(event) =>
                      updateMutation.mutate({
                        id: user.id,
                        data: { status: event.target.value as AdminUser["status"] }
                      })
                    }
                    className="min-h-9 rounded-lg border border-quiet bg-mist px-2"
                  >
                    <option value="active">Aktif</option>
                    <option value="inactive">Nonaktif</option>
                  </select>
                </td>
                <td className="p-3">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => resetPassword(user)}
                      className="min-h-9 rounded-lg border border-quiet px-3 text-xs hover:bg-mist"
                    >
                      Reset password
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteUser(user)}
                      className="min-h-9 rounded-lg border border-red-200 px-3 text-xs text-red-700 hover:bg-red-50"
                    >
                      Hapus
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
