import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Calendar, Search, X } from "lucide-react";
import { ApiError, apiPost } from "../../../lib/api-client";
import {
  addMinutesToTime,
  formatDateId,
  formatDuration,
  formatTimeDot
} from "../../../lib/formatters";
import type {
  AvailabilityResponse,
  SlotCandidate,
  UnscheduledTaskItem
} from "../types";

export function SlotPickerPanel({
  task,
  defaultDate,
  onClose
}: {
  task: UnscheduledTaskItem;
  defaultDate: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const duration = task.estimatedDurationMinutes ?? 60;
  const [date, setDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState(() => addMinutesToTime("09:00", duration));
  const [availability, setAvailability] = useState<AvailabilityResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const findMutation = useMutation({
    mutationFn: () =>
      apiPost<{ data: AvailabilityResponse }>("/scheduling/availability", {
        durationMinutes: duration,
        startDate: date,
        requestedStartTime: startTime,
        priority: task.priority,
        flexibility: task.flexibility,
        deadlineDate: task.deadline
      }),
    onSuccess: (res) => {
      setErrorMsg("");
      setAvailability(res.data);
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : "Gagal mencari slot kosong.");
    }
  });

  const scheduleMutation = useMutation({
    mutationFn: (payload: { date: string; startTime: string; endTime: string }) =>
      apiPost("/schedules/occurrences", {
        taskId: task.id,
        ...payload
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["schedules"] });
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      onClose();
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : "Gagal menjadwalkan aktivitas.");
    }
  });

  function applyCandidate(candidate: SlotCandidate) {
    scheduleMutation.mutate({
      date: candidate.scheduleDate,
      startTime: candidate.startTime,
      endTime: candidate.endTime
    });
  }

  return (
    <div className="rounded-2xl border border-juniper/30 bg-wash/40 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-juniper">Atur waktu</p>
          <p className="text-sm font-semibold text-ink">{task.title}</p>
          <p className="font-mono text-xs text-sage tabular-nums">
            Estimasi {formatDuration(duration)}
          </p>
        </div>
        <button
          type="button"
          aria-label="Tutup panel atur waktu"
          onClick={onClose}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-sage hover:bg-paper"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <input
          type="date"
          aria-label="Tanggal jadwal"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="h-10 rounded-lg border border-quiet bg-paper px-2.5 font-mono text-xs tabular-nums"
        />
        <input
          type="time"
          aria-label="Waktu mulai"
          value={startTime}
          onChange={(e) => {
            setStartTime(e.target.value);
            setEndTime(addMinutesToTime(e.target.value, duration));
          }}
          className="h-10 rounded-lg border border-quiet bg-paper px-2.5 font-mono text-xs tabular-nums"
        />
        <input
          type="time"
          aria-label="Waktu selesai"
          value={endTime}
          onChange={(e) => setEndTime(e.target.value)}
          className="h-10 rounded-lg border border-quiet bg-paper px-2.5 font-mono text-xs tabular-nums"
        />
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={findMutation.isPending}
          onClick={() => findMutation.mutate()}
          className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border border-quiet bg-paper px-3 text-xs font-medium text-ink hover:bg-soft-slate disabled:opacity-60"
        >
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
          {findMutation.isPending ? "Mencari..." : "Cari slot kosong"}
        </button>
        <button
          type="button"
          disabled={scheduleMutation.isPending}
          onClick={() => scheduleMutation.mutate({ date, startTime, endTime })}
          className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-juniper px-3 text-xs font-semibold text-white hover:bg-juniper-deep disabled:opacity-60"
        >
          <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
          Simpan waktu
        </button>
      </div>

      {errorMsg && <p className="mt-2.5 text-xs text-danger">{errorMsg}</p>}

      {availability && availability.status === "no_valid_slot" && (
        <p className="mt-3 rounded-lg border border-warning/30 bg-warning-wash px-3 py-2 text-xs text-warning">
          {availability.message}
        </p>
      )}

      {availability && availability.status === "ok" && (
        <div className="mt-3 space-y-1.5">
          <p className="text-[11px] font-medium text-sage">Rekomendasi slot valid:</p>
          {availability.candidates.slice(0, 3).map((candidate) => (
            <button
              key={`${candidate.scheduleDate}-${candidate.startTime}`}
              type="button"
              disabled={scheduleMutation.isPending}
              onClick={() => applyCandidate(candidate)}
              className="flex w-full items-center justify-between rounded-lg border border-quiet bg-paper px-3 py-2 text-left text-xs hover:border-juniper"
            >
              <div>
                <p className="font-mono font-medium text-ink tabular-nums">
                  {formatDateId(candidate.scheduleDate)} · {formatTimeDot(candidate.startTime)}–
                  {formatTimeDot(candidate.endTime)}
                </p>
                {candidate.reasons[0] && (
                  <p className="text-[11px] text-sage">{candidate.reasons[0]}</p>
                )}
              </div>
              <span className="font-medium text-juniper">Pilih</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

