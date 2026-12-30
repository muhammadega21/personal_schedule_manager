import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useCurrentUser } from "./useCurrentUser";

export function RequireAuth() {
  const location = useLocation();
  const meQuery = useCurrentUser();

  if (meQuery.isLoading) {
    return (
      <div
        className="flex min-h-screen items-center justify-center bg-mist p-6"
        aria-label="Memeriksa sesi pengguna"
      >
        <div className="w-full max-w-xs space-y-3 rounded-2xl border border-quiet bg-paper p-5 text-center">
          <div className="mx-auto h-8 w-8 animate-pulse rounded-xl bg-wash" />
          <p className="text-sm font-medium text-ink">Memuat akun...</p>
          <p className="text-xs text-sage">Memeriksa sesi masuk Anda.</p>
        </div>
      </div>
    );
  }

  if (meQuery.isError || !meQuery.data?.data) {
    const from = `${location.pathname}${location.search}`;
    return <Navigate to="/login" replace state={{ from }} />;
  }

  return <Outlet />;
}
