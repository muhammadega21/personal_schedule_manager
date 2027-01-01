import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bell, BellOff } from "lucide-react";
import { apiGet, apiPost } from "../../lib/api-client";

type Reminder = {
  id: string;
  reminderType: string;
  scheduledAt?: string;
  occurrence: { task: { title: string } };
};
type Response = { data: Reminder[] };

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from([...raw].map((char) => char.charCodeAt(0)));
}

const PERMISSION_LABELS: Record<NotificationPermission | "unsupported", string> = {
  granted: "Diizinkan (Granted)",
  denied: "Ditolak (Denied)",
  default: "Belum diminta (Not Requested)",
  unsupported: "Tidak didukung (Unsupported)"
};

const REMINDER_TYPE_LABELS: Record<string, string> = {
  before_start: "15 menit sebelum mulai",
  at_start: "Saat waktu mulai",
  after_start: "Pengingat lanjutan (+5 menit)",
  in_app_confirmation: "Konfirmasi status (+15 menit, in-app)"
};

export function ReminderPanel() {
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [errorMessage, setErrorMessage] = useState("");
  const query = useQuery({
    queryKey: ["reminders", "in-app"],
    queryFn: () => apiGet<Response>("/reminders/in-app"),
    refetchInterval: 30_000
  });

  useEffect(() => {
    if (!("Notification" in window) || !("serviceWorker" in globalThis.navigator)) {
      setPermission("unsupported");
    } else {
      setPermission(Notification.permission);
    }
  }, []);

  async function enablePush() {
    setErrorMessage("");
    if (!("serviceWorker" in globalThis.navigator) || !("Notification" in window)) {
      setPermission("unsupported");
      return;
    }
    const publicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;
    if (!publicKey) {
      setPermission("unsupported");
      setErrorMessage("Web Push belum dikonfigurasi. Pengingat tetap tampil di aplikasi.");
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== "granted") return;
      const registration = await globalThis.navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey)
      });
      const json = subscription.toJSON();
      await apiPost("/reminders/subscribe", {
        endpoint: json.endpoint,
        p256dh: json.keys?.p256dh,
        auth: json.keys?.auth
      });
    } catch {
      setErrorMessage("Gagal mengaktifkan notifikasi push. Pengingat in-app tetap aktif.");
    }
  }

  const reminders = query.data?.data ?? [];
  const isFallbackActive = permission === "denied" || permission === "unsupported";

  return (
    <section className="rounded-2xl border border-quiet bg-paper p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-ink">Pengingat</h2>
        {isFallbackActive ? (
          <BellOff className="h-4 w-4 text-sage" aria-hidden="true" />
        ) : (
          <Bell className="h-4 w-4 text-juniper" aria-hidden="true" />
        )}
      </div>
      <p className="mt-1 text-xs text-sage">Status izin: {PERMISSION_LABELS[permission]}</p>

      {isFallbackActive && (
        <p className="mt-2 rounded-lg border border-quiet bg-soft-slate px-3 py-2 text-xs text-sage">
          Pengingat tetap ditampilkan di dalam aplikasi sebagai fallback.
        </p>
      )}

      {permission === "default" && (
        <button
          type="button"
          onClick={() => void enablePush()}
          className="mt-3 min-h-11 w-full rounded-xl border border-quiet bg-paper px-3 text-xs font-semibold text-ink hover:bg-soft-slate"
        >
          Aktifkan notifikasi push
        </button>
      )}

      {errorMessage && (
        <p className="mt-2 text-xs text-danger">{errorMessage}</p>
      )}

      {reminders.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {reminders.map((reminder) => (
            <li key={reminder.id} className="rounded-xl border border-quiet bg-mist/60 p-3">
              <p className="text-sm font-medium text-ink">{reminder.occurrence.task.title}</p>
              <p className="mt-0.5 text-xs text-sage">
                {REMINDER_TYPE_LABELS[reminder.reminderType] ?? "Pengingat aktivitas"}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-xs text-sage">Belum ada pengingat aktif saat ini.</p>
      )}
    </section>
  );
}
