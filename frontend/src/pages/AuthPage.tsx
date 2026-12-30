import { FormEvent, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff } from "lucide-react";
import { useCurrentUser } from "../features/auth/useCurrentUser";
import { ApiError, apiPost } from "../lib/api-client";

type AuthMode = "login" | "register";

export function AuthPage({ mode }: { mode: AuthMode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const meQuery = useCurrentUser();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const state = location.state as { from?: string } | null;
  const redirectTarget =
    state?.from && state.from.startsWith("/") && !state.from.startsWith("/login") && !state.from.startsWith("/register")
      ? state.from
      : "/";

  if (meQuery.data?.data) {
    return <Navigate to={redirectTarget} replace />;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await apiPost(mode === "register" ? "/auth/register" : "/auth/login", {
        ...(mode === "register" ? { name: name.trim() } : {}),
        email: email.trim(),
        password,
        rememberMe
      });
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      await queryClient.refetchQueries({ queryKey: ["me"] });
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Autentikasi gagal. Periksa kembali data Anda."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const isRegister = mode === "register";

  return (
    <main className="flex min-h-screen items-center justify-center bg-mist p-4">
      <div className="w-full max-w-[420px] rounded-2xl border border-quiet bg-paper p-6 sm:p-8">
        <p className="text-xs font-medium text-sage">Personal Schedule Manager</p>
        <h1 className="mt-2 text-2xl font-semibold leading-tight text-ink">
          {isRegister ? "Buat akun baru." : "Atur hari dengan lebih realistis."}
        </h1>
        <p className="mt-1.5 text-sm text-sage">
          {isRegister
            ? "Daftar untuk mulai merencanakan jadwal harianmu."
            : "Masuk untuk melihat dan menyesuaikan jadwalmu."}
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          {isRegister && (
            <div>
              <label htmlFor="auth-name" className="block text-sm font-medium text-ink">
                Nama lengkap
              </label>
              <input
                id="auth-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Nama tampilan Anda"
                className="mt-1.5 h-11 w-full rounded-xl border border-quiet bg-paper px-3.5 text-sm text-ink placeholder:text-sage"
                autoComplete="name"
                required
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-sm font-medium text-ink">
              Email
            </label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="nama@domain.com"
              className="mt-1.5 h-11 w-full rounded-xl border border-quiet bg-paper px-3.5 text-sm text-ink placeholder:text-sage"
              autoComplete="email"
              required
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-sm font-medium text-ink">
              Kata sandi
            </label>
            <div className="relative mt-1.5">
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Minimal 12 karakter"
                className="h-11 w-full rounded-xl border border-quiet bg-paper pl-3.5 pr-11 text-sm text-ink placeholder:text-sage"
                autoComplete={isRegister ? "new-password" : "current-password"}
                minLength={12}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-sage hover:text-ink"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <label
            htmlFor="auth-remember"
            className="flex min-h-11 cursor-pointer select-none items-start gap-2.5 pt-1"
          >
            <input
              id="auth-remember"
              type="checkbox"
              checked={rememberMe}
              onChange={(event) => setRememberMe(event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-quiet accent-[#3E776B]"
            />
            <span className="text-sm leading-tight text-ink">
              Ingat saya
              <span className="mt-0.5 block text-xs text-sage">
                Tetap masuk selama 30 hari di perangkat ini.
              </span>
            </span>
          </label>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-danger/30 bg-danger-wash px-3.5 py-2.5 text-sm text-danger"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="h-11 w-full rounded-xl bg-juniper text-sm font-semibold text-white transition-colors hover:bg-juniper-deep disabled:opacity-60"
          >
            {submitting
              ? isRegister
                ? "Mendaftarkan..."
                : "Memproses..."
              : isRegister
                ? "Daftar"
                : "Masuk"}
          </button>
        </form>

        <div className="mt-6 border-t border-quiet pt-5 text-center text-sm text-sage">
          {isRegister ? (
            <>
              Sudah punya akun?{" "}
              <Link to="/login" className="font-medium text-juniper hover:text-juniper-deep">
                Masuk
              </Link>
            </>
          ) : (
            <>
              Belum punya akun?{" "}
              <Link to="/register" className="font-medium text-juniper hover:text-juniper-deep">
                Buat akun
              </Link>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
