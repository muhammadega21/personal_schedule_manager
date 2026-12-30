import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { RequireAuth } from "../features/auth/RequireAuth";
import { AppShell } from "../layouts/AppShell";
import { ApiError } from "../lib/api-client";
import { ActivitiesPage } from "../pages/ActivitiesPage";
import { ActivityFormPage } from "../pages/ActivityFormPage";
import { AIActivityPage } from "../pages/AIActivityPage";
import { AuthPage } from "../pages/AuthPage";
import { CalendarPage } from "../pages/CalendarPage";
import { DashboardPage } from "../pages/DashboardPage";
import { PreferencesPage } from "../pages/PreferencesPage";
import { TemplatesPage } from "../pages/TemplatesPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        if (error instanceof ApiError && error.status === 401) {
          return false;
        }
        return failureCount < 1;
      }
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
          <Route element={<RequireAuth />}>
            <Route element={<AppShell />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/calendar" element={<CalendarPage />} />
              <Route path="/activities" element={<ActivitiesPage />} />
              <Route path="/activities/new" element={<ActivityFormPage />} />
              <Route path="/activities/:id/edit" element={<ActivityFormPage />} />
              <Route path="/templates" element={<TemplatesPage />} />
              <Route path="/ai" element={<AIActivityPage />} />
              <Route path="/settings" element={<PreferencesPage />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
