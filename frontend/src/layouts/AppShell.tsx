import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  Calendar,
  Clock,
  LayoutGrid,
  ListTodo,
  LogOut,
  MoreHorizontal,
  Repeat,
  Settings,
  Sparkles,
  X
} from "lucide-react";
import { getUserInitials, useCurrentUser } from "../features/auth/useCurrentUser";
import { apiPost } from "../lib/api-client";
import { formatTimezoneLabel } from "../lib/formatters";

const desktopNavigation = [
  { to: "/", label: "Dashboard", icon: LayoutGrid },
  { to: "/calendar", label: "Kalender", icon: Calendar },
  { to: "/activities", label: "Aktivitas", icon: ListTodo },
  { to: "/templates", label: "Template jadwal", icon: Repeat },
  { to: "/ai", label: "AI Assistant", icon: Sparkles }
];

export function AppShell() {
  const [moreOpen, setMoreOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const meQuery = useCurrentUser();

  const user = meQuery.data?.data ?? null;
  const userName = user?.name ?? "Pengguna";
  const userInitials = getUserInitials(userName);
  const userTimezone = formatTimezoneLabel(user?.preferences?.timezone ?? "Asia/Jakarta");

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await apiPost("/auth/logout");
    } catch {
      // Even if request fails, clear local session cache and redirect to login.
    } finally {
      queryClient.clear();
      setMoreOpen(false);
      navigate("/login", { replace: true });
    }
  }

  return (
    <div className="min-h-screen bg-mist text-ink">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-quiet bg-paper p-4 lg:flex">
        <div className="mb-8 flex items-center gap-3 px-2 pt-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-juniper text-white">
            <Clock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight text-ink">
              Personal Schedule
            </p>
            <p className="truncate text-xs text-sage">Quiet Momentum</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1" aria-label="Navigasi sidebar">
          {desktopNavigation.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors ${
                    isActive
                      ? "bg-wash font-medium text-juniper"
                      : "text-sage hover:bg-soft-slate hover:text-ink"
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-quiet pt-3">
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors ${
                isActive
                  ? "bg-wash font-medium text-juniper"
                  : "text-sage hover:bg-soft-slate hover:text-ink"
              }`
            }
          >
            <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Pengaturan</span>
          </NavLink>

          <div className="rounded-xl border border-quiet bg-mist/70 p-2.5">
            <div className="flex items-center gap-2.5">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-quiet bg-soft-slate text-xs font-semibold text-ink"
                aria-hidden="true"
              >
                {userInitials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-ink">{userName}</p>
                <p className="truncate font-mono text-[11px] text-sage">{userTimezone}</p>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={loggingOut}
            onClick={() => void handleLogout()}
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-sage transition-colors hover:bg-danger-wash hover:text-danger disabled:opacity-60"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{loggingOut ? "Keluar..." : "Keluar"}</span>
          </button>
        </div>
      </aside>

      <main className="lg:ml-60">
        <header className="flex h-16 items-center justify-between border-b border-quiet bg-paper px-4 lg:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-juniper text-white">
              <Clock className="h-4 w-4" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-ink">Personal Schedule</p>
          </div>
          <div
            className="flex h-9 w-9 items-center justify-center rounded-full border border-quiet bg-soft-slate text-xs font-semibold text-ink"
            title={`${userName} · ${userTimezone}`}
            aria-label={`Masuk sebagai ${userName}`}
          >
            {userInitials}
          </div>
        </header>

        <div className="mx-auto max-w-[1440px] p-4 pb-24 lg:p-8 lg:pb-8">
          <Outlet />
        </div>
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-quiet bg-paper lg:hidden"
        aria-label="Navigasi utama"
      >
        {[
          { to: "/", label: "Hari ini", icon: LayoutGrid, end: true },
          { to: "/calendar", label: "Kalender", icon: Calendar, end: false },
          { to: "/activities", label: "Aktivitas", icon: ListTodo, end: false }
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMoreOpen(false)}
              className={({ isActive }) =>
                `flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[11px] ${
                  isActive ? "font-semibold text-juniper" : "text-sage"
                }`
              }
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen((open) => !open)}
          aria-expanded={moreOpen}
          className={`flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[11px] ${
            moreOpen ? "font-semibold text-juniper" : "text-sage"
          }`}
        >
          <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
          <span>Lainnya</span>
        </button>
      </nav>

      {moreOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Tutup menu lainnya"
            onClick={() => setMoreOpen(false)}
            className="absolute inset-0 bg-ink/20"
          />
          <div className="absolute inset-x-0 bottom-14 rounded-t-2xl border-t border-quiet bg-paper p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold text-ink">Menu lainnya</p>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setMoreOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-xl text-sage hover:bg-soft-slate"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-1">
              {[
                { to: "/templates", label: "Template jadwal", icon: Repeat },
                { to: "/ai", label: "AI Assistant", icon: Sparkles },
                { to: "/settings", label: "Pengaturan", icon: Settings }
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMoreOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm ${
                        isActive ? "bg-wash font-medium text-juniper" : "text-ink hover:bg-soft-slate"
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 text-sage" aria-hidden="true" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>

            <div className="mt-4 space-y-2 border-t border-quiet pt-4">
              <div className="flex items-center gap-2.5 rounded-xl border border-quiet bg-mist/70 p-2.5">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-quiet bg-soft-slate text-xs font-semibold text-ink"
                  aria-hidden="true"
                >
                  {userInitials}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-ink">{userName}</p>
                  <p className="truncate font-mono text-[11px] text-sage">{userTimezone}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={loggingOut}
                onClick={() => void handleLogout()}
                className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-danger hover:bg-danger-wash disabled:opacity-60"
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{loggingOut ? "Keluar..." : "Keluar"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
