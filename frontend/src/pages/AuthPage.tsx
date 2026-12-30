import { FormEvent, useState } from "react";
import { apiPost } from "../lib/api-client";

type AuthMode = "login" | "register";

export function AuthPage({ mode }: { mode: AuthMode }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    try {
      await apiPost(mode === "register" ? "/auth/register" : "/auth/login", {
        ...(mode === "register" ? { name } : {}),
        email,
        password
      });
      setSuccess(mode === "register" ? "Akun berhasil dibuat." : "Login berhasil.");
      window.location.assign("/");
    } catch {
      setError("Autentikasi gagal. Periksa kembali data Anda.");
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-mist p-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-quiet bg-paper p-6">
        <h1 className="text-2xl font-semibold text-ink">
          {mode === "register" ? "Buat akun" : "Masuk"}
        </h1>
        <div className="mt-6 space-y-4">
          {mode === "register" && (
            <label className="block text-sm text-ink">
              Nama lengkap
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="mt-2 h-11 w-full rounded-lg border border-quiet px-3"
                required
              />
            </label>
          )}
          <label className="block text-sm text-ink">
            Email
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-2 h-11 w-full rounded-lg border border-quiet px-3"
              required
            />
          </label>
          <label className="block text-sm text-ink">
            Kata sandi
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-2 h-11 w-full rounded-lg border border-quiet px-3"
              minLength={12}
              required
            />
          </label>
        </div>
        {error && <p className="mt-4 text-sm text-[#A94D49]">{error}</p>}
        {success && <p className="mt-4 text-sm text-juniper">{success}</p>}
        <button type="submit" className="mt-6 h-11 w-full rounded-lg bg-juniper text-sm font-semibold text-white">
          {mode === "register" ? "Daftar" : "Masuk"}
        </button>
      </form>
    </main>
  );
}
