import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost } from "../../lib/api-client";

type Proposal = { id: string; status: string; summary: string | null; itemCount: number; expiresAt: string };
type ProposalItem = {
  id: string;
  occurrenceId: string;
  title: string;
  oldScheduleDate: string;
  newScheduleDate: string;
  oldStartAt: string;
  oldEndAt: string;
  newStartAt: string;
  newEndAt: string;
  reason: string;
};
type ProposalDetail = Proposal & { triggerReason: string; items: ProposalItem[] };
type Response = { data: Proposal[] };
type DetailResponse = { data: ProposalDetail };

function formatTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta"
  }).format(new Date(value));
}

export function RescheduleProposalPanel() {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ["rescheduler", "proposals"],
    queryFn: () => apiGet<Response>("/rescheduler/proposals")
  });
  const detail = useQuery({
    queryKey: ["rescheduler", "proposal", selectedId],
    queryFn: () => apiGet<DetailResponse>(`/rescheduler/proposals/${selectedId}`),
    enabled: selectedId !== null
  });
  const action = useMutation({
    mutationFn: ({ id, type }: { id: string; type: "approve" | "reject" }) =>
      apiPost(`/rescheduler/proposals/${id}/${type}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rescheduler", "proposals"] });
      queryClient.invalidateQueries({ queryKey: ["schedules", "daily"] });
      queryClient.invalidateQueries({ queryKey: ["schedules", "weekly"] });
    }
  });
  const edit = useMutation({
    mutationFn: (id: string) => apiPost<DetailResponse>(`/rescheduler/proposals/${id}/edit`),
    onSuccess: (result) => {
      setSelectedId(result.data.id);
      queryClient.invalidateQueries({ queryKey: ["rescheduler", "proposals"] });
    }
  });
  const proposals =
    query.data?.data.filter((proposal) => proposal.status === "pending" || proposal.status === "stale") ??
    [];

  if (!proposals.length) return null;
  return (
    <section className="rounded-2xl border border-quiet bg-paper p-5">
      <h2 className="text-sm font-semibold text-ink">Rekomendasi penyesuaian jadwal</h2>
      <ul className="mt-3 space-y-3">
        {proposals.map((proposal) => (
          <li key={proposal.id} className="rounded-xl border border-quiet bg-soft-slate p-3">
            <p className="text-sm font-medium text-ink">
              {proposal.summary ?? `${proposal.itemCount} aktivitas terdampak`}
            </p>
            <p className="mt-1 text-xs text-sage">
              Status:{" "}
              {proposal.status === "stale"
                ? "Jadwal berubah; rekomendasi perlu dihitung ulang."
                : "Menunggu persetujuan"}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedId(proposal.id)}
                className="min-h-10 rounded-lg border border-quiet px-3 text-xs font-semibold text-ink"
              >
                Lihat detail
              </button>
              {proposal.status === "pending" && (
                <>
                  <button
                    type="button"
                    disabled={action.isPending}
                    onClick={() => action.mutate({ id: proposal.id, type: "approve" })}
                    className="min-h-10 rounded-lg bg-juniper px-3 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    Terapkan perubahan
                  </button>
                  <button
                    type="button"
                    disabled={action.isPending}
                    onClick={() => action.mutate({ id: proposal.id, type: "reject" })}
                    className="min-h-10 rounded-lg border border-quiet px-3 text-xs font-semibold text-ink disabled:opacity-60"
                  >
                    Tolak
                  </button>
                  <button
                    type="button"
                    disabled={edit.isPending}
                    onClick={() => edit.mutate(proposal.id)}
                    className="min-h-10 rounded-lg border border-quiet px-3 text-xs font-semibold text-ink disabled:opacity-60"
                  >
                    Edit rekomendasi
                  </button>
                </>
              )}
              {proposal.status === "stale" && (
                <button
                  type="button"
                  disabled={edit.isPending}
                  onClick={() => edit.mutate(proposal.id)}
                  className="min-h-10 rounded-lg bg-juniper px-3 text-xs font-semibold text-white disabled:opacity-60"
                >
                  Hitung ulang rekomendasi
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      {selectedId && detail.data?.data && (
        <div className="mt-4 rounded-xl border border-quiet bg-paper p-4">
          <h3 className="text-sm font-semibold text-ink">Perbandingan sebelum dan sesudah</h3>
          <p className="mt-1 text-xs text-sage">
            {detail.data.data.items.length} aktivitas terdampak. Fixed dan Completed tidak dipindahkan.
          </p>
          <div className="mt-3 space-y-3">
            {detail.data.data.items.map((item) => (
              <div key={item.id} className="rounded-lg bg-soft-slate p-3 text-xs">
                <p className="font-semibold text-ink">{item.title}</p>
                <p className="mt-1 text-sage">
                  Sebelum: {formatTime(item.oldStartAt)} - {formatTime(item.oldEndAt)}
                </p>
                <p className="text-sage">
                  Sesudah: {formatTime(item.newStartAt)} - {formatTime(item.newEndAt)}
                </p>
                <p className="mt-1 text-ink">Alasan: {item.reason}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
