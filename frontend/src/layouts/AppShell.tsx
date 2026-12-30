import { NavLink, Outlet } from "react-router-dom";

const navigation = [
  { to: "/", label: "Dashboard" },
  { to: "/calendar", label: "Kalender" },
  { to: "/activities", label: "Aktivitas" },
  { to: "/templates", label: "Template" },
  { to: "/ai", label: "AI Assistant" },
  { to: "/settings", label: "Pengaturan" }
];

export function AppShell() {
  return (
    <div className="min-h-screen bg-mist text-ink">
      <aside className="fixed inset-y-0 left-0 hidden w-60 border-r border-quiet bg-paper p-4 lg:block">
        <p className="mb-8 text-base font-semibold">Personal Schedule Manager</p>
        <nav className="space-y-2">
          {navigation.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `block min-h-11 rounded-lg px-3 py-3 text-sm ${isActive ? "bg-wash font-medium text-juniper" : "text-sage hover:bg-mist"}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="lg:ml-60">
        <header className="flex h-16 items-center border-b border-quiet bg-paper px-4 lg:px-6">
          <p className="text-sm font-semibold">Personal Schedule Manager</p>
        </header>
        <div className="mx-auto max-w-[1440px] p-4 pb-20 lg:p-6 lg:pb-6">
          <Outlet />
        </div>
      </main>
      <nav className="fixed inset-x-0 bottom-0 grid grid-cols-4 border-t border-quiet bg-paper lg:hidden" aria-label="Navigasi utama">
        {[
          { to: "/", label: "Hari ini" },
          { to: "/calendar", label: "Kalender" },
          { to: "/activities", label: "Aktivitas" },
          { to: "/settings", label: "Lainnya" }
        ].map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `min-h-11 py-3 text-center text-xs ${isActive ? "font-semibold text-juniper" : "text-sage"}`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
