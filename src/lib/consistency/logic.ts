import { addDays, dayDiff, formatLocalDayKey, parseDayKey, todayKey, toLocalDayKey, weekStartKey } from "./dates.ts";
import type { AppData, Plan, Session, SetEntry } from "./types.ts";

export const REP_LOW = 6;
export const REP_HIGH = 12;

export function dayKey(iso: string) {
  return toLocalDayKey(iso);
}

export { todayKey, parseDayKey as parseDay, addDays, weekStartKey as weekStart, formatLocalDayKey };

export function activeDays(sessions: Session[]) {
  return [...new Set(sessions.map((s) => dayKey(s.date)).filter(Boolean))].sort();
}

export function workouts(sessions: Session[]) {
  return sessions.filter((s) => s.kind === "workout");
}

export function sessionDay(session: Session) {
  return dayKey(session.date);
}

/** Consecutive calendar days ending today or yesterday that have a workout or rest log. */
export function currentStreak(sessions: Session[], now = new Date()) {
  const set = new Set(activeDays(sessions));
  if (set.size === 0) return 0;
  let cursor = todayKey(now);
  if (!set.has(cursor)) cursor = addDays(cursor, -1);
  if (!set.has(cursor)) return 0;
  let n = 0;
  while (set.has(cursor)) {
    n += 1;
    cursor = addDays(cursor, -1);
  }
  return n;
}

export function longestStreak(sessions: Session[]) {
  const days = activeDays(sessions);
  if (days.length === 0) return 0;
  let best = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    if (dayDiff(days[i], days[i - 1]) === 1) run += 1;
    else run = 1;
    if (run > best) best = run;
  }
  return best;
}

export function sessionsThisWeek(sessions: Session[], now = new Date()) {
  const start = weekStartKey(now);
  const end = addDays(start, 7);
  return workouts(sessions).filter((s) => {
    const d = dayKey(s.date);
    return d >= start && d < end;
  });
}

export function isWorkingSet(set: SetEntry) {
  return set.type === "working" && Number.isFinite(set.reps) && set.reps > 0 && Number.isFinite(set.weight) && set.weight >= 0;
}

export function setVolume(set: SetEntry) {
  if (set.type !== "working") return 0;
  if (!Number.isFinite(set.weight) || !Number.isFinite(set.reps) || set.weight < 0 || set.reps <= 0) return 0;
  return set.weight * set.reps;
}

export function sessionVolume(session: Session) {
  return session.exercises.reduce(
    (sum, ex) => sum + ex.sets.reduce((a, s) => a + setVolume(s), 0),
    0,
  );
}

export function bestSet(sets: SetEntry[]) {
  const working = sets.filter((s) => isWorkingSet(s));
  if (working.length === 0) return null;
  return working.reduce((best, s) => {
    const score = s.weight * 1000 + s.reps;
    const b = best.weight * 1000 + best.reps;
    return score > b ? s : best;
  });
}

function scoreSet(set: SetEntry) {
  return set.weight * 1000 + set.reps;
}

export function isPr(sessions: Session[], exerciseId: string, set: SetEntry, ignoreSessionId?: string) {
  if (!isWorkingSet(set)) return false;
  const score = scoreSet(set);
  for (const session of sessions) {
    if (session.id === ignoreSessionId) continue;
    for (const ex of session.exercises) {
      if (ex.exerciseId !== exerciseId) continue;
      for (const prev of ex.sets) {
        if (!isWorkingSet(prev)) continue;
        if (scoreSet(prev) >= score) return false;
      }
    }
  }
  return true;
}

export function prCount(sessions: Session[]) {
  let n = 0;
  const best = new Map<string, number>();
  const ordered = [...sessions].sort((a, b) => {
    const d = dayKey(a.date).localeCompare(dayKey(b.date));
    return d !== 0 ? d : a.date.localeCompare(b.date);
  });
  for (const session of ordered) {
    const countedThisSession = new Set<string>();
    for (const ex of session.exercises) {
      for (const set of ex.sets) {
        if (!isWorkingSet(set)) continue;
        const score = scoreSet(set);
        const prev = best.get(ex.exerciseId) ?? -1;
        if (score > prev) {
          if (prev >= 0 && !countedThisSession.has(ex.exerciseId)) {
            n += 1;
            countedThisSession.add(ex.exerciseId);
          }
          best.set(ex.exerciseId, score);
        }
      }
    }
  }
  return n;
}

export function historyFor(sessions: Session[], exerciseId: string) {
  return [...sessions]
    .filter((s) => s.kind === "workout" && s.exercises.some((e) => e.exerciseId === exerciseId))
    .sort((a, b) => {
      const d = dayKey(a.date).localeCompare(dayKey(b.date));
      return d !== 0 ? d : a.date.localeCompare(b.date);
    });
}

export type Suggestion =
  | { kind: "progress"; text: string; weight: number; reps: number }
  | { kind: "hold"; text: string; weight: number; reps: number }
  | { kind: "deload"; text: string; weight: number; reps: number }
  | { kind: "start"; text: string };

export function suggestNext(sessions: Session[], exerciseId: string): Suggestion {
  const hist = historyFor(sessions, exerciseId);
  const last = [...hist].reverse();
  if (last.length === 0) {
    return { kind: "start", text: "First time. Pick a weight you can move for 6–12 clean reps." };
  }
  const recent = last.slice(0, 3);
  const tops = recent.map((s) => {
    const entry = s.exercises.find((e) => e.exerciseId === exerciseId)!;
    return bestSet(entry.sets);
  });
  const latest = tops[0];
  if (!latest) {
    return { kind: "start", text: "Log working sets to get a load suggestion." };
  }
  const plateau =
    tops.length === 3 &&
    tops.every((t) => t && t.weight === latest.weight && t.reps === latest.reps);
  if (plateau && latest.weight > 0) {
    const lighter = Math.round(latest.weight * 0.6 * 2) / 2;
    return {
      kind: "deload",
      text: "Same numbers for 3 sessions. Ease off this week, then build again.",
      weight: lighter,
      reps: REP_LOW,
    };
  }
  const lastEntry = last[0].exercises.find((e) => e.exerciseId === exerciseId)!;
  const working = lastEntry.sets.filter((s) => s.type === "working" && s.reps > 0);
  const allTop = working.length > 0 && working.every((s) => s.reps >= REP_HIGH);
  if (allTop) {
    const next = latest.weight > 0 ? Math.round((latest.weight + 2.5) * 2) / 2 : 0;
    return {
      kind: "progress",
      text: latest.weight > 0
        ? `All sets hit ${REP_HIGH}. Add weight next time and restart near ${REP_LOW} reps.`
        : `All sets hit ${REP_HIGH}. Add a little load or reps next time.`,
      weight: next,
      reps: REP_LOW,
    };
  }
  return {
    kind: "hold",
    text: latest.weight > 0
      ? `Keep ${latest.weight} and try one more rep inside ${REP_LOW}–${REP_HIGH}.`
      : `Keep the same effort and try one more rep inside ${REP_LOW}–${REP_HIGH}.`,
    weight: latest.weight,
    reps: Math.min(REP_HIGH, Math.max(REP_LOW, latest.reps + 1)),
  };
}

export function xpFor(data: Pick<AppData, "sessions" | "settings">) {
  const ws = workouts(data.sessions);
  const base = ws.length * 40;
  const prs = prCount(data.sessions) * 15;
  const weekKeys = new Set(ws.map((s) => weekStartKey(parseDayKey(dayKey(s.date)))));
  let goals = 0;
  for (const w of weekKeys) {
    const count = ws.filter((s) => weekStartKey(parseDayKey(dayKey(s.date))) === w).length;
    if (count >= data.settings.weeklyGoal && data.settings.weeklyGoal > 0) goals += 30;
  }
  return base + prs + goals;
}

export function levelFromXp(xp: number) {
  return Math.floor(xp / 100) + 1;
}

export type Badge = { id: string; name: string; detail: string };

export function earnedBadges(data: AppData, now = new Date()): Badge[] {
  const ws = workouts(data.sessions);
  const streak = currentStreak(data.sessions, now);
  const longest = longestStreak(data.sessions);
  const prs = prCount(data.sessions);
  const week = sessionsThisWeek(data.sessions, now).length;
  const badges: Badge[] = [];
  const add = (id: string, name: string, detail: string, ok: boolean) => {
    if (ok) badges.push({ id, name, detail });
  };
  add("first", "First step", "You logged a workout.", ws.length >= 1);
  add("s3", "Consistency starter", "3 days in a row.", Math.max(streak, longest) >= 3);
  add("s7", "Week warrior", "7 days in a row.", Math.max(streak, longest) >= 7);
  add("s30", "Monthly machine", "30 days in a row.", Math.max(streak, longest) >= 30);
  add("w10", "Ten sessions", "10 workouts logged.", ws.length >= 10);
  add("w50", "Volume regular", "50 workouts logged.", ws.length >= 50);
  add("w100", "Century club", "100 workouts logged.", ws.length >= 100);
  add("goal", "Weekly goal", "You hit this week's session goal.", week >= data.settings.weeklyGoal && data.settings.weeklyGoal > 0);
  add("pr1", "Personal best", "You beat a previous set.", prs >= 1);
  add("pr5", "PR collector", "Five personal records.", prs >= 5);
  add("recovery", "Smart recovery", "A rest day after a run of training.", hasSmartRecovery(data.sessions));
  add("progress", "Progressive lifter", "You added weight on an exercise.", progressedFive(data.sessions));
  add("return", "Comeback", "You trained again after a week away.", hasComeback(data.sessions));
  return badges;
}

function hasSmartRecovery(sessions: Session[]) {
  const days = [...sessions].sort((a, b) => dayKey(a.date).localeCompare(dayKey(b.date)) || a.date.localeCompare(b.date));
  let run = 0;
  let prev = "";
  for (const s of days) {
    const k = dayKey(s.date);
    if (!k) continue;
    if (k === prev) {
      if (s.kind === "workout") continue;
      // same-day rest after workouts doesn't break the run count
      continue;
    }
    if (prev && dayDiff(k, prev) !== 1) run = 0;
    if (s.kind === "rest" && run >= 3) return true;
    if (s.kind === "workout") run += 1;
    else run = 0;
    prev = k;
  }
  return false;
}

function progressedFive(sessions: Session[]) {
  const best = new Map<string, number>();
  let ups = 0;
  const ordered = [...sessions].sort((a, b) => dayKey(a.date).localeCompare(dayKey(b.date)) || a.date.localeCompare(b.date));
  for (const session of ordered) {
    for (const ex of session.exercises) {
      const top = bestSet(ex.sets);
      if (!top) continue;
      const prev = best.get(ex.exerciseId);
      if (prev !== undefined && top.weight > prev) ups += 1;
      if (prev === undefined || top.weight > prev) best.set(ex.exerciseId, top.weight);
    }
  }
  return ups >= 5;
}

export function hasComeback(sessions: Session[]) {
  const days = activeDays(sessions.filter((s) => s.kind === "workout"));
  for (let i = 1; i < days.length; i++) {
    const gap = dayDiff(days[i], days[i - 1]);
    if (gap >= 7) return true;
  }
  return false;
}

export function daysSinceLast(sessions: Session[], now = new Date()) {
  const days = activeDays(sessions);
  if (days.length === 0) return null;
  const last = days[days.length - 1];
  return dayDiff(todayKey(now), last);
}

export function movingAverage(values: number[], window = 7) {
  return values.map((_, i) => {
    const slice = values.slice(Math.max(0, i - window + 1), i + 1);
    return slice.reduce((a, b) => a + b, 0) / slice.length;
  });
}

export function validateWeightInput(value: number, unit: "kg" | "lb") {
  if (!Number.isFinite(value) || value < 0) return "Weight cannot be negative.";
  const kg = unit === "lb" ? value / 2.2046226218 : value;
  if (kg > 500) return "Weight must be 500 kg / 1102 lb or less.";
  return null;
}

export function validateRepsInput(value: number) {
  if (!Number.isFinite(value) || !Number.isInteger(value) || value < 0 || value > 100) {
    return "Reps must be a whole number from 0 to 100.";
  }
  return null;
}

// Backward-compatible name used by existing UI; validates stored/display values.
export function validateSet(weightKg: number, reps: number) {
  if (!Number.isFinite(weightKg) || weightKg < 0 || weightKg > 500) return "Weight must be between 0 and 500 kg.";
  return validateRepsInput(reps);
}

export function kgToLb(kg: number) {
  return kg * 2.2046226218;
}

export function lbToKg(lb: number) {
  return lb / 2.2046226218;
}

export function roundWeight(kg: number) {
  return Math.round(kg * 100) / 100;
}

export function displayWeight(kg: number, unit: "kg" | "lb") {
  const n = unit === "lb" ? kgToLb(kg) : kg;
  return Math.round(n * 10) / 10;
}

export function toKg(value: number, unit: "kg" | "lb") {
  return unit === "lb" ? lbToKg(value) : value;
}

export function formatWeightInput(kg: number, unit: "kg" | "lb") {
  const n = displayWeight(kg, unit);
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, "");
}

export function newId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function emptyEntry(exerciseId: string): import("./types").ExerciseEntry {
  return {
    exerciseId,
    sets: [{ id: newId(), type: "working", weight: 0, reps: 0 }],
  };
}

export function hasValidWorkingSet(entries: import("./types").ExerciseEntry[]) {
  return entries.some((ex) => ex.sets.some((s) => isWorkingSet(s)));
}

export function lowWeightSignal(data: AppData) {
  const latest = [...data.measurements].sort((a, b) => dayKey(a.date).localeCompare(dayKey(b.date)) || a.date.localeCompare(b.date)).at(-1);
  if (!latest || latest.weightKg >= 45) return false;
  const week = sessionsThisWeek(data.sessions).length;
  return week >= 6;
}

export function focusLine(data: AppData, now = new Date()) {
  const week = sessionsThisWeek(data.sessions, now).length;
  if (week === 0) return "Start with one session you can finish. Consistency beats a perfect plan.";
  const suggestion = data.plan?.days.find((d) => !d.rest);
  if (week < data.settings.weeklyGoal) {
    return `${data.settings.weeklyGoal - week} session${data.settings.weeklyGoal - week === 1 ? "" : "s"} left to hit this week's goal.`;
  }
  if (suggestion) return `You hit the weekly goal. Next, keep ${suggestion.name} honest — same lifts, slightly better reps.`;
  return "You hit the weekly goal. Keep the same days next week.";
}

export function planSummary(plan: Plan | null) {
  if (!plan) return "No plan yet";
  return `${plan.daysPerWeek} days · ${plan.minutes} min`;
}

