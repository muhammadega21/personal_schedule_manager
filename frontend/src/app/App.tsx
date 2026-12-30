import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AppShell } from "../layouts/AppShell";
import { ActivitiesPage } from "../pages/ActivitiesPage";
import { ActivityFormPage } from "../pages/ActivityFormPage";
import { AuthPage } from "../pages/AuthPage";
import { CalendarPage } from "../pages/CalendarPage";
import { PreferencesPage } from "../pages/PreferencesPage";
import { TemplatesPage } from "../pages/TemplatesPage";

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
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route element={<AppShell />}>
            <Route path="/" element={<DashboardPlaceholder />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/activities" element={<ActivitiesPage />} />
            <Route path="/activities/new" element={<ActivityFormPage />} />
            <Route path="/activities/:id/edit" element={<ActivityFormPage />} />
            <Route path="/templates" element={<TemplatesPage />} />
            <Route path="/ai" element={<PagePlaceholder title="AI Assistant" />} />
            <Route path="/settings" element={<PreferencesPage />} />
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
      <p className="mt-2 text-sm text-sage">
        Struktur navigasi siap; implementasi fitur mengikuti fase berikutnya.
      </p>
    </section>
  );
}
