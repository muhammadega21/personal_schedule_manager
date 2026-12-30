import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AppShell } from "../layouts/AppShell";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1
    }
  }
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<DashboardPlaceholder />} />
            <Route path="/calendar" element={<PagePlaceholder title="Kalender" />} />
            <Route path="/activities" element={<PagePlaceholder title="Aktivitas" />} />
            <Route path="/templates" element={<PagePlaceholder title="Template jadwal" />} />
            <Route path="/ai" element={<PagePlaceholder title="AI Assistant" />} />
            <Route path="/settings" element={<PagePlaceholder title="Pengaturan" />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

function DashboardPlaceholder() {
  return <PagePlaceholder title="Dashboard / Today" />;
}

function PagePlaceholder({ title }: { title: string }) {
  return (
    <section className="rounded-2xl border border-quiet bg-paper p-6">
      <h1 className="text-2xl font-semibold text-ink">{title}</h1>
      <p className="mt-2 text-sm text-sage">Struktur navigasi siap; implementasi fitur mengikuti fase berikutnya.</p>
    </section>
  );
}
