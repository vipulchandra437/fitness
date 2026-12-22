import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { earnedBadges } from "./logic.ts";
import { createZustandStorage, getStorageStatus, markStorageError, markStorageOk, readRawPersisted, subscribeStorageStatus } from "./storage.ts";
import type { AppData, Measurement, Plan, Session, Settings, WorkoutDraft } from "./types.ts";

const DEFAULT_SETTINGS: Settings = { unit: "kg", weeklyGoal: 3, restSeconds: 90 };
export const STORAGE_KEY = "consistency.v1";

type Store = AppData & {
  draft: WorkoutDraft | null;
  hydrated: boolean;
  storageMode: "durable" | "memory-only";
  storageError: string | null;
  rawPersistedCorrupt: string | null;
  setHydrated: () => void;
  setStorageNotice: (error: string | null, mode?: "durable" | "memory-only") => void;
  addSession: (session: Session) => string[];
  removeSession: (id: string) => void;
  addMeasurement: (m: Measurement) => void;
  removeMeasurement: (id: string) => void;
  savePlan: (plan: Plan) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  markBadgesSeen: (ids: string[]) => void;
  startDraft: (draft: WorkoutDraft) => void;
  updateDraft: (patch: Partial<WorkoutDraft> | ((draft: WorkoutDraft) => WorkoutDraft)) => void;
  clearDraft: () => void;
  importData: (data: AppData) => void;
  reset: () => void;
};

const empty = (): AppData => ({
  sessions: [],
  measurements: [],
  plan: null,
  settings: DEFAULT_SETTINGS,
  seenBadges: [],
});

const storage = createZustandStorage();

function probeStorageIssue() {
  try {
    if (typeof window === "undefined") return null;
    const probe = window.localStorage;
    const k = "__consistency_probe__";
    probe.setItem(k, "1");
    probe.removeItem(k);
    const raw = probe.getItem(STORAGE_KEY);
    if (raw) {
      try { JSON.parse(raw); }
      catch {
        return { storageMode: "memory-only" as const, storageError: "Saved local data could not be read. Your existing data was not overwritten.", rawPersistedCorrupt: raw };
      }
    }
    return null;
  } catch {
    return { storageMode: "memory-only" as const, storageError: "Browser storage is unavailable. Changes may only last for this session.", rawPersistedCorrupt: null as string | null };
  }
}

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      ...empty(),
      draft: null,
      hydrated: false,
      storageMode: "durable" as const,
      storageError: null as string | null,
      rawPersistedCorrupt: null as string | null,
      setHydrated: () => set({ hydrated: true }),
      setStorageNotice: (error, mode) => set((s) => ({ storageError: error, storageMode: mode ?? s.storageMode })),
      addSession: (session) => {
        if (get().sessions.some((s) => s.id === session.id)) return [];
        const before = new Set(earnedBadges(get()).map((b) => b.id));
        set({ sessions: [...get().sessions, session] });
        const after = earnedBadges(get());
        return after.filter((b) => !before.has(b.id)).map((b) => b.id);
      },
      removeSession: (id) => set({ sessions: get().sessions.filter((s) => s.id !== id) }),
      addMeasurement: (m) => {
        if (get().measurements.some((x) => x.id === m.id)) return;
        set({ measurements: [...get().measurements, m] });
      },
      removeMeasurement: (id) => set({ measurements: get().measurements.filter((m) => m.id !== id) }),
      savePlan: (plan) => set({ plan }),
      updateSettings: (patch) => set({ settings: { ...get().settings, ...patch } }),
      markBadgesSeen: (ids) => set({ seenBadges: [...new Set([...get().seenBadges, ...ids])] }),
      startDraft: (draft) => set({ draft }),
      updateDraft: (patch) =>
        set((state) => {
          if (!state.draft) return state;
          const next = typeof patch === "function" ? patch(state.draft) : { ...state.draft, ...patch };
          return { draft: { ...next, updatedAt: new Date().toISOString() } };
        }),
      clearDraft: () => set({ draft: null }),
      importData: (data) =>
        set({
          sessions: data.sessions ?? [],
          measurements: data.measurements ?? [],
          plan: data.plan ?? null,
          settings: { ...DEFAULT_SETTINGS, ...data.settings },
          seenBadges: data.seenBadges ?? [],
          draft: null,
        }),
      reset: () => set({ ...empty(), draft: null }),
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => storage),
      partialize: (s) => ({
        sessions: s.sessions,
        measurements: s.measurements,
        plan: s.plan,
        settings: s.settings,
        seenBadges: s.seenBadges,
        draft: s.draft,
      }),
      merge: (persisted, current) => {
        const p = (persisted && typeof persisted === "object" ? persisted : {}) as Partial<AppData & { draft: WorkoutDraft | null }>;
        return {
          ...current,
          ...p,
          settings: { ...DEFAULT_SETTINGS, ...(p.settings as Partial<Settings> | undefined) },
        };
      },
      onRehydrateStorage: () => (state, error) => {
        const corruptRaw = typeof window !== "undefined" ? (window as any).__consistency_corrupt_raw__ as string | undefined : undefined;
        if (error || corruptRaw) {
          const raw = corruptRaw ?? (typeof window !== "undefined" ? readRawPersisted(STORAGE_KEY) : null);
          markStorageError("Saved local data could not be read. Your existing data was not overwritten.");
          useStore.setState({
            hydrated: true,
            storageError: "Saved local data could not be read. Your existing data was not overwritten.",
            rawPersistedCorrupt: raw ?? null,
            storageMode: "memory-only",
          });
          return;
        }
        // Don't overwrite a known unavailable-storage status (e.g. denied localStorage).
        const ss = getStorageStatus();
        if (ss.mode === "memory-only") {
          useStore.setState({ hydrated: true, storageMode: "memory-only", storageError: ss.error ?? "Browser storage is unavailable. Changes may only last for this session." });
          return;
        }
        markStorageOk();
        state?.setHydrated();
      },
    },
  ),
);

subscribeStorageStatus((s) => {
  const cur = useStore.getState();
  if (cur.storageMode === s.mode && cur.storageError === s.error) return;
  useStore.setState({ storageMode: s.mode, storageError: s.error });
});

// Safety net: never leave the UI stuck on loading if hydration/persist init fails.
if (typeof window !== "undefined") {
  const applyStorageIssue = () => {
    const issue = probeStorageIssue();
    const corruptRaw = (window as any).__consistency_corrupt_raw__ as string | undefined;
    const s = useStore.getState();
    if (issue || corruptRaw) {
      const msg = issue?.storageError ?? "Saved local data could not be read. Your existing data was not overwritten.";
      markStorageError(msg, "memory-only");
      useStore.setState({
        hydrated: true,
        storageMode: "memory-only",
        storageError: msg,
        rawPersistedCorrupt: issue?.rawPersistedCorrupt ?? corruptRaw ?? s.rawPersistedCorrupt,
      });
      return true;
    }
    if (!s.hydrated) {
      // Normal case: if persist didn't hydrate (should be rare), still unblock.
      useStore.setState({ hydrated: true });
    }
    return false;
  };

  // Run after first paint/hydration tick so SSR markup matches.
  setTimeout(() => {
    const issue = probeStorageIssue();
    const corruptRaw = (window as any).__consistency_corrupt_raw__ as string | undefined;
    if (issue || corruptRaw) { applyStorageIssue(); return; }
    // For normal case, give persist a moment then unblock if still stuck.
  }, 0);
  setTimeout(() => { if (!useStore.getState().hydrated) applyStorageIssue(); }, 150);

  // Cross-tab sync: another tab wrote full persisted state; treat remote as source of truth.
  window.addEventListener("storage", (e) => {
    if (e.key !== STORAGE_KEY || !e.newValue) return;
    try {
      const parsed = JSON.parse(e.newValue);
      const incoming = (parsed?.state ?? parsed) as Partial<AppData & { draft: WorkoutDraft | null }>;
      const cur = useStore.getState();
      const remoteDraft = (incoming.draft as WorkoutDraft | null | undefined) ?? null;
      // If local draft is actively being edited (newer), keep it; otherwise accept remote (including discard).
      const keepLocalDraft = !!cur.draft && !!remoteDraft && cur.draft.updatedAt > remoteDraft.updatedAt;
      useStore.setState({
        sessions: Array.isArray(incoming.sessions) ? (incoming.sessions as Session[]) : cur.sessions,
        measurements: Array.isArray(incoming.measurements) ? (incoming.measurements as Measurement[]) : cur.measurements,
        plan: (incoming.plan as Plan | null | undefined) !== undefined ? (incoming.plan as Plan | null) : cur.plan,
        settings: { ...cur.settings, ...(incoming.settings as Partial<Settings> | undefined) },
        seenBadges: Array.isArray(incoming.seenBadges) ? (incoming.seenBadges as string[]) : cur.seenBadges,
        draft: keepLocalDraft ? cur.draft : remoteDraft,
      });
    } catch { /* ignore malformed remote update */ }
  });
}
