import { Navigate, Outlet } from "react-router-dom";
import { useCurrentUser } from "./useCurrentUser";

export function RequireAuth() {
  const meQuery = useCurrentUser();
  if (meQuery.isPending) return <div className="p-8 text-sm text-sage">Memuat sesi...</div>;
  if (!meQuery.data?.data) return <Navigate to="/login" replace />;
  return <Outlet />;
}
