import { useQuery } from "@tanstack/react-query";
import { apiGet } from "../../lib/api-client";
import type { ApiResponse } from "../activities/types";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "user";
  status: "active" | "inactive";
  preferences: {
    timezone: string;
    activeStart?: string;
    activeEnd?: string;
    activeDays?: number[];
    bufferMinutes?: number;
  } | null;
};

export function useCurrentUser() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => apiGet<ApiResponse<CurrentUser>>("/me"),
    retry: false,
    staleTime: 5 * 60 * 1000
  });
}

export function getUserInitials(name: string | null | undefined): string {
  if (!name) return "?";
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) {
    return parts[0]!.slice(0, 2).toUpperCase();
  }
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}
