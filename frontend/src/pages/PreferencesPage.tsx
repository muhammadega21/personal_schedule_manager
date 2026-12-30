import { FormEvent, useEffect, useState } from "react";
import { apiGet, apiPut } from "../lib/api-client";

type Preferences = {
  timezone: string;
  activeStart: string;
  activeEnd: string;
  activeDays: number[];
  bufferMinutes: number;
};

const initialPreferences: Preferences = {
  timezone: "Asia/Jakarta",
  activeStart: "07:00",
  activeEnd: "22:00",
  activeDays: [1, 2, 3, 4, 5],
  bufferMinutes: 15
};

export function PreferencesPage() {
  const [preferences, setPreferences] = useState(initialPreferences);
  const [message, setMessage] = useState("");

  useEffect(() => {
    apiGet<{ data: Preferences | null }>("/preferences")
      .then((result) => {
        if (result.data) setPreferences(result.data);
      })
      .catch(() => setMessage("Preferensi gagal dimuat."));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    try {
      await apiPut("/preferences", preferences);
      setMessage("Preferensi berhasil disimpan.");
    } catch {
      setMessage("Preferensi gagal disimpan.");
    }
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-quiet bg-paper p-6">
      <h1 className="text-2xl font-semibold text-ink">Preferensi jadwal</h1>
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <label className="text-sm text-ink">
          Zona waktu
          <input
            value={preferences.timezone}
            onChange={(event) => setPreferences({ ...preferences, timezone: event.target.value })}
            className="mt-2 h-11 w-full rounded-lg border border-quiet px-3"
          />
        </label>
        <label className="text-sm text-ink">
          Buffer antaraktivitas (menit)
          <input
            type="number"
            min={0}
            max={60}
            value={preferences.bufferMinutes}
            onChange={(event) =>
              setPreferences({ ...preferences, bufferMinutes: Number(event.target.value) })
            }
            className="mt-2 h-11 w-full rounded-lg border border-quiet px-3"
          />
        </label>
        <label className="text-sm text-ink">
          Jam mulai aktif
          <input
            type="time"
            value={preferences.activeStart}
            onChange={(event) => setPreferences({ ...preferences, activeStart: event.target.value })}
            className="mt-2 h-11 w-full rounded-lg border border-quiet px-3"
          />
        </label>
        <label className="text-sm text-ink">
          Jam selesai aktif
          <input
            type="time"
            value={preferences.activeEnd}
            onChange={(event) => setPreferences({ ...preferences, activeEnd: event.target.value })}
            className="mt-2 h-11 w-full rounded-lg border border-quiet px-3"
          />
        </label>
      </div>
      <div className="mt-5">
        <p className="text-sm font-medium text-ink">Hari aktif</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"].map((day, index) => {
            const isoWeekday = index + 1;
            const active = preferences.activeDays.includes(isoWeekday);
            return (
              <button
                type="button"
                key={day}
                onClick={() =>
                  setPreferences({
                    ...preferences,
                    activeDays: active
                      ? preferences.activeDays.filter((value) => value !== isoWeekday)
                      : [...preferences.activeDays, isoWeekday]
                  })
                }
                className={`h-11 rounded-lg border px-3 text-sm ${
                  active ? "border-juniper bg-wash text-juniper" : "border-quiet bg-paper text-sage"
                }`}
              >
                {day}
              </button>
            );
          })}
        </div>
      </div>
      {message && <p className="mt-4 text-sm text-sage">{message}</p>}
      <button type="submit" className="mt-6 h-11 rounded-lg bg-juniper px-5 text-sm font-semibold text-white">
        Simpan preferensi
      </button>
    </form>
  );
}
