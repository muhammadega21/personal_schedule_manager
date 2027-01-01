import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Navigate, useNavigate } from "react-router-dom";
import { apiPost } from "../lib/api-client";
import { useCurrentUser } from "../features/auth/useCurrentUser";

type AuthResponse = {
  data: { id: string; name: string; email: string };
};

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const meQuery = useCurrentUser();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (meQuery.data?.data) return <Navigate to="/" replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await apiPost<AuthResponse>(`/auth/${mode}`, {
        name: mode === "register" ? name : undefined,
        email,
        password,
        rememberMe
      });
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      navigate("/", { replace: true });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Autentikasi gagal.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-mist p-4">
      <section className="w-full max-w-md rounded-2xl border border-quiet bg-paper p-6 shadow-sm">
        <h1 className="text-xl font-semibold text-ink">
          {mode === "register" ? "Buat akun" : "Masuk"}
        </h1>
        <p className="mt-1 text-sm text-sage">Personal Schedule Manager</p>

        <form className="mt-6 space-y-4" onSubmit={submit}>
          {mode === "register" && (
            <label className="block text-sm font-medium text-ink">
              Nama
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
                required
                minLength={2}
                maxLength={120}
                className="mt-1 min-h-11 w-full rounded-xl border border-quiet bg-paper px-3 text-ink"
              />
            </label>
          )}
          <label className="block text-sm font-medium text-ink">
            Email
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
              maxLength={255}
              className="mt-1 min-h-11 w-full rounded-xl border border-quiet bg-paper px-3 text-ink"
            />
          </label>
          <label className="block text-sm font-medium text-ink">
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              required
              minLength={12}
              maxLength={128}
              className="mt-1 min-h-11 w-full rounded-xl border border-quiet bg-paper px-3 text-ink"
            />
          </label>
          <label className="flex min-h-11 items-center gap-2 text-sm text-sage">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(event) => setRememberMe(event.target.checked)}
              className="h-4 w-4"
            />
            Ingat saya selama 30 hari
          </label>
          {error && (
            <p role="alert" className="rounded-xl bg-[#F8E8E5] p-3 text-sm text-[#7C463A]">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="min-h-11 w-full rounded-xl bg-juniper px-4 font-medium text-white disabled:opacity-60"
          >
            {submitting ? "Memproses..." : mode === "register" ? "Daftar" : "Masuk"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-sage">
          {mode === "register" ? "Sudah punya akun?" : "Belum punya akun?"}{" "}
          <button
            type="button"
            onClick={() => navigate(mode === "register" ? "/login" : "/register")}
            className="font-medium text-juniper"
          >
            {mode === "register" ? "Masuk" : "Daftar"}
          </button>
        </p>
      </section>
    </main>
  );
}
