import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Info,
  Plus,
  RotateCcw,
  Sparkles
} from "lucide-react";
import type { ApiResponse, Category } from "../features/activities/types";
import { DraftItemCard } from "../features/ai-activity/components/DraftItemCard";
import type { AIConfirmResponse, AIInteraction } from "../features/ai-activity/types";
import { ApiError, apiDelete, apiGet, apiPatch, apiPost } from "../lib/api-client";
import { formatTimezoneLabel } from "../lib/formatters";

const PROMPT_EXAMPLES = [
  "Besok belajar React selama 1 jam.",
  "Setiap Senin sampai Jumat belajar programming jam 19.00 selama 1 jam.",
  "Besok kuliah jam 08.00 sampai 12.00 dan baca buku 30 menit."
];

type PreferencesResponse = { timezone: string };

export function AIActivityPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const autoSubmittedRef = useRef(false);

  const prefsQuery = useQuery({
    queryKey: ["preferences"],
    queryFn: () => apiGet<ApiResponse<PreferencesResponse | null>>("/preferences")
  });
  const timezone = prefsQuery.data?.data?.timezone ?? "Asia/Jakarta";

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () => apiGet<ApiResponse<Category[]>>("/categories")
  });
  const categories = categoriesQuery.data?.data ?? [];

  const [text, setText] = useState(() => searchParams.get("text") ?? "");
  const [contextDate] = useState<string | null>(() => searchParams.get("date"));
  const [interaction, setInteraction] = useState<AIInteraction | null>(null);
  const [confirmResult, setConfirmResult] = useState<AIConfirmResponse | null>(null);

  const [clarifyAnswer, setClarifyAnswer] = useState("");
  const [customMode, setCustomMode] = useState(false);

  const [parseError, setParseError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [rescheduleNote, setRescheduleNote] = useState("");

  const parseMutation = useMutation({
    mutationFn: (payload: { text: string; contextDate?: string | null }) =>
      apiPost<ApiResponse<AIInteraction>>("/ai/parse-activity", payload),
    onSuccess: (res) => {
      setParseError("");
      setSaveError("");
      setRescheduleNote("");
      setConfirmResult(null);
      setInteraction(res.data);
      setClarifyAnswer("");
      setCustomMode(false);
    },
    onError: (err) => {
      setParseError(
        err instanceof ApiError
          ? err.message
          : "Tidak dapat memproses permintaan AI. Teks kamu tetap aman."
      );
    }
  });

  // Allow Dashboard Quick Add (?text=...) to prefill and trigger cleanly once.
  useEffect(() => {
    const initialText = searchParams.get("text");
    if (initialText && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      setText(initialText);
      setSearchParams({}, { replace: true });
      parseMutation.mutate({ text: initialText, contextDate });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clarifyMutation = useMutation({
    mutationFn: ({ id, answer }: { id: string; answer: string }) =>
      apiPost<ApiResponse<AIInteraction>>(`/ai/interactions/${id}/clarify`, { answer }),
    onSuccess: (res) => {
      setParseError("");
      setInteraction(res.data);
      setClarifyAnswer("");
      setCustomMode(false);
    },
    onError: (err) => {
      setParseError(
        err instanceof ApiError ? err.message : "Gagal memproses jawaban klarifikasi."
      );
    }
  });

  const patchItemMutation = useMutation({
    mutationFn: ({
      interactionId,
      itemId,
      patch
    }: {
      interactionId: string;
      itemId: string;
      patch: Record<string, unknown>;
    }) =>
      apiPatch<ApiResponse<AIInteraction>>(
        `/ai/interactions/${interactionId}/items/${itemId}`,
        patch
      ),
    onSuccess: (res) => {
      setSaveError("");
      setInteraction(res.data);
    }
  });

  const deleteItemMutation = useMutation({
    mutationFn: ({ interactionId, itemId }: { interactionId: string; itemId: string }) =>
      apiDelete<ApiResponse<AIInteraction>>(`/ai/interactions/${interactionId}/items/${itemId}`),
    onSuccess: (res) => {
      setSaveError("");
      setInteraction(res.data);
    },
    onError: (err) => {
      setSaveError(err instanceof ApiError ? err.message : "Gagal menghapus item draft.");
    }
  });

  const confirmMutation = useMutation({
    mutationFn: (interactionId: string) =>
      apiPost<ApiResponse<AIConfirmResponse>>(`/ai/interactions/${interactionId}/confirm`),
    onSuccess: (res) => {
      setSaveError("");
      setConfirmResult(res.data);
      setInteraction(res.data.interaction);
      void queryClient.invalidateQueries({ queryKey: ["schedules"] });
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["schedule-templates"] });
    },
    onError: (err) => {
      // Keep the draft editable on save failure (AI_SPEC section 11).
      setSaveError(
        err instanceof ApiError
          ? err.message
          : "Gagal menyimpan aktivitas. Draft kamu tetap aman dan bisa dicoba lagi."
      );
    }
  });

  const cancelMutation = useMutation({
    mutationFn: (interactionId: string) =>
      apiPost<ApiResponse<AIInteraction>>(`/ai/interactions/${interactionId}/cancel`),
    onSuccess: () => {
      setInteraction(null);
      setConfirmResult(null);
      setParseError("");
      setSaveError("");
      setRescheduleNote("");
    },
    onError: (err) => {
      setSaveError(err instanceof ApiError ? err.message : "Gagal membatalkan draft.");
    }
  });

  function handleParseSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      setParseError("Tuliskan deskripsi aktivitas terlebih dahulu.");
      return;
    }
    setParseError("");
    parseMutation.mutate({ text: trimmed, contextDate });
  }

  function handleClarifySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!interaction) return;
    const trimmed = clarifyAnswer.trim();
    if (!trimmed) {
      setParseError("Pilih salah satu opsi atau tuliskan jawaban singkat.");
      return;
    }
    setParseError("");
    clarifyMutation.mutate({ id: interaction.id, answer: trimmed });
  }

  function resetAll() {
    setInteraction(null);
    setConfirmResult(null);
    setText("");
    setClarifyAnswer("");
    setCustomMode(false);
    setParseError("");
    setSaveError("");
    setRescheduleNote("");
  }

  const isProcessing = parseMutation.isPending || clarifyMutation.isPending;
  const isBusy =
    isProcessing ||
    patchItemMutation.isPending ||
    deleteItemMutation.isPending ||
    confirmMutation.isPending ||
    cancelMutation.isPending;

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight text-ink">
            Tambahkan aktivitas dengan AI
          </h1>
          <p className="mt-1 text-sm text-sage">
            Ketik aktivitas dalam bahasa Indonesia; hasilnya selalu berupa draft yang bisa diperiksa
            sebelum disimpan.
          </p>
        </div>
        <span className="inline-flex w-fit items-center rounded-lg border border-quiet bg-paper px-3 py-1.5 font-mono text-xs text-sage">
          {formatTimezoneLabel(timezone)}
        </span>
      </header>

      {/* Saved Success Result */}
      {confirmResult && interaction?.status === "confirmed" && (
        <section className="space-y-5 rounded-2xl border border-quiet bg-paper p-5 lg:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-juniper/25 bg-wash px-4 py-3 text-sm font-medium text-juniper">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Aktivitas berhasil disimpan
            </span>
            <span className="font-mono text-xs tabular-nums">
              {confirmResult.created.taskIds.length} aktivitas
              {confirmResult.created.occurrenceIds.length > 0
                ? ` · ${confirmResult.created.occurrenceIds.length} jadwal`
                : ""}
              {confirmResult.created.templateIds.length > 0
                ? ` · ${confirmResult.created.templateIds.length} template`
                : ""}
            </span>
          </div>

          <ul className="divide-y divide-quiet rounded-xl border border-quiet">
            {interaction.items.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
                <div>
                  <p className="font-semibold text-ink">{item.title}</p>
                  <p className="mt-0.5 text-xs text-sage">
                    {item.startTime && item.endTime
                      ? "Tersimpan ke kalender dan daftar aktivitas."
                      : "Tersimpan di daftar aktivitas sebagai belum dijadwalkan."}
                  </p>
                </div>
                <span className="rounded-md border border-quiet bg-soft-slate px-2 py-0.5 text-xs font-medium text-ink">
                  {item.startTime && item.endTime ? "Terjadwal" : "Belum dijadwalkan"}
                </span>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/calendar"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-juniper px-5 text-sm font-semibold text-white hover:bg-juniper-deep"
            >
              <Calendar className="h-4 w-4" aria-hidden="true" />
              Lihat jadwal
            </Link>
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-quiet bg-paper px-5 text-sm font-medium text-ink hover:bg-soft-slate"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Tambah aktivitas lagi
            </button>
          </div>
        </section>
      )}

      {/* Composer (shown when idle, processing without interaction, or editing original text) */}
      {!confirmResult && (!interaction || interaction.status === "failed" || interaction.status === "expired") && (
        <form
          onSubmit={handleParseSubmit}
          className="space-y-4 rounded-2xl border border-quiet bg-paper p-5 lg:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="ai-composer" className="text-sm font-semibold text-ink">
              Deskripsi aktivitas
            </label>
            <span className="font-mono text-xs text-sage">Bahasa Indonesia · Format 24 jam</span>
          </div>

          <textarea
            id="ai-composer"
            rows={4}
            value={text}
            disabled={isProcessing}
            onChange={(e) => {
              setText(e.target.value);
              if (parseError) setParseError("");
            }}
            placeholder="Contoh: Besok belajar React selama 1 jam setelah kuliah."
            className="w-full resize-y rounded-xl border border-quiet bg-paper p-3.5 text-sm leading-relaxed text-ink placeholder:text-sage disabled:bg-soft-slate"
          />

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-sage">Contoh:</span>
            {PROMPT_EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                disabled={isProcessing}
                onClick={() => setText(example)}
                className="min-h-9 rounded-lg border border-quiet bg-mist px-2.5 text-left text-xs text-ink hover:bg-soft-slate disabled:opacity-60"
              >
                {example}
              </button>
            ))}
          </div>

          {parseError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger-wash px-4 py-3 text-sm text-danger"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="flex-1">
                <p>{parseError}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={isProcessing}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-danger/30 bg-paper px-3 text-xs font-medium text-danger hover:bg-danger-wash"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Coba lagi
                  </button>
                  <Link
                    to="/activities/new"
                    className="inline-flex min-h-9 items-center rounded-lg border border-quiet bg-paper px-3 text-xs font-medium text-ink hover:bg-soft-slate"
                  >
                    Input manual
                  </Link>
                </div>
              </div>
            </div>
          )}

          {interaction?.status === "expired" && (
            <p className="rounded-xl border border-warning/30 bg-warning-wash px-4 py-3 text-sm text-warning">
              Draft sebelumnya sudah kedaluwarsa (lebih dari 24 jam). Kirim ulang teks untuk
              membuat draft baru.
            </p>
          )}

          <div className="flex flex-col gap-3 border-t border-quiet pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="inline-flex items-center gap-2 text-xs text-sage">
              <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
              Teks diproses oleh layanan AI untuk membuat draft yang bisa kamu periksa.
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/activities/new"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-quiet bg-paper px-4 text-sm font-medium text-ink hover:bg-soft-slate"
              >
                Input manual
              </Link>
              <button
                type="submit"
                disabled={isProcessing}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-juniper px-5 text-sm font-semibold text-white transition-colors hover:bg-juniper-deep disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {isProcessing ? "Memproses..." : "Interpretasikan"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Processing Skeleton (shows original text + draft-shaped skeleton) */}
      {isProcessing && (
        <section
          className="space-y-4 rounded-2xl border border-quiet bg-paper p-5"
          aria-label="Memproses input AI"
        >
          <p className="text-xs font-medium text-sage">Memproses permintaan: &ldquo;{text}&rdquo;</p>
          <div className="space-y-3 rounded-xl border border-quiet bg-mist/60 p-4">
            <div className="h-5 w-48 animate-pulse rounded-md bg-soft-slate" />
            <div className="grid grid-cols-3 gap-3">
              <div className="h-9 animate-pulse rounded-lg bg-soft-slate" />
              <div className="h-9 animate-pulse rounded-lg bg-soft-slate" />
              <div className="h-9 animate-pulse rounded-lg bg-soft-slate" />
            </div>
          </div>
        </section>
      )}

      {/* Clarification State (one primary question at a time) */}
      {!confirmResult &&
        !isProcessing &&
        interaction?.status === "needs_clarification" &&
        interaction.clarificationQuestion && (
          <div className="space-y-4">
            <section className="rounded-2xl border border-quiet bg-paper p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-sage">Permintaan awal</p>
                <span className="rounded-md border border-quiet bg-soft-slate px-2 py-0.5 text-xs font-medium text-sage">
                  Belum disimpan
                </span>
              </div>
              <p className="mt-2 rounded-xl bg-mist p-3.5 text-sm text-ink">
                {interaction.rawInput}
              </p>
            </section>

            <form
              onSubmit={handleClarifySubmit}
              className="space-y-4 rounded-2xl border border-quiet bg-paper p-5 lg:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-ink">
                  {interaction.clarificationQuestion.question}
                </h2>
                <span className="font-mono text-xs text-sage tabular-nums">
                  Klarifikasi {interaction.clarificationRounds}/{interaction.maxClarificationRounds}
                </span>
              </div>

              {interaction.clarificationRounds >= interaction.maxClarificationRounds ? (
                <p className="rounded-xl border border-warning/30 bg-warning-wash px-4 py-3 text-sm text-warning">
                  Batas klarifikasi tercapai. Silakan edit draft di bawah secara manual atau gunakan
                  input manual.
                </p>
              ) : (
                <>
                  {interaction.clarificationQuestion.options.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {interaction.clarificationQuestion.options.map((option) => (
                        <button
                          key={option}
                          type="button"
                          onClick={() => {
                            setClarifyAnswer(option);
                            setCustomMode(false);
                          }}
                          className={`min-h-11 rounded-xl border px-4 text-sm font-medium transition-colors ${
                            !customMode && clarifyAnswer === option
                              ? "border-juniper bg-wash text-juniper-deep"
                              : "border-quiet bg-paper text-ink hover:bg-soft-slate"
                          }`}
                        >
                          {option}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setCustomMode(true);
                          setClarifyAnswer("");
                        }}
                        className={`min-h-11 rounded-xl border px-4 text-sm font-medium transition-colors ${
                          customMode
                            ? "border-juniper bg-wash text-juniper-deep"
                            : "border-quiet bg-paper text-ink hover:bg-soft-slate"
                        }`}
                      >
                        Isi sendiri
                      </button>
                    </div>
                  )}

                  {(customMode || interaction.clarificationQuestion.options.length === 0) && (
                    <input
                      value={clarifyAnswer}
                      onChange={(e) => setClarifyAnswer(e.target.value)}
                      placeholder="Tuliskan jawaban singkat..."
                      aria-label="Jawaban klarifikasi"
                      className="h-11 w-full rounded-xl border border-quiet bg-paper px-3.5 text-sm text-ink placeholder:text-sage"
                    />
                  )}
                </>
              )}

              {parseError && <p className="text-sm text-danger">{parseError}</p>}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-quiet pt-4">
                <div className="flex flex-wrap gap-2">
                  {interaction.clarificationRounds < interaction.maxClarificationRounds && (
                    <button
                      type="submit"
                      disabled={isBusy}
                      className="inline-flex min-h-11 items-center rounded-xl bg-juniper px-5 text-sm font-semibold text-white hover:bg-juniper-deep disabled:opacity-60"
                    >
                      Kirim jawaban
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setText(interaction.rawInput);
                      setInteraction(null);
                    }}
                    className="inline-flex min-h-11 items-center rounded-xl border border-quiet bg-paper px-4 text-sm font-medium text-ink hover:bg-soft-slate"
                  >
                    Edit kalimat awal
                  </button>
                </div>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => cancelMutation.mutate(interaction.id)}
                  className="inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-medium text-sage hover:text-ink"
                >
                  Batal
                </button>
              </div>
            </form>
          </div>
        )}

      {/* Draft Preview State */}
      {!confirmResult && !isProcessing && interaction?.status === "draft" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-semibold text-ink">Draft AI — belum disimpan</h2>
              <span className="rounded-md border border-juniper/25 bg-wash px-2 py-0.5 font-mono text-xs font-medium text-juniper tabular-nums">
                {interaction.items.length} item
              </span>
            </div>
            <span className="text-xs text-sage">Siap ditinjau</span>
          </div>

          {saveError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger-wash px-4 py-3 text-sm text-danger"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="flex-1">
                <p className="font-medium">Aktivitas belum tersimpan</p>
                <p className="mt-0.5 text-xs">{saveError}</p>
                <p className="mt-1 text-xs text-sage">
                  Draft kamu tetap aman dan bisa diperbaiki atau dicoba simpan lagi tanpa duplikasi.
                </p>
              </div>
            </div>
          )}

          {rescheduleNote && (
            <p className="rounded-xl border border-quiet bg-soft-slate px-4 py-3 text-xs text-ink">
              {rescheduleNote}
            </p>
          )}

          {interaction.items.length === 0 ? (
            <div className="rounded-2xl border border-quiet bg-paper p-8 text-center">
              <p className="text-sm text-sage">Semua item draft sudah dihapus.</p>
              <button
                type="button"
                onClick={() => {
                  setText(interaction.rawInput);
                  setInteraction(null);
                }}
                className="mt-3 inline-flex min-h-11 items-center rounded-xl border border-quiet px-4 text-sm font-medium text-ink hover:bg-soft-slate"
              >
                Edit kalimat awal
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {interaction.items.map((item) => (
                <DraftItemCard
                  key={item.id}
                  item={item}
                  categories={categories}
                  disabled={isBusy}
                  onSave={async (itemId, patch) => {
                    await patchItemMutation.mutateAsync({
                      interactionId: interaction.id,
                      itemId,
                      patch
                    });
                  }}
                  onDelete={(itemId) =>
                    deleteItemMutation.mutate({ interactionId: interaction.id, itemId })
                  }
                  onSaveWithoutSchedule={(itemId) =>
                    patchItemMutation.mutate({
                      interactionId: interaction.id,
                      itemId,
                      patch: {
                        startTime: null,
                        endTime: null,
                        scheduleRequested: false
                      }
                    })
                  }
                  onRequestReschedule={(conflictItem) =>
                    setRescheduleNote(
                      `Rekomendasi penyesuaian otomatis (Smart Rescheduler) disiapkan pada Phase 6. Untuk saat ini, ubah waktu "${conflictItem.title}" atau pilih "Simpan tanpa jadwal" agar jadwal lama tetap aman.`
                    )
                  }
                />
              ))}
            </div>
          )}

          <p className="inline-flex items-center gap-2 text-xs text-sage">
            <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
            Draft belum disimpan ke jadwal sampai kamu menekan Konfirmasi dan simpan.
          </p>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isBusy || interaction.items.length === 0}
                onClick={() => confirmMutation.mutate(interaction.id)}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-juniper px-5 text-sm font-semibold text-white transition-colors hover:bg-juniper-deep disabled:opacity-60"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                {confirmMutation.isPending
                  ? "Menyimpan..."
                  : saveError
                    ? "Coba simpan lagi"
                    : `Konfirmasi dan simpan (${interaction.items.length})`}
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  setText(interaction.rawInput);
                  setInteraction(null);
                }}
                className="inline-flex min-h-11 items-center rounded-xl border border-quiet bg-paper px-4 text-sm font-medium text-ink hover:bg-soft-slate"
              >
                Edit kalimat awal
              </button>
            </div>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => cancelMutation.mutate(interaction.id)}
              className="inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-medium text-sage hover:text-ink"
            >
              Batalkan
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
