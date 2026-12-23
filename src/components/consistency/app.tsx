import { useEffect, useMemo, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Dumbbell,
  Flame,
  House,
  Library,
  LineChart,
  UserRound,
  WifiOff,
} from "lucide-react";
import { EXERCISES, MUSCLES, exerciseById } from "@/lib/consistency/exercises";
import {
  currentStreak,
  dayKey,
  daysSinceLast,
  displayWeight,
  earnedBadges,
  emptyEntry,
  focusLine,
  formatWeightInput,
  isPr,
  isWorkingSet,
  levelFromXp,
  longestStreak,
  lowWeightSignal,
  movingAverage,
  newId,
  roundWeight,
  sessionVolume,
  sessionsThisWeek,
  suggestNext,
  todayKey,
  toKg,
  validateRepsInput,
  validateWeightInput,
  workouts,
  xpFor,
} from "@/lib/consistency/logic";
import { parseBackupJson } from "@/lib/consistency/backup";
import { alternatives, generatePlan } from "@/lib/consistency/plan";
import { useStore, STORAGE_KEY } from "@/lib/consistency/store";
import { clearPersisted, exportRawString } from "@/lib/consistency/storage";
import type {
  Equipment,
  ExerciseEntry,
  Goal,
  Level,
  Plan,
  Session,
  SetEntry,
  SetType,
  Unit,
  WorkoutDraft,
} from "@/lib/consistency/types";
import { cn } from "@/lib/cn";

type Tab = "home" | "train" | "progress" | "library" | "you";

const GOALS: { id: Goal; label: string }[] = [
  { id: "fat-loss", label: "Lose fat" },
  { id: "muscle", label: "Build muscle" },
  { id: "both", label: "Both" },
  { id: "general", label: "General fitness" },
];

const LEVELS: Level[] = ["beginner", "intermediate", "advanced"];
const GEAR: Equipment[] = ["bodyweight", "dumbbells", "barbell", "machines", "bands"];

export function ConsistencyApp() {
  const hydrated = useStore((s) => s.hydrated);
  const storageError = useStore((s) => s.storageError);
  const storageMode = useStore((s) => s.storageMode);
  const rawPersistedCorrupt = useStore((s) => s.rawPersistedCorrupt);
  const [tab, setTab] = useState<Tab>("home");
  const [online, setOnline] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [freshBadges, setFreshBadges] = useState<string[]>([]);
  const [localStorageIssue, setLocalStorageIssue] = useState<string | null>(null);
  const [localCorruptRaw, setLocalCorruptRaw] = useState<string | null>(null);
  const [forcedReady, setForcedReady] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      let issue: string | null = null;
      let corrupt: string | null = null;
      try { corrupt = (window as any).__consistency_corrupt_raw__ ?? localStorage.getItem(STORAGE_KEY); } catch { /* ignore */ }
      try {
        const probe = window.localStorage;
        const k = "__consistency_probe__";
        probe.setItem(k, "1"); probe.removeItem(k);
        if (corrupt) {
          try { JSON.parse(corrupt); corrupt = null; } catch { issue = "Saved local data could not be read. Your existing data was not overwritten."; }
        }
      } catch {
        issue = "Browser storage is unavailable. Changes may only last for this session.";
        corrupt = null;
      }
      if (issue) {
        setLocalStorageIssue(issue);
        if (corrupt) setLocalCorruptRaw(corrupt);
        setForcedReady(true);
        try { useStore.setState({ hydrated: true, storageMode: "memory-only", storageError: issue, rawPersistedCorrupt: corrupt }); } catch { /* ignore */ }
        return;
      }
      if (!useStore.getState().hydrated) setForcedReady(true);
    }, 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const up = () => setOnline(navigator.onLine);
    up();
    window.addEventListener("online", up);
    window.addEventListener("offline", up);
    if (import.meta.env.PROD && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").then(async (reg) => {
        try {
          const sw = reg.active ?? reg.waiting ?? reg.installing;
          const send = (target: ServiceWorker | null) => {
            if (!target) return;
            const urls = [
              location.href,
              ...performance.getEntriesByType("resource").map((e) => e.name),
            ].filter((u) => typeof u === "string" && u.startsWith(location.origin));
            target.postMessage({ type: "CACHE_URLS", urls: Array.from(new Set(urls)) });
          };
          if (navigator.serviceWorker.controller) send(navigator.serviceWorker.controller);
          else sw?.addEventListener?.("statechange", () => { if (navigator.serviceWorker.controller) send(navigator.serviceWorker.controller); });
          await navigator.serviceWorker.ready;
          send(navigator.serviceWorker.controller);
        } catch { /* offline/cache best-effort */ }
      }).catch(() => {});
    }
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", up);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  function celebrate(ids: string[]) {
    if (ids.length === 0) return;
    const names = earnedBadges(useStore.getState())
      .filter((b) => ids.includes(b.id))
      .map((b) => b.name);
    setFreshBadges(ids);
    setToast(names.length ? `Badge unlocked: ${names.join(", ")}` : "Saved");
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-bg text-fg">
      <header className="flex items-center justify-between px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
        <div>
          <p className="text-xs tracking-[0.18em] text-muted uppercase">Consistency</p>
          <p className="text-sm text-muted">On this phone · no account</p>
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-xs",
            online ? "text-good" : "text-primary",
          )}
        >
          {!online && <WifiOff className="size-3.5" aria-hidden />}
          {online ? "Online" : "Offline"}
        </span>
      </header>

      <main className="flex-1 px-4 pb-40">
        {(storageError || localStorageIssue || storageMode === "memory-only") && (
          <div role="alert" className="mb-3 rounded-2xl border border-warn/40 bg-warn/10 px-3 py-3 text-sm">
            <p className="font-medium text-warn">Storage notice</p>
            <p className="mt-1 text-muted">{storageError ?? localStorageIssue ?? "Storage is unavailable. Changes may only last for this session."}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" className="h-9 rounded-xl bg-surface-2 px-3 text-xs" onClick={() => {
                try { useStore.persist.rehydrate(); useStore.getState().setStorageNotice(null, "durable"); setToast("Retrying local storage..."); } catch { setToast("Storage is still unavailable."); }
              }}>Retry save</button>
              <button type="button" className="h-9 rounded-xl bg-surface-2 px-3 text-xs" onClick={() => {
                let raw: string | null = rawPersistedCorrupt ?? localCorruptRaw ?? null;
                if (!raw) { try { raw = localStorage.getItem(STORAGE_KEY); } catch { raw = null; } }
                if (!raw) raw = JSON.stringify({ state: { sessions: useStore.getState().sessions, measurements: useStore.getState().measurements, plan: useStore.getState().plan, settings: useStore.getState().settings, seenBadges: useStore.getState().seenBadges, draft: useStore.getState().draft }, version: 0 });
                exportRawString("consistency-recovery.json", raw);
                setToast("Recovery export downloaded.");
              }}>Export data</button>
              {(rawPersistedCorrupt || localCorruptRaw) && <button type="button" className="h-9 rounded-xl bg-danger/20 px-3 text-xs text-danger" onClick={() => {
                if (!window.confirm("Reset unreadable local data? This removes the corrupted saved copy from this browser.")) return;
                clearPersisted(STORAGE_KEY);
                useStore.setState({ ...{ sessions: [], measurements: [], plan: null, settings: { unit: "kg", weeklyGoal: 3, restSeconds: 90 }, seenBadges: [], draft: null }, rawPersistedCorrupt: null, storageError: null, storageMode: "durable", hydrated: true });
                setLocalCorruptRaw(null);
                setLocalStorageIssue(null);
                setToast("Local data reset. You can import a backup.");
              }}>Reset local data</button>}
            </div>
          </div>
        )}
        {(!hydrated && !forcedReady && !storageError && !localStorageIssue && storageMode !== "memory-only") ? (
          <p className="pt-10 text-center text-muted">Opening your log...</p>
        ) : tab === "home" ? (
          <Home onTrain={() => setTab("train")} />
        ) : tab === "train" ? (
          <Train notify={setToast} onBadges={celebrate} />
        ) : tab === "progress" ? (
          <Progress notify={setToast} />
        ) : tab === "library" ? (
          <LibraryView />
        ) : (
          <You notify={setToast} />
        )}
      </main>

      {freshBadges.length > 0 && (
        <BadgeModal
          ids={freshBadges}
          onClose={() => {
            useStore.getState().markBadgesSeen(freshBadges);
            setFreshBadges([]);
          }}
        />
      )}

      {toast && (
        <p
          role="status"
          className="fixed bottom-24 left-1/2 z-30 w-[min(24rem,calc(100%-2rem))] -translate-x-1/2 rounded-xl bg-primary px-4 py-3 text-sm text-primary-fg shadow-lg"
        >
          {toast}
        </p>
      )}

      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-0 z-20 mx-auto flex w-full max-w-md justify-around border-t border-border bg-surface/95 px-1 pt-1 pb-[max(0.4rem,env(safe-area-inset-bottom))] backdrop-blur"
      >
        {(
          [
            ["home", "Home", House],
            ["train", "Train", Dumbbell],
            ["progress", "Progress", LineChart],
            ["library", "Library", Library],
            ["you", "You", UserRound],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            aria-current={tab === id ? "page" : undefined}
            onClick={() => setTab(id)}
            className={cn(
              "flex min-h-11 min-w-14 flex-col items-center justify-center gap-0.5 rounded-lg px-2 text-[11px]",
              tab === id ? "text-primary" : "text-muted",
            )}
          >
            <Icon className="size-5" aria-hidden />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
function Home({ onTrain }: { onTrain: () => void }) {
  const data = useStore();
  const streak = currentStreak(data.sessions);
  const longest = longestStreak(data.sessions);
  const xp = xpFor(data);
  const level = levelFromXp(xp);
  const into = xp % 100;
  const week = sessionsThisWeek(data.sessions).length;
  const goal = data.settings.weeklyGoal;
  const away = daysSinceLast(data.sessions);
  const badges = earnedBadges(data).slice(-4).reverse();
  const cells = heatmap(data.sessions);
  const support = lowWeightSignal(data);
  const draft = data.draft;

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-end justify-between">
          <div>
            <p className="flex items-center gap-1.5 text-sm text-muted">
              <Flame className="size-4 text-primary" aria-hidden /> Current streak
            </p>
            <p className="num text-5xl leading-none font-semibold tracking-tight">{streak}</p>
            <p className="mt-1 text-sm text-muted">Longest {longest} days · rest days count</p>
          </div>
          <div className="text-right">
            <p className="text-sm text-muted">Level {level}</p>
            <p className="num text-lg">{xp} XP</p>
          </div>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden>
          <div className="h-full bg-primary" style={{ width: `${into}%` }} />
        </div>
        <p className="mt-1 text-xs text-muted">{100 - into} XP to the next level</p>
      </section>

      {draft && (
        <p className="rounded-2xl border border-primary/40 bg-surface px-4 py-3 text-sm">
          Unfinished workout: <span className="font-medium">{draft.title}</span>. Resume it from the Train tab.
        </p>
      )}

      {away != null && away >= 3 && (
        <p className="rounded-2xl border border-border bg-surface-2 px-4 py-3 text-sm text-pretty text-fg">
          Ready when you are. A short session still counts — no catching up required.
        </p>
      )}

      {support && (
        <p className="rounded-2xl border border-warn/40 bg-surface px-4 py-3 text-sm text-pretty">
          Training hard while your logged weight is very low can be a strain. If eating or energy feels off,
          talk with a doctor or a resource like{" "}
          <a className="underline" href="https://www.nationaleatingdisorders.org/help-support/contact-helpline" target="_blank" rel="noreferrer">
            NEDA
          </a>{" "}
          or{" "}
          <a className="underline" href="https://www.beateatingdisorders.org.uk/get-information-and-support/get-help-for-myself/i-need-support-now/" target="_blank" rel="noreferrer">
            Beat
          </a>
          . This app is not medical advice.
        </p>
      )}

      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-sm text-muted">This week</p>
          <p className="num mt-1 text-3xl">
            {week}
            <span className="text-base text-muted">/{goal}</span>
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full bg-good"
              style={{ width: `${Math.min(100, (week / Math.max(1, goal)) * 100)}%` }}
            />
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-sm text-muted">Workouts</p>
          <p className="num mt-1 text-3xl">{workouts(data.sessions).length}</p>
          <p className="mt-2 text-xs text-pretty text-muted">{focusLine(data)}</p>
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-sm text-muted">Last 28 days</h2>
        <div className="grid grid-cols-7 gap-1.5" aria-label="Activity heatmap">
          {cells.map((c) => (
            <div
              key={c.key}
              title={`${c.key}: ${c.label}`}
              className={cn(
                "aspect-square rounded-md",
                c.kind === "workout" && "bg-good",
                c.kind === "rest" && "bg-primary/70",
                c.kind === "none" && "bg-surface-2",
              )}
            />
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">Green is a workout. Amber is a rest day.</p>
      </section>

      <section>
        <h2 className="mb-2 text-sm text-muted">Recent badges</h2>
        {badges.length === 0 ? (
          <p className="text-sm text-muted">Your first workout unlocks the first badge.</p>
        ) : (
          <ul className="flex gap-2 overflow-x-auto pb-1">
            {badges.map((b) => (
              <li key={b.id} className="min-w-36 rounded-2xl border border-border bg-surface p-3">
                <p className="font-medium">{b.name}</p>
                <p className="text-xs text-muted">{b.detail}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <button
        type="button"
        onClick={onTrain}
        className="h-12 w-full rounded-2xl bg-primary text-base font-semibold text-primary-fg"
      >
        {draft ? "Resume workout" : "Start today's session"}
      </button>
    </div>
  );
}

function heatmap(sessions: Session[]) {
  const map = new Map<string, "workout" | "rest">();
  for (const s of sessions) {
    const k = dayKey(s.date);
    if (!k) continue;
    if (s.kind === "workout") map.set(k, "workout");
    else if (!map.has(k)) map.set(k, "rest");
  }
  const cells = [];
  const today = new Date();
  for (let i = 27; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    const key = todayKey(d);
    const kind = map.get(key) ?? "none";
    cells.push({ key, kind, label: kind === "none" ? "nothing logged" : kind });
  }
  return cells;
}
function Train({
  notify,
  onBadges,
}: {
  notify: (m: string) => void;
  onBadges: (ids: string[]) => void;
}) {
  const plan = useStore((s) => s.plan);
  const sessions = useStore((s) => s.sessions);
  const draft = useStore((s) => s.draft);
  const startDraft = useStore((s) => s.startDraft);
  const clearDraft = useStore((s) => s.clearDraft);
  const [building, setBuilding] = useState(!plan);
  const [pendingStart, setPendingStart] = useState<{ title: string; cardio?: string; entries: ExerciseEntry[] } | null>(null);

  function beginWorkout(title: string, cardio: string | undefined, entries: ExerciseEntry[]) {
    if (draft) {
      setPendingStart({ title, cardio, entries });
      return;
    }
    startDraft(makeDraft(title, cardio, entries, useStore.getState().settings.unit));
  }

  if (draft) {
    return <Logger notify={notify} onBadges={onBadges} />;
  }

  if (building || !plan) {
    return <PlanBuilder existing={plan} onDone={() => setBuilding(false)} notify={notify} />;
  }

  const dow = new Date().getDay();
  const idx = dow === 0 ? plan.days.length - 1 : Math.min(dow - 1, plan.days.length - 1);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-balance">This week</h1>
        <button type="button" className="text-sm text-primary" onClick={() => setBuilding(true)}>
          Edit plan
        </button>
      </div>
      {plan.days.map((day, i) => (
        <article key={day.name + i} className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">
              {day.name}
              {i === idx && <span className="ml-2 text-xs text-primary">Today</span>}
            </h2>
            {day.rest ? (
              <button
                type="button"
                className="h-10 rounded-xl bg-surface-2 px-3 text-sm"
                onClick={() => {
                  const badges = useStore.getState().addSession({
                    id: newId(),
                    date: new Date().toISOString(),
                    kind: "rest",
                    title: "Rest",
                    exercises: [],
                  });
                  notify("Rest day saved. Your streak stays alive.");
                  onBadges(badges);
                }}
              >
                Log rest
              </button>
            ) : (
              <button
                type="button"
                className="h-10 rounded-xl bg-primary px-3 text-sm font-medium text-primary-fg"
                onClick={() => beginWorkout(day.name, day.cardio, day.exerciseIds.map((id) => seedEntry(id, sessions, useStore.getState().settings.unit)))}
              >
                Start
              </button>
            )}
          </div>
          {!day.rest && (
            <ul className="mt-2 space-y-1 text-sm text-muted">
              {day.exerciseIds.map((id) => (
                <li key={id}>{exerciseById(id)?.name ?? id}</li>
              ))}
              {day.cardio && <li>{day.cardio}</li>}
            </ul>
          )}
          {day.rest && <p className="mt-1 text-sm text-muted">Rest keeps the streak. Nothing to lift.</p>}
        </article>
      ))}
      <button
        type="button"
        className="h-12 w-full rounded-2xl border border-border text-sm"
        onClick={() => beginWorkout("Open session", undefined, [seedEntry(EXERCISES[0].id, sessions, useStore.getState().settings.unit)])}
      >
        Blank workout
      </button>

      {pendingStart && (
        <UnfinishedWorkoutDialog
          onResume={() => setPendingStart(null)}
          onDiscard={() => {
            clearDraft();
            startDraft(makeDraft(pendingStart.title, pendingStart.cardio, pendingStart.entries, useStore.getState().settings.unit));
            setPendingStart(null);
          }}
        />
      )}
    </div>
  );
}

function ExerciseDetailDialog({ exercise, onClose }: { exercise: { name: string; primary: string; secondary: string[]; cue: string; difficulty: string; equipment: string; goals: string[] }; onClose: () => void }) {
  const ref = useDialogA11y(true, onClose);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-bg/70" role="dialog" aria-modal="true" aria-label={exercise.name}>
      <div ref={ref} tabIndex={-1} className="w-full max-w-md rounded-t-3xl bg-surface p-5">
        <h2 className="text-lg font-semibold">{exercise.name}</h2>
        <p className="mt-1 text-sm text-muted">{exercise.primary}{exercise.secondary.length ? ` Â· also ${exercise.secondary.join(", ")}` : ""}</p>
        <p className="mt-3 text-sm text-pretty">{exercise.cue}</p>
        <p className="mt-2 text-xs text-muted">{exercise.difficulty} Â· {exercise.equipment} Â· {exercise.goals.join(", ")}</p>
        <button type="button" className="mt-4 h-11 w-full rounded-xl bg-primary text-primary-fg" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}

function SwapDialog({ currentId, planGear, level, goal, onClose, onPick }: { currentId: string; planGear: Equipment[]; level?: string; goal?: string; onClose: () => void; onPick: (id: string) => void }) {
  const ref = useDialogA11y(true, onClose);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-bg/70" role="dialog" aria-modal="true" aria-label="Swap exercise">
      <div ref={ref} tabIndex={-1} className="max-h-[70dvh] w-full max-w-md overflow-auto rounded-t-3xl bg-surface p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-medium">Same muscle group</h2>
          <button type="button" className="h-11 rounded-xl px-3" onClick={onClose}>Close</button>
        </div>
        <ul className="space-y-2">
          {alternatives(currentId, planGear, level as any, goal as any).map((alt) => (
            <li key={alt.id}>
              <button type="button" className="h-12 w-full rounded-xl bg-surface-2 px-3 text-left text-sm" onClick={() => onPick(alt.id)}>
                {alt.name}
                <span className="ml-2 text-muted">{alt.equipment}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function RestTimerDialog({ remaining, onAdd30, onSkip }: { remaining: number; onAdd30: () => void; onSkip: () => void }) {
  const ref = useDialogA11y(true, onSkip);
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-bg/80 px-6" role="dialog" aria-modal="true" aria-label="Rest timer">
      <div ref={ref} tabIndex={-1} className="w-full max-w-xs rounded-3xl bg-surface p-6 text-center">
        <p className="text-sm text-muted">Rest</p>
        <p className="num text-6xl" aria-live="off">{remaining}</p>
        <p className="sr-only" aria-live="polite">{remaining === 10 ? "10 seconds remaining" : remaining === 0 ? "Rest complete" : ""}</p>
        <div className="mt-4 flex gap-2">
          <button type="button" className="h-11 flex-1 rounded-xl bg-surface-2" onClick={onAdd30}>
            +30s
          </button>
          <button type="button" className="h-11 flex-1 rounded-xl bg-primary text-primary-fg" onClick={onSkip}>
            Skip
          </button>
        </div>
      </div>
    </div>
  );
}

function UnfinishedWorkoutDialog({ onResume, onDiscard }: { onResume: () => void; onDiscard: () => void }) {
  const ref = useDialogA11y(true, onResume);
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-bg/75 px-6" role="dialog" aria-modal="true" aria-label="Unfinished workout">
      <div ref={ref} tabIndex={-1} className="w-full max-w-sm rounded-3xl bg-surface p-5">
        <h2 className="text-lg font-semibold">Unfinished workout</h2>
        <p className="mt-2 text-sm text-muted">
          You already have an unfinished workout in progress. Resume it or discard it before starting a new one.
        </p>
        <div className="mt-4 flex gap-2">
          <button type="button" className="h-11 flex-1 rounded-xl bg-primary text-primary-fg" onClick={onResume}>
            Resume current
          </button>
          <button type="button" className="h-11 flex-1 rounded-xl bg-surface-2" onClick={onDiscard}>
            Discard &amp; start new
          </button>
        </div>
      </div>
    </div>
  );
}

function makeDraft(title: string, cardio: string | undefined, entries: ExerciseEntry[], unit: Unit): WorkoutDraft {
  const now = new Date().toISOString();
  return { id: newId(), title, cardio, entries, startedAt: now, updatedAt: now, unit };
}

function seedEntry(exerciseId: string, sessions: Session[], unit: Unit) {
  const suggestion = suggestNext(sessions, exerciseId);
  const entry = emptyEntry(exerciseId);
  if (suggestion.kind !== "start") {
    entry.sets[0].weight = displayWeight(suggestion.weight, unit);
    entry.sets[0].reps = 0;
  }
  return entry;
}
function PlanBuilder({
  existing,
  onDone,
  notify,
}: {
  existing: Plan | null;
  onDone: () => void;
  notify: (m: string) => void;
}) {
  const [goal, setGoal] = useState<Goal>(existing?.goal ?? "general");
  const [level, setLevel] = useState<Level>(existing?.level ?? "beginner");
  const [gear, setGear] = useState<Equipment[]>(existing?.equipment ?? ["bodyweight", "dumbbells"]);
  const [days, setDays] = useState(existing?.daysPerWeek ?? 3);
  const [minutes, setMinutes] = useState(existing?.minutes ?? 45);
  const [issues, setIssues] = useState<string[]>([]);

  function toggle(item: Equipment) {
    setGear((g) => (g.includes(item) ? g.filter((x) => x !== item) : [...g, item]));
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const result = generatePlan({ goal, level, equipment: gear, daysPerWeek: days, minutes });
        if (!result.plan) {
          setIssues(result.issues);
          notify("Plan could not be built with those constraints.");
          return;
        }
        setIssues(result.issues);
        useStore.getState().savePlan(result.plan);
        useStore.getState().updateSettings({ weeklyGoal: result.plan.daysPerWeek });
        notify(result.issues.length ? "Plan saved with notes." : "Plan saved on this phone.");
        onDone();
      }}
    >
      <h1 className="text-xl font-semibold">Build a week</h1>
      <fieldset>
        <legend className="mb-2 text-sm text-muted">Goal</legend>
        <div className="grid grid-cols-2 gap-2">
          {GOALS.map((g) => (
            <button key={g.id} type="button" aria-pressed={goal === g.id} onClick={() => setGoal(g.id)} className={chip(goal === g.id)}>
              {g.label}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm text-muted">Experience</legend>
        <div className="grid grid-cols-3 gap-2">
          {LEVELS.map((l) => (
            <button key={l} type="button" aria-pressed={level === l} onClick={() => setLevel(l)} className={chip(level === l)}>
              {l}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm text-muted">Equipment</legend>
        <div className="flex flex-wrap gap-2">
          {GEAR.map((g) => (
            <button key={g} type="button" aria-pressed={gear.includes(g)} onClick={() => toggle(g)} className={chip(gear.includes(g))}>
              {g}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="block text-sm">
        Days per week
        <input
          className="mt-1 h-12 w-full rounded-xl border border-border bg-surface px-3"
          type="number"
          min={3}
          max={6}
          value={days}
          aria-label="Days per week"
          onChange={(e) => setDays(Number(e.target.value))}
        />
      </label>
      <label className="block text-sm">
        Session length (minutes)
        <select
          className="mt-1 h-12 w-full rounded-xl border border-border bg-surface px-3"
          value={minutes}
          aria-label="Session length"
          onChange={(e) => setMinutes(Number(e.target.value))}
        >
          {[30, 45, 60, 75].map((n) => (
            <option key={n} value={n}>{n}</option>
          ))}
        </select>
      </label>
      <p className="text-xs text-pretty text-muted">
        Plans include at least one full rest day. Fat-loss and “both” add a short cardio finisher. This is not medical advice — check with a doctor if you have a health condition.
      </p>
      {issues.length > 0 && (
        <div className="rounded-xl border border-warn/40 bg-warn/10 px-3 py-2 text-sm text-warn">
          {issues.map((issue) => <p key={issue}>{issue}</p>)}
        </div>
      )}
      <button type="submit" className="h-12 w-full rounded-2xl bg-primary font-semibold text-primary-fg">
        Save plan
      </button>
      {existing && (
        <button type="button" className="h-11 w-full text-sm text-muted" onClick={onDone}>
          Cancel
        </button>
      )}
    </form>
  );
}

function chip(on: boolean) {
  return cn(
    "h-11 rounded-xl border px-3 text-sm capitalize",
    on ? "border-primary bg-primary text-primary-fg" : "border-border bg-surface text-fg",
  );
}
function Logger({
  notify,
  onBadges,
}: {
  notify: (m: string) => void;
  onBadges: (ids: string[]) => void;
}) {
  const draft = useStore((s) => s.draft);
  const sessions = useStore((s) => s.sessions);
  const settings = useStore((s) => s.settings);
  const updateDraft = useStore((s) => s.updateDraft);
  const clearDraft = useStore((s) => s.clearDraft);
  const [swapFor, setSwapFor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [now, setNow] = useState(Date.now());
  const savingRef = useRef(false);

  useEffect(() => {
    if (!draft?.restEndAt) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [draft?.restEndAt]);

  if (!draft) return null;

  const unit = draft.unit;
  const restRemaining = draft.restEndAt ? Math.max(0, Math.ceil((draft.restEndAt - now) / 1000)) : 0;

  function setEntries(next: ExerciseEntry[]) {
    updateDraft({ entries: next });
  }

  function patchSet(exId: string, setId: string, patch: Partial<SetEntry>) {
    setEntries(
      draft!.entries.map((ex) =>
        ex.exerciseId !== exId
          ? ex
          : { ...ex, sets: ex.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) },
      ),
    );
  }

  function startRest(seconds = settings.restSeconds) {
    updateDraft({ restEndAt: Date.now() + Math.max(1, seconds) * 1000 });
  }

  function adjustRest(delta: number) {
    const base = Math.max(Date.now(), draft!.restEndAt ?? Date.now());
    updateDraft({ restEndAt: base + delta * 1000 });
  }

  function stopRest() {
    updateDraft({ restEndAt: undefined });
  }

  function discard() {
    if (!window.confirm("Discard this unfinished workout? Entered sets will be lost.")) return;
    clearDraft();
    notify("Workout draft discarded.");
  }

  function finish() {
    if (savingRef.current) return;
    const d = draft;
    if (!d) return;
    setError(null);

    // Ignore untouched placeholder sets (single empty working row with no input meaning).
    const cleaned: ExerciseEntry[] = d.entries.map((ex) => ({
      ...ex,
      sets: ex.sets.filter((s) => !(s.reps === 0 && s.weight === 0 && !isWorkingSet(s))),
    }));

    // Validate touched sets.
    for (const ex of cleaned) {
      for (let i = 0; i < ex.sets.length; i++) {
        const set = ex.sets[i];
        const label = `${exerciseById(ex.exerciseId)?.name ?? "Set"} set ${i + 1}`;
        const wErr = validateWeightInput(set.weight, unit);
        if (wErr) { setError(`${label}: ${wErr}`); return; }
        const rErr = validateRepsInput(set.reps);
        if (rErr) { setError(`${label}: ${rErr}`); return; }
        if (set.type === "working" && set.reps === 0 && set.weight === 0) {
          // untouched placeholder; allowed to be ignored only if there are other valid sets
          continue;
        }
        if (set.type === "working" && set.reps <= 0) {
          setError(`${label}: enter reps for working sets, or remove the set.`);
          return;
        }
      }
    }

    const hasRealWorking = cleaned.some((ex) => ex.sets.some((s) => isWorkingSet(s)));
    if (!hasRealWorking) {
      setError("Add at least one working set with reps before finishing.");
      return;
    }

    const stored: ExerciseEntry[] = cleaned
      .map((ex) => ({
        ...ex,
        sets: ex.sets
          .filter((s) => isWorkingSet(s) || (s.type === "warmup" && s.reps > 0))
          .map((s) => ({ ...s, weight: roundWeight(toKg(s.weight, unit)) })),
      }))
      .filter((ex) => ex.sets.length > 0);

    if (!stored.some((ex) => ex.sets.some((s) => s.type === "working" && s.reps > 0))) {
      setError("Warm-up sets alone do not count as a completed workout. Add a working set.");
      return;
    }

    const session: Session = {
      id: d.id,
      date: d.startedAt || new Date().toISOString(),
      kind: "workout",
      title: d.title,
      exercises: stored,
    };

    savingRef.current = true;
    setSaving(true);
    try {
      let prs = 0;
      for (const ex of stored) {
        for (const set of ex.sets) {
          if (isPr(sessions, ex.exerciseId, set)) prs += 1;
        }
      }
      const before = useStore.getState().sessions.length;
      const badges = useStore.getState().addSession(session);
      // If persistence is unavailable, keep draft so user can retry/export.
      const storageMode = useStore.getState().storageMode;
      const storageError = useStore.getState().storageError;
      const savedInMemory = useStore.getState().sessions.some((s) => s.id === session.id);
      if (!savedInMemory) {
        setError("Workout could not be saved. Your draft is still here.");
        return;
      }
      if (storageMode === "memory-only" || storageError) {
        setError("Saved for this session, but this device could not store it durably. Export a backup before closing.");
      } else {
        clearDraft();
      }
      const vol = sessionVolume(session);
      notify(`${storageMode === "memory-only" || storageError ? "Saved in memory only." : "Saved."} Volume ${Math.round(vol)} kg·reps${prs ? ` · ${prs} PR${prs > 1 ? "s" : ""}` : ""}.`);
      onBadges(badges);
      void before;
    } catch {
      setError("Could not save workout. Your draft is still here; try again or export a backup.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const previewVol = draft.entries.reduce(
    (sum, ex) =>
      sum + ex.sets.reduce((a, s) => a + (s.type === "working" ? toKg(s.weight, unit) * s.reps : 0), 0),
    0,
  );

  const planGear = useStore.getState().plan?.equipment ?? GEAR;
  const level = useStore.getState().plan?.level;
  const goal = useStore.getState().plan?.goal;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{draft.title}</h1>
          <p className="text-xs text-muted">Draft saved on this phone.</p>
        </div>
        <div className="flex gap-3">
          <button type="button" className="text-sm text-muted" onClick={() => notify("Draft paused. You can resume from Train.")}>
            Pause
          </button>
          <button type="button" className="text-sm text-danger" onClick={discard}>
            Discard
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-warn/15 px-3 py-2 text-sm text-warn">
          {error}
        </p>
      )}

      {draft.entries.map((ex) => {
        const meta = exerciseById(ex.exerciseId);
        const suggestion = suggestNext(sessions, ex.exerciseId);
        const last = [...sessions].reverse().find((s) => s.kind === "workout" && s.exercises.some((e) => e.exerciseId === ex.exerciseId));
        const lastSets = last?.exercises.find((e) => e.exerciseId === ex.exerciseId)?.sets ?? [];
        return (
          <article key={ex.exerciseId} className="rounded-2xl border border-border bg-surface p-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-medium">{meta?.name ?? ex.exerciseId}</h2>
                <p className="text-xs text-muted">{meta?.cue}</p>
              </div>
              <button type="button" className="shrink-0 text-sm text-primary" onClick={() => setSwapFor(ex.exerciseId)}>
                Swap
              </button>
            </div>
            <p className="mt-2 text-xs text-pretty text-primary">{suggestion.text}</p>
            <div className="mt-2 space-y-2">
              {ex.sets.map((set, i) => {
                const prev = lastSets[i];
                const pr = isWorkingSet({ ...set, weight: toKg(set.weight, unit) }) && isPr(sessions, ex.exerciseId, { ...set, weight: toKg(set.weight, unit) });
                return (
                  <div key={set.id} className="grid grid-cols-[4.5rem_1fr_1fr_auto] items-end gap-1.5">
                    <label className="text-[11px] text-muted">
                      Type
                      <select
                        aria-label={`Set ${i + 1} type`}
                        className="mt-0.5 h-11 w-full rounded-lg border border-border bg-bg px-1 text-xs"
                        value={set.type}
                        onChange={(e) => patchSet(ex.exerciseId, set.id, { type: e.target.value as SetType })}
                      >
                        <option value="warmup">Warm-up</option>
                        <option value="working">Working</option>
                      </select>
                    </label>
                    <label className="text-[11px] text-muted">
                      {unit}
                      <input
                        aria-label={`Set ${i + 1} weight`}
                        inputMode="decimal"
                        className="num mt-0.5 h-11 w-full rounded-lg border border-border bg-bg px-2"
                        value={set.weight === 0 ? "" : String(set.weight)}
                        placeholder={prev ? formatWeightInput(prev.weight, unit) : "0"}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === "") { patchSet(ex.exerciseId, set.id, { weight: 0 }); return; }
                          const n = Number(raw);
                          if (Number.isFinite(n)) patchSet(ex.exerciseId, set.id, { weight: n });
                        }}
                      />
                    </label>
                    <label className="text-[11px] text-muted">
                      Reps
                      <input
                        aria-label={`Set ${i + 1} reps`}
                        inputMode="numeric"
                        className="num mt-0.5 h-11 w-full rounded-lg border border-border bg-bg px-2"
                        value={set.reps === 0 ? "" : String(set.reps)}
                        placeholder={prev ? String(prev.reps) : "0"}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === "") { patchSet(ex.exerciseId, set.id, { reps: 0 }); return; }
                          const n = Number(raw);
                          if (Number.isFinite(n) && Number.isInteger(n)) patchSet(ex.exerciseId, set.id, { reps: n });
                        }}
                      />
                    </label>
                    <span className="pb-3 text-[11px] text-good">{pr ? "PR" : ""}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                className="h-10 flex-1 rounded-xl bg-surface-2 text-sm"
                onClick={() =>
                  setEntries(
                    draft.entries.map((row) =>
                      row.exerciseId !== ex.exerciseId
                        ? row
                        : {
                            ...row,
                            sets: [...row.sets, { id: newId(), type: "working" as const, weight: row.sets.at(-1)?.weight ?? 0, reps: 0 }],
                          },
                    ),
                  )
                }
              >
                Add set
              </button>
              <button type="button" className="h-10 flex-1 rounded-xl bg-surface-2 text-sm" onClick={() => startRest(settings.restSeconds)}>
                Rest {settings.restSeconds}s
              </button>
            </div>
          </article>
        );
      })}
      {draft.cardio && <p className="text-sm text-muted">{draft.cardio}</p>}
      <p className="num text-sm text-muted">Working volume so far {Math.round(previewVol)}</p>
      <button type="button" disabled={saving} onClick={finish} className="h-12 w-full rounded-2xl bg-primary font-semibold text-primary-fg disabled:opacity-60">
        {saving ? "Saving..." : "Finish workout"}
      </button>

      {restRemaining > 0 && (
        <RestTimerDialog
          remaining={restRemaining}
          onAdd30={() => adjustRest(30)}
          onSkip={stopRest}
        />
      )}

      {swapFor && (
        <SwapDialog
          currentId={swapFor}
          planGear={planGear}
          level={level}
          goal={goal}
          onClose={() => setSwapFor(null)}
          onPick={(altId) => {
            setEntries(draft.entries.map((row) => (row.exerciseId === swapFor ? seedEntry(altId, sessions, unit) : row)));
            setSwapFor(null);
          }}
        />
      )}
    </div>
  );
}
function Progress({ notify }: { notify: (m: string) => void }) {
  const measurements = useStore((s) => s.measurements);
  const unit = useStore((s) => s.settings.unit);
  const updateSettings = useStore((s) => s.updateSettings);
  const [weight, setWeight] = useState("");
  const [fat, setFat] = useState("");
  const [error, setError] = useState<string | null>(null);

  const sorted = [...measurements].sort((a, b) => dayKey(a.date).localeCompare(dayKey(b.date)) || a.date.localeCompare(b.date));
  const weights = sorted.map((m) => displayWeight(m.weightKg, unit));
  const avg = movingAverage(weights);
  const chart = sorted.map((m, i) => ({
    date: dayKey(m.date).slice(5, 10),
    weight: Math.round(weights[i] * 10) / 10,
    avg: Math.round(avg[i] * 10) / 10,
  }));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Body</h1>
        <button
          type="button"
          className="h-10 rounded-xl border border-border px-3 text-sm"
          onClick={() => updateSettings({ unit: unit === "kg" ? "lb" : "kg" })}
          aria-label="Switch units"
        >
          {unit}
        </button>
      </div>
      <form
        className="grid grid-cols-2 gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const w = Number(weight);
          const f = fat === "" ? undefined : Number(fat);
          if (!Number.isFinite(w) || w <= 20 || w > (unit === "lb" ? 700 : 320)) {
            setError("Enter a realistic body weight.");
            return;
          }
          if (f != null && (!Number.isFinite(f) || f < 2 || f > 70)) {
            setError("Body fat, if you log it, should be between 2 and 70%.");
            return;
          }
          setError(null);
          useStore.getState().addMeasurement({
            id: newId(),
            date: new Date().toISOString(),
            weightKg: Math.round(toKg(w, unit) * 100) / 100,
            bodyFat: f,
          });
          setWeight("");
          setFat("");
          notify("Measurement saved on this phone.");
        }}
      >
        <label className="text-sm">
          Weight ({unit})
          <input aria-label="Body weight" inputMode="decimal" className="mt-1 h-12 w-full rounded-xl border border-border bg-surface px-3" value={weight} onChange={(e) => setWeight(e.target.value)} />
        </label>
        <label className="text-sm">
          Body fat % optional
          <input aria-label="Body fat percentage" inputMode="decimal" className="mt-1 h-12 w-full rounded-xl border border-border bg-surface px-3" value={fat} onChange={(e) => setFat(e.target.value)} />
        </label>
        <button type="submit" className="col-span-2 h-11 rounded-xl bg-primary font-medium text-primary-fg">Log today</button>
      </form>
      {error && <p role="alert" className="text-sm text-warn">{error}</p>}
      {chart.length >= 2 ? (
        <div className="h-48 rounded-2xl border border-border bg-surface p-2" role="img" aria-label={`Body weight trend chart. Latest ${chart[chart.length - 1]?.weight ?? ""} ${unit}, 7-day average ${chart[chart.length - 1]?.avg ?? ""} ${unit}.`}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chart}>
              <XAxis dataKey="date" stroke="#a89b8c" fontSize={11} tickLine={false} axisLine={false} />
              <YAxis hide domain={["dataMin - 1", "dataMax + 1"]} />
              <Tooltip contentStyle={{ background: "#1c1916", border: "1px solid #3a332c", borderRadius: 12 }} />
              <Area type="monotone" dataKey="avg" stroke="#e39a3c" fill="#e39a3c33" name="7-day avg" />
              <Area type="monotone" dataKey="weight" stroke="#6fbf8a" fill="transparent" name="Weight" />
            </AreaChart>
          </ResponsiveContainer>
          <p className="sr-only">Trend data: {chart.slice(-5).map((p) => `${p.date} weight ${p.weight} ${unit}, avg ${p.avg} ${unit}`).join(". ")}.</p>
        </div>
      ) : (
        <p className="text-sm text-muted">Log two weights to see the trend. The line uses a 7-day average.</p>
      )}
      <ul className="space-y-2">
        {[...sorted].reverse().slice(0, 8).map((m) => (
          <li key={m.id} className="flex items-center justify-between rounded-xl bg-surface px-3 py-2 text-sm">
            <span>
              {dayKey(m.date)} · {displayWeight(m.weightKg, unit)} {unit}
              {m.bodyFat != null ? ` · ${m.bodyFat}%` : ""}
            </span>
            <button type="button" aria-label={`Delete measurement from ${dayKey(m.date)}`} className="min-h-10 rounded-lg px-2 text-muted" onClick={() => useStore.getState().removeMeasurement(m.id)}>Delete</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
function LibraryView() {
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState("all");
  const [gear, setGear] = useState("all");
  const [open, setOpen] = useState<string | null>(null);
  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    return EXERCISES.filter((e) => {
      if (muscle !== "all" && e.primary !== muscle) return false;
      if (gear !== "all" && e.equipment !== gear) return false;
      if (!query) return true;
      return e.name.toLowerCase().includes(query) || e.primary.toLowerCase().includes(query);
    });
  }, [q, muscle, gear]);
  const current = EXERCISES.find((e) => e.id === open);

  return (
    <div className="space-y-3">
      <h1 className="text-xl font-semibold">Library · {EXERCISES.length}</h1>
      <input aria-label="Search exercises" placeholder="Search name or muscle" className="h-12 w-full rounded-xl border border-border bg-surface px-3" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="flex gap-2 overflow-x-auto pb-1">
        <Filter label="All muscles" on={muscle === "all"} onClick={() => setMuscle("all")} />
        {MUSCLES.map((m) => (
          <Filter key={m} label={m} on={muscle === m} onClick={() => setMuscle(m)} />
        ))}
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {["all", ...GEAR].map((g) => (
          <Filter key={g} label={g} on={gear === g} onClick={() => setGear(g)} />
        ))}
      </div>
      <ul className="space-y-2">
        {list.map((e) => (
          <li key={e.id}>
            <button type="button" onClick={() => setOpen(e.id)} className="flex w-full items-center justify-between rounded-xl border border-border bg-surface px-3 py-3 text-left">
              <span>
                <span className="block font-medium">{e.name}</span>
                <span className="text-xs text-muted">{e.primary} · {e.equipment} · {e.difficulty}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {list.length === 0 && <p className="text-sm text-muted">No matches. Try another filter.</p>}
      {current && <ExerciseDetailDialog exercise={current} onClose={() => setOpen(null)} />}
    </div>
  );
}

function Filter({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cn("min-h-10 shrink-0 rounded-full px-3 text-xs capitalize", chip(on))}>
      {label}
    </button>
  );
}
function You({ notify }: { notify: (m: string) => void }) {
  const data = useStore();
  const badges = earnedBadges(data);
  const [goal, setGoal] = useState(String(data.settings.weeklyGoal));
  const [rest, setRest] = useState(String(data.settings.restSeconds));

  function exportJson() {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        sessions: data.sessions,
        measurements: data.measurements,
        plan: data.plan,
        settings: data.settings,
        seenBadges: data.seenBadges,
      },
    };
    download(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }), "consistency-backup.json");
    notify("JSON backup downloaded.");
  }

  function exportCsv() {
    const rows = ["type,date,title,exercise,set_type,weight_kg,reps,body_fat_percent"];
    for (const s of [...data.sessions].sort((a, b) => a.date.localeCompare(b.date))) {
      if (s.kind === "rest") {
        rows.push(["rest", dayKey(s.date), csv("Rest"), "", "", "", "", ""].join(","));
        continue;
      }
      for (const ex of s.exercises) {
        for (const set of ex.sets) {
          rows.push(
            ["workout", dayKey(s.date), csv(s.title), csv(exerciseById(ex.exerciseId)?.name ?? ex.exerciseId), set.type, String(set.weight), String(set.reps), ""].join(","),
          );
        }
      }
    }
    for (const m of [...data.measurements].sort((a, b) => a.date.localeCompare(b.date))) {
      rows.push(["weight", dayKey(m.date), "", "", "", String(m.weightKg), "", m.bodyFat == null ? "" : String(m.bodyFat)].join(","));
    }
    download(new Blob([rows.join("\n")], { type: "text/csv" }), "consistency.csv");
    notify("CSV downloaded (weights in kg).");
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">You</h1>
      <p className="text-sm text-pretty text-muted">
        Everything lives in this browser. Airplane mode is fine — logs stay here until you export them.
      </p>
      <form
        className="space-y-2 rounded-2xl border border-border bg-surface p-4"
        onSubmit={(e) => {
          e.preventDefault();
          const g = Number(goal);
          const r = Number(rest);
          if (!Number.isInteger(g) || g < 1 || g > 7) {
            notify("Weekly goal should be 1 to 7 sessions.");
            return;
          }
          if (!Number.isInteger(r) || r < 15 || r > 300) {
            notify("Rest timer should be 15 to 300 seconds.");
            return;
          }
          data.updateSettings({ weeklyGoal: g, restSeconds: r });
          notify("Preferences saved.");
        }}
      >
        <label className="block text-sm">
          Weekly session goal
          <input aria-label="Weekly session goal" className="mt-1 h-11 w-full rounded-xl border border-border bg-bg px-3" value={goal} onChange={(e) => setGoal(e.target.value)} />
        </label>
        <label className="block text-sm">
          Rest timer seconds
          <input aria-label="Rest timer seconds" className="mt-1 h-11 w-full rounded-xl border border-border bg-bg px-3" value={rest} onChange={(e) => setRest(e.target.value)} />
        </label>
        <button type="submit" className="h-11 w-full rounded-xl bg-primary font-medium text-primary-fg">Save preferences</button>
      </form>

      <section>
        <h2 className="mb-2 text-sm text-muted">Badges · {badges.length}</h2>
        <ul className="grid grid-cols-2 gap-2">
          {ALL_BADGE_HINTS.map((hint) => {
            const got = badges.find((b) => b.id === hint.id);
            return (
              <li key={hint.id} className={cn("rounded-xl border border-border p-3", got ? "bg-surface" : "opacity-45")}>
                <p className="text-sm font-medium">{got?.name ?? hint.name}</p>
                <p className="text-xs text-muted">{got?.detail ?? hint.detail}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="h-11 rounded-xl bg-surface-2 text-sm" onClick={exportJson}>Export JSON</button>
        <button type="button" className="h-11 rounded-xl bg-surface-2 text-sm" onClick={exportCsv}>Export CSV</button>
      </div>
      <label className="block text-sm">
        Import JSON backup
        <input
          aria-label="Import JSON backup"
          type="file"
          accept="application/json,.json"
          className="mt-1 block w-full text-sm"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            let parsed;
            try {
              parsed = JSON.parse(await file.text());
            } catch {
              notify("That file is not valid JSON.");
              return;
            }
            const result = parseBackupJson(parsed);
            if (!result.ok) {
              notify(result.error);
              return;
            }
            const summary = `Import ${result.data.sessions.length} session(s), ${result.data.measurements.length} measurement(s)${result.data.plan ? ", and a plan" : ""}? This replaces current data on this device.`;
            if (!window.confirm(summary)) return;
            if (useStore.getState().draft && !window.confirm("An unfinished workout draft will be cleared by this import. Continue?")) return;
            useStore.getState().importData(result.data);
            notify("Backup imported.");
          }}
        />
      </label>
      <p className="text-xs text-pretty text-muted">
        CSV exports weights in kg. JSON backups include versioned data and can be re-imported here. Import validates data before replacing anything.
      </p>
      <p className="text-xs text-pretty text-muted">
        Consistency does not give medical advice, calorie targets, or weight-loss rates. If you have a health condition, check with a doctor before you start. Photos and body-composition estimates are not part of this offline version.
      </p>
    </div>
  );
}

const ALL_BADGE_HINTS = [
  { id: "first", name: "First step", detail: "Log one workout." },
  { id: "s3", name: "Consistency starter", detail: "3-day streak." },
  { id: "s7", name: "Week warrior", detail: "7-day streak." },
  { id: "s30", name: "Monthly machine", detail: "30-day streak." },
  { id: "w10", name: "Ten sessions", detail: "10 workouts." },
  { id: "w50", name: "Volume regular", detail: "50 workouts." },
  { id: "w100", name: "Century club", detail: "100 workouts." },
  { id: "goal", name: "Weekly goal", detail: "Hit this week's target." },
  { id: "pr1", name: "Personal best", detail: "Beat a previous set." },
  { id: "pr5", name: "PR collector", detail: "Five records." },
  { id: "recovery", name: "Smart recovery", detail: "Rest after 3 training days." },
  { id: "progress", name: "Progressive lifter", detail: "Add weight five times." },
  { id: "return", name: "Comeback", detail: "Train again after a week away." },
];

function useDialogA11y(open: boolean, onClose?: () => void) {
  const ref = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const el = ref.current;
    const prev = document.activeElement as HTMLElement | null;
    const focusable = () =>
      Array.from(
        el?.querySelectorAll<HTMLElement>("button,[href],input,select,textarea,[tabindex]:not([tabindex=\"-1\"])") ?? [],
      ).filter((n) => !n.hasAttribute("disabled") && n.getAttribute("aria-hidden") !== "true");
    (focusable()[0] ?? el)?.focus?.();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (onCloseRef.current) { e.preventDefault(); e.stopPropagation(); onCloseRef.current(); }
      }
      if (e.key === "Tab") {
        const nodes = focusable();
        if (nodes.length === 0) { e.preventDefault(); (el as HTMLElement | null)?.focus?.(); return; }
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [open]);
  return ref;
}

function BadgeModal({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const names = earnedBadges(useStore.getState()).filter((b) => ids.includes(b.id));
  const ref = useDialogA11y(true, onClose);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-bg/75 px-6" role="dialog" aria-modal="true" aria-label="Badge unlocked">
      <div ref={ref} tabIndex={-1} className="w-full max-w-sm rounded-3xl bg-surface p-6 text-center">
        <p className="text-sm text-primary">Unlocked</p>
        <ul className="mt-2 space-y-2">
          {names.map((b) => (
            <li key={b.id}>
              <p className="text-xl font-semibold">{b.name}</p>
              <p className="text-sm text-muted">{b.detail}</p>
            </li>
          ))}
        </ul>
        <button type="button" className="mt-5 h-11 w-full rounded-xl bg-primary font-medium text-primary-fg" onClick={onClose}>Nice</button>
      </div>
    </div>
  );
}

function csv(value: string) {
  if (/[",\n\r]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  return value;
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
