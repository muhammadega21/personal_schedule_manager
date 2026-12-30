import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, Check, X } from "lucide-react";
import { ApiError, apiDelete, apiGet, apiPatch, apiPost } from "../../lib/api-client";
import type { ApiResponse, Category } from "../activities/types";

const COLOR_OPTIONS = ["#3E776B", "#68746F", "#7C463A", "#986B32", "#4D635D", "#536963"];

export function CategoriesManager() {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [color, setColor] = useState(COLOR_OPTIONS[0]!);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState(COLOR_OPTIONS[0]!);
  const [feedback, setFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () => apiGet<ApiResponse<Category[]>>("/categories")
  });

  const createMutation = useMutation({
    mutationFn: (payload: { name: string; color: string }) =>
      apiPost<ApiResponse<Category>>("/categories", payload),
    onSuccess: () => {
      setName("");
      setFeedback({ type: "ok", text: "Kategori berhasil ditambahkan." });
      void queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
    onError: (error) => {
      setFeedback({
        type: "error",
        text: error instanceof ApiError ? error.message : "Gagal menambah kategori."
      });
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: { name: string; color: string } }) =>
      apiPatch<ApiResponse<Category>>(`/categories/${id}`, payload),
    onSuccess: () => {
      setEditingId(null);
      setFeedback({ type: "ok", text: "Kategori berhasil diperbarui." });
      void queryClient.invalidateQueries({ queryKey: ["categories"] });
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
    onError: (error) => {
      setFeedback({
        type: "error",
        text: error instanceof ApiError ? error.message : "Gagal memperbarui kategori."
      });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiDelete<ApiResponse<{ deleted: boolean }>>(`/categories/${id}`),
    onSuccess: () => {
      setFeedback({ type: "ok", text: "Kategori berhasil dihapus." });
      void queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
    onError: (error) => {
      setFeedback({
        type: "error",
        text: error instanceof ApiError ? error.message : "Gagal menghapus kategori."
      });
    }
  });

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setFeedback({ type: "error", text: "Nama kategori wajib diisi." });
      return;
    }
    createMutation.mutate({ name: trimmed, color });
  }

  function startEdit(category: Category) {
    setEditingId(category.id);
    setEditName(category.name);
    setEditColor(category.color);
    setFeedback(null);
  }

  const categories = categoriesQuery.data?.data ?? [];

  return (
    <section className="rounded-2xl border border-quiet bg-paper p-5 lg:p-6">
      <div>
        <h2 className="text-lg font-semibold text-ink">Kategori aktivitas</h2>
        <p className="mt-1 text-sm text-sage">
          Kategori yang masih digunakan aktivitas tidak dapat dihapus sebelum dipindahkan.
        </p>
      </div>

      <form onSubmit={handleCreate} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="flex-1 text-sm font-medium text-ink">
          Nama kategori baru
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Contoh: Kesehatan"
            className="mt-1.5 h-11 w-full rounded-xl border border-quiet bg-paper px-3 text-sm font-normal text-ink"
          />
        </label>
        <div className="text-sm font-medium text-ink">
          <span className="block">Penanda</span>
          <div className="mt-1.5 flex h-11 items-center gap-2 rounded-xl border border-quiet px-2.5">
            {COLOR_OPTIONS.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Pilih warna ${hex}`}
                onClick={() => setColor(hex)}
                className={`h-6 w-6 rounded-full border-2 ${
                  color === hex ? "border-ink" : "border-transparent"
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>
        <button
          type="submit"
          disabled={createMutation.isPending}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-juniper px-4 text-sm font-semibold text-white transition-colors hover:bg-juniper-deep disabled:opacity-60"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Tambah
        </button>
      </form>

      {feedback && (
        <p
          className={`mt-4 rounded-xl border px-3 py-2 text-sm ${
            feedback.type === "error"
              ? "border-danger/30 bg-danger-wash text-danger"
              : "border-juniper/25 bg-wash text-juniper"
          }`}
        >
          {feedback.text}
        </p>
      )}

      <div className="mt-5 divide-y divide-quiet rounded-xl border border-quiet">
        {categoriesQuery.isLoading ? (
          <div className="p-4 text-sm text-sage">Memuat kategori...</div>
        ) : categories.length === 0 ? (
          <div className="p-4 text-sm text-sage">Belum ada kategori.</div>
        ) : (
          categories.map((category) => (
            <div key={category.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
              {editingId === category.id ? (
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  <input
                    value={editName}
                    onChange={(event) => setEditName(event.target.value)}
                    className="h-10 min-w-[160px] flex-1 rounded-lg border border-quiet px-3 text-sm text-ink"
                  />
                  <div className="flex items-center gap-1.5">
                    {COLOR_OPTIONS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Ubah warna ${hex}`}
                        onClick={() => setEditColor(hex)}
                        className={`h-5 w-5 rounded-full border-2 ${
                          editColor === hex ? "border-ink" : "border-transparent"
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    aria-label="Simpan perubahan kategori"
                    onClick={() =>
                      updateMutation.mutate({
                        id: category.id,
                        payload: { name: editName.trim(), color: editColor }
                      })
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-lg bg-juniper text-white"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Batal ubah kategori"
                    onClick={() => setEditingId(null)}
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-quiet text-sage"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: category.color }}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-medium text-ink">{category.name}</span>
                    <span className="font-mono text-xs text-sage tabular-nums">
                      {category.taskCount} aktivitas
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Edit kategori ${category.name}`}
                      onClick={() => startEdit(category)}
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-sage hover:bg-soft-slate hover:text-ink"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Hapus kategori ${category.name}`}
                      disabled={deleteMutation.isPending}
                      onClick={() => deleteMutation.mutate(category.id)}
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-sage hover:bg-danger-wash hover:text-danger disabled:opacity-50"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
}

