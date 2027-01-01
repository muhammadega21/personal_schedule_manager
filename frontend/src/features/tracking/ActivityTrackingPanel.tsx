import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiGet, apiPost } from "../../lib/api-client";
import {
  OCCURRENCE_STATUS_LABELS,
  formatTimeDot,
  type OccurrenceStatus
} from "../../lib/formatters";

type Occurrence = {
  id: string;
  taskId: string;
  title: string;
  status: OccurrenceStatus;
  startTime?: string;
  endTime?: string;
  plannedStartAt: string;
  plannedEndAt: string;
  actualStartAt?: string | null;
  isOverdue?: boolean;
};
type DailyResponse = { data: { occurrences: Occurrence[] } };

function formatLocalTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const formatter = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  });
  return formatter.format(new Date(iso)).replace(":", ".");
}

export function ActivityTrackingPanel() {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState("");
  const [dialog, setDialog] = useState<{
    mode: "postpone" | "skip";
    occurrence: Occurrence;
  } | null>(null);
  const [feedback, setFeedback] = useState("");

  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());

  const query = useQuery({
    queryKey: ["tracking", "daily", today],
    queryFn: () => apiGet<DailyResponse>(`/schedules/daily?date=${today}`)
  });

  const action = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      apiPost(`/tracking/occurrences/${id}/transitions`, body),
    onSuccess: () => {
      setFeedback("");
      setReason("");
      setDialog(null);
      void queryClient.invalidateQueries({ queryKey: ["tracking", "daily"] });
      void queryClient.invalidateQueries({ queryKey: ["schedules"] });
      void queryClient.invalidateQueries({ queryKey: ["reminders"] });
      void queryClient.invalidateQueries({ queryKey: ["rescheduler"] });
    },
    onError: (err) => {
      setFeedback(
        err instanceof ApiError ? err.message : "Gagal memperbarui status aktivitas."
      );
    }
  });

  const rescheduleMutation = useMutation({
    mutationFn: (occurrenceId: string) =>
      apiPost(`/rescheduler/triggers/${occurrenceId}`, { reason: "actual_change" }),
    onSuccess: () => {
      setFeedback("Usulan penyesuaian jadwal telah dibuat untuk ditinjau.");
      void queryClient.invalidateQueries({ queryKey: ["rescheduler", "proposals"] });
    },
    onError: (err) => {
      setFeedback(
        err instanceof ApiError ? err.message : "Tidak ada rekomendasi slot yang sesuai."
      );
    }
  });

  const occurrences = (query.data?.data.occurrences ?? []).filter((occurrence) =>
    ["scheduled", "postponed", "in_progress"].includes(occurrence.status)
  );

  function transition(
    occurrence: Occurrence,
    actionName: "start" | "complete" | "postpone" | "skip",
    notes?: string
  ) {
    action.mutate({
      id: occurrence.id,
      body: {
        action: actionName,
        postponeMinutes: actionName === "postpone" ? 10 : undefined,
        notes: notes?.trim() || undefined
      }
    });
  }

  if (!occurrences.length) return null;

  return (
    <section className="rounded-2xl border border-quiet bg-paper p-5">
      <h2 className="text-base font-semibold text-ink">Pelaksanaan aktivitas</h2>
      {feedback && (
        <p className="mt-2 rounded-xl border border-quiet bg-soft-slate px-3 py-2 text-xs text-ink">
          {feedback}
        </p>
      )}
      <div className="mt-3 space-y-3">
        {occurrences.map((occurrence) => (
          <article key={occurrence.id} className="rounded-xl border border-quiet bg-mist/60 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-ink">{occurrence.title}</p>
                <p className="mt-0.5 font-mono text-xs text-sage tabular-nums">
                  Rencana:{" "}
                  {occurrence.startTime && occurrence.endTime
                    ? `${formatTimeDot(occurrence.startTime)}–${formatTimeDot(occurrence.endTime)}`
                    : `${formatLocalTime(occurrence.plannedStartAt)}–${formatLocalTime(occurrence.plannedEndAt)}`}
                </p>
                {occurrence.status === "in_progress" && occurrence.actualStartAt && (
                  <p className="mt-0.5 font-mono text-xs text-juniper tabular-nums">
                    Mulai aktual: {formatLocalTime(occurrence.actualStartAt)}
                  </p>
                )}
              </div>
              <span className="rounded-md border border-quiet bg-paper px-2 py-0.5 text-xs font-medium text-ink">
                {occurrence.isOverdue && occurrence.status !== "in_progress"
                  ? "Waktu terlewat"
                  : (OCCURRENCE_STATUS_LABELS[occurrence.status] ?? occurrence.status)}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {occurrence.status !== "in_progress" ? (
                <button
                  type="button"
                  disabled={action.isPending}
                  onClick={() => transition(occurrence, "start")}
                  className="min-h-11 rounded-xl bg-juniper px-3.5 text-xs font-semibold text-white hover:bg-juniper-deep disabled:opacity-60"
                >
                  Mulai sekarang
                </button>
              ) : (
                <button
                  type="button"
                  disabled={action.isPending}
                  onClick={() => transition(occurrence, "complete")}
                  className="min-h-11 rounded-xl bg-juniper px-3.5 text-xs font-semibold text-white hover:bg-juniper-deep disabled:opacity-60"
                >
                  Selesaikan
                </button>
              )}
              {occurrence.status !== "in_progress" && (
                <>
                  <button
                    type="button"
                    disabled={action.isPending}
                    onClick={() => {
                      setReason("");
                      setDialog({ mode: "postpone", occurrence });
                    }}
                    className="min-h-11 rounded-xl border border-quiet bg-paper px-3.5 text-xs font-medium text-ink hover:bg-soft-slate disabled:opacity-60"
                  >
                    Tunda 10 menit
                  </button>
                  <button
                    type="button"
                    disabled={rescheduleMutation.isPending}
                    onClick={() => rescheduleMutation.mutate(occurrence.id)}
                    className="min-h-11 rounded-xl border border-quiet bg-paper px-3.5 text-xs font-medium text-ink hover:bg-soft-slate disabled:opacity-60"
                  >
                    Jadwalkan ulang
                  </button>
                  <button
                    type="button"
                    disabled={action.isPending}
                    onClick={() => {
                      setReason("");
                      setDialog({ mode: "skip", occurrence });
                    }}
                    className="min-h-11 rounded-xl border border-quiet bg-paper px-3.5 text-xs font-medium text-sage hover:bg-soft-slate hover:text-ink disabled:opacity-60"
                  >
                    Lewati
                  </button>
                </>
              )}
            </div>
          </article>
        ))}
      </div>

      {dialog && (
        <div
          role="dialog"
          aria-modal="true"
          className="mt-4 space-y-3 rounded-xl border border-quiet bg-paper p-4"
        >
          <p className="text-sm font-semibold text-ink">
            {dialog.mode === "postpone"
              ? `Tunda "${dialog.occurrence.title}" 10 menit`
              : `Lewati "${dialog.occurrence.title}"`}
          </p>
          <p className="text-xs text-sage">
            {dialog.mode === "postpone"
              ? "Waktu rencana digeser 10 menit dan pengingat lama akan dijadwalkan ulang."
              : "Aktivitas dicatat sebagai dilewati dan tidak dihapus dari riwayat."}
          </p>
          <label htmlFor="tracking-reason" className="block text-xs font-medium text-ink">
            Alasan (opsional)
            <textarea
              id="tracking-reason"
              rows={2}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-quiet bg-paper p-2.5 text-sm font-normal text-ink"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={action.isPending}
              onClick={() => transition(dialog.occurrence, dialog.mode, reason)}
              className="min-h-11 rounded-xl bg-juniper px-4 text-xs font-semibold text-white hover:bg-juniper-deep disabled:opacity-60"
            >
              {dialog.mode === "postpone" ? "Konfirmasi tunda" : "Konfirmasi lewati"}
            </button>
            <button
              type="button"
              onClick={() => setDialog(null)}
              className="min-h-11 rounded-xl border border-quiet bg-paper px-4 text-xs font-medium text-ink hover:bg-soft-slate"
            >
              Batal
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
