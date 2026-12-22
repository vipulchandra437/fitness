import assert from "node:assert/strict";
import test from "node:test";

import { parseBackupJson } from "./backup.ts";
import { addDays, dayDiff, toLocalDayKey, todayKey, weekStartKey } from "./dates.ts";
import {
  currentStreak,
  dayKey,
  displayWeight,
  earnedBadges,
  emptyEntry,
  formatWeightInput,
  hasValidWorkingSet,
  isPr,
  isWorkingSet,
  kgToLb,
  lbToKg,
  longestStreak,
  prCount,
  roundWeight,
  sessionVolume,
  sessionsThisWeek,
  suggestNext,
  toKg,
  validateRepsInput,
  validateWeightInput,
} from "./logic.ts";
import { alternatives, generatePlan } from "./plan.ts";
import { useStore } from "./store.ts";
import type { AppData, Session } from "./types.ts";

function mkSession(partial: Partial<Session> & Pick<Session, "id" | "date" | "kind" | "title">): Session {
  return { exercises: [], ...partial };
}

function resetStore() {
  useStore.persist?.clearStorage?.();
  useStore.setState({
    sessions: [],
    measurements: [],
    plan: null,
    settings: { unit: "kg", weeklyGoal: 3, restSeconds: 90 },
    seenBadges: [],
    draft: null,
    hydrated: true,
  });
}

test("local day key uses local calendar date for timestamps", () => {
  // 2026-12-21 05:00 in Asia/Kolkata is previous UTC day.
  const d = new Date(2026, 11, 21, 5, 0, 0); // local machine-independent constructor
  const key = todayKey(d);
  assert.equal(key, "2026-12-21");
  assert.equal(toLocalDayKey("2026-12-21"), "2026-12-21");
});

test("toLocalDayKey preserves date-only and parses ISO timestamps", () => {
  assert.equal(toLocalDayKey("2026-12-21"), "2026-12-21");
  const iso = new Date(2026, 11, 21, 23, 30, 0).toISOString();
  assert.equal(toLocalDayKey(iso), "2026-12-21");
});

test("week starts on Monday", () => {
  assert.equal(weekStartKey(new Date(2026, 11, 21)), "2026-12-21"); // Monday
  assert.equal(weekStartKey(new Date(2026, 11, 20)), "2026-12-14"); // Sunday -> previous Monday
});

test("addDays/dayDiff cross month and year boundaries", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2024-03-01", -1), "2024-02-29");
  assert.equal(dayDiff("2027-01-01", "2026-12-31"), 1);
});

test("kg/lb conversion round-trips", () => {
  const kg = 50;
  const lb = kgToLb(kg);
  assert.ok(Math.abs(lb - 110.2) < 0.2);
  assert.ok(Math.abs(lbToKg(lb) - kg) < 0.000001);
  assert.equal(displayWeight(50, "lb"), 110.2);
  assert.equal(formatWeightInput(50, "lb"), "110.2");
  assert.ok(Math.abs(toKg(110.2, "lb") - 49.985) < 0.1);
  assert.equal(roundWeight(49.9854736), 49.99);
});

test("validation rejects bad inputs and allows bodyweight/decimal", () => {
  assert.equal(validateWeightInput(0, "kg"), null);
  assert.equal(validateWeightInput(62.5, "kg"), null);
  assert.match(validateWeightInput(-1, "kg") ?? "", /negative/);
  assert.match(validateWeightInput(501, "kg") ?? "", /500/);
  assert.equal(validateRepsInput(0), null);
  assert.equal(validateRepsInput(12), null);
  assert.match(validateRepsInput(-1) ?? "", /whole/);
  assert.match(validateRepsInput(1.5) ?? "", /whole/);
  assert.match(validateRepsInput(101) ?? "", /whole/);
});

test("working set detection and empty workout guard", () => {
  assert.equal(isWorkingSet({ id: "1", type: "working", weight: 0, reps: 8 }), true); // bodyweight
  assert.equal(isWorkingSet({ id: "1", type: "working", weight: 50, reps: 0 }), false);
  assert.equal(isWorkingSet({ id: "1", type: "warmup", weight: 50, reps: 8 }), false);
  assert.equal(hasValidWorkingSet([{ exerciseId: "push-up", sets: [{ id: "1", type: "warmup", weight: 0, reps: 10 }] }]), false);
  assert.equal(hasValidWorkingSet([{ exerciseId: "push-up", sets: [{ id: "1", type: "working", weight: 0, reps: 10 }] }]), true);
});

test("session volume ignores warmups and invalid reps", () => {
  const session = mkSession({
    id: "s1",
    date: "2026-12-21T00:00:00.000Z",
    kind: "workout",
    title: "Workout",
    exercises: [
      {
        exerciseId: "back-squat",
        sets: [
          { id: "a", type: "warmup", weight: 40, reps: 5 },
          { id: "b", type: "working", weight: 100, reps: 5 },
          { id: "c", type: "working", weight: 100, reps: 0 },
        ],
      },
    ],
  });
  assert.equal(sessionVolume(session), 500);
});

test("PR detection supports bodyweight and ignores warmups", () => {
  const history: Session[] = [
    mkSession({
      id: "s1",
      date: "2026-12-20T10:00:00.000Z",
      kind: "workout",
      title: "A",
      exercises: [{ exerciseId: "pull-up", sets: [{ id: "1", type: "working", weight: 0, reps: 8 }] }],
    }),
  ];
  assert.equal(isPr(history, "pull-up", { id: "2", type: "working", weight: 0, reps: 9 }), true);
  assert.equal(isPr(history, "pull-up", { id: "2", type: "warmup", weight: 0, reps: 20 }), false);
  assert.equal(isPr(history, "pull-up", { id: "2", type: "working", weight: 0, reps: 8 }), false);
});

test("prCount does not double-count multiple records in same session", () => {
  const sessions: Session[] = [
    mkSession({ id: "s1", date: "2026-12-01T10:00:00.000Z", kind: "workout", title: "A", exercises: [{ exerciseId: "bench-press", sets: [{ id: "1", type: "working", weight: 50, reps: 5 }] }] }),
    mkSession({ id: "s2", date: "2026-12-02T10:00:00.000Z", kind: "workout", title: "B", exercises: [{ exerciseId: "bench-press", sets: [
      { id: "2", type: "working", weight: 52.5, reps: 5 },
      { id: "3", type: "working", weight: 55, reps: 5 },
    ] }] }),
  ];
  assert.equal(prCount(sessions), 1);
});

test("suggestNext handles first time, progression, hold, deload, and bodyweight", () => {
  assert.equal(suggestNext([], "back-squat").kind, "start");
  const base: Session[] = [
    mkSession({ id: "s1", date: "2026-12-01T10:00:00.000Z", kind: "workout", title: "A", exercises: [{ exerciseId: "bench-press", sets: [
      { id: "1", type: "working", weight: 60, reps: 12 },
      { id: "2", type: "working", weight: 60, reps: 12 },
    ] }] }),
  ];
  const progress = suggestNext(base, "bench-press");
  assert.equal(progress.kind, "progress");
  assert.equal((progress as any).weight, 62.5);

  const hold = suggestNext([
    mkSession({ id: "s1", date: "2026-12-01T10:00:00.000Z", kind: "workout", title: "A", exercises: [{ exerciseId: "bench-press", sets: [{ id: "1", type: "working", weight: 60, reps: 8 }] }] }),
  ], "bench-press");
  assert.equal(hold.kind, "hold");

  const plateauSessions: Session[] = [0, 1, 2].map((i) => mkSession({
    id: `s${i}`,
    date: `2026-12-0${i + 1}T10:00:00.000Z`,
    kind: "workout",
    title: "A",
    exercises: [{ exerciseId: "bench-press", sets: [{ id: String(i), type: "working", weight: 60, reps: 8 }] }],
  }));
  assert.equal(suggestNext(plateauSessions, "bench-press").kind, "deload");

  const bw = suggestNext([
    mkSession({ id: "s1", date: "2026-12-01T10:00:00.000Z", kind: "workout", title: "A", exercises: [{ exerciseId: "pull-up", sets: [{ id: "1", type: "working", weight: 0, reps: 8 }] }] }),
  ], "pull-up");
  assert.notEqual(bw.kind, "start");
});

test("streak counts rest days and handles duplicates", () => {
  const sessions: Session[] = [
    mkSession({ id: "1", date: new Date(2026, 11, 19, 10, 0, 0).toISOString(), kind: "workout", title: "A" }),
    mkSession({ id: "2", date: new Date(2026, 11, 20, 10, 0, 0).toISOString(), kind: "rest", title: "Rest" }),
    mkSession({ id: "3", date: new Date(2026, 11, 21, 1, 0, 0).toISOString(), kind: "workout", title: "B" }),
    mkSession({ id: "4", date: new Date(2026, 11, 21, 23, 0, 0).toISOString(), kind: "workout", title: "C" }),
  ];
  assert.equal(currentStreak(sessions, new Date(2026, 11, 21, 12, 0, 0)), 3);
  assert.equal(longestStreak(sessions), 3);
});

test("sessionsThisWeek uses local Monday boundary", () => {
  const sessions: Session[] = [
    mkSession({ id: "1", date: new Date(2026, 11, 20, 23, 59, 0).toISOString(), kind: "workout", title: "Sun prev week" }),
    mkSession({ id: "2", date: new Date(2026, 11, 21, 0, 1, 0).toISOString(), kind: "workout", title: "Mon this week" }),
    mkSession({ id: "3", date: new Date(2026, 11, 27, 23, 0, 0).toISOString(), kind: "workout", title: "Sun this week" }),
  ];
  assert.equal(sessionsThisWeek(sessions, new Date(2026, 11, 21, 12, 0, 0)).length, 2);
});

test("generator respects equipment, level, goal, and gives no unsafe fallback", () => {
  const result = generatePlan({ goal: "general", level: "beginner", equipment: ["barbell"], daysPerWeek: 3, minutes: 45 });
  // Should not silently produce advanced/unrelated exercises; may fail with issues.
  if (result.plan) {
    const allIds = result.plan.days.flatMap((d) => d.exerciseIds);
    for (const id of allIds) {
      const ex = alternatives(id, ["barbell"], "beginner", "general"); // just to ensure helper works
      void ex;
    }
    // all IDs must exist in exercise library
    for (const id of allIds) {
      assert.ok(EXERCISES_IDS.has(id));
    }
    // no duplicates
    assert.equal(new Set(allIds).size, allIds.length);
    // every exercise must be beginner and barbell
    for (const id of allIds) {
      const ex = EXERCISES_LIST.find((e) => e.id === id)!;
      assert.equal(ex.equipment, "barbell");
      assert.equal(ex.difficulty, "beginner");
    }
  } else {
    assert.ok(result.issues.length > 0);
    assert.match(result.issues.join(" "), /No plan was saved|no beginner-safe/i);
  }

  const ok = generatePlan({ goal: "muscle", level: "beginner", equipment: ["bodyweight", "dumbbells"], daysPerWeek: 3, minutes: 45 });
  assert.ok(ok.plan);
  for (const day of ok.plan!.days.filter((d) => !d.rest)) {
    assert.ok(day.exerciseIds.length > 0);
    for (const id of day.exerciseIds) {
      const ex = EXERCISES_LIST.find((e) => e.id === id)!;
      assert.ok(["bodyweight", "dumbbells"].includes(ex.equipment));
      assert.equal(ex.difficulty, "beginner");
    }
  }
});

const EXERCISES_LIST = await import("./exercises.ts").then((m) => m.EXERCISES);
const EXERCISES_IDS = new Set(EXERCISES_LIST.map((e: any) => e.id));

test("alternatives respect equipment and difficulty", () => {
  const alts = alternatives("bench-press", ["dumbbells"], "beginner", "general");
  for (const ex of alts) {
    assert.equal(ex.primary, "Chest");
    assert.equal(ex.equipment, "dumbbells");
    assert.equal(ex.difficulty, "beginner");
  }
});

test("backup parse accepts valid legacy backup and rejects invalid", () => {
  const valid = {
    sessions: [],
    measurements: [],
    plan: null,
    settings: { unit: "kg", weeklyGoal: 3, restSeconds: 90 },
    seenBadges: [],
  };
  const ok = parseBackupJson(valid);
  assert.equal(ok.ok, true);

  const versioned = { version: 1, exportedAt: "2026-12-21T00:00:00.000Z", data: valid };
  assert.equal(parseBackupJson(versioned).ok, true);

  assert.equal(parseBackupJson("{not json").ok, false);
  assert.equal(parseBackupJson({ version: 2, data: valid }).ok, false);
  assert.equal(parseBackupJson({ ...valid, sessions: "nope" }).ok, false);
  assert.equal(parseBackupJson({ ...valid, measurements: [{ id: "m1", date: "2026-12-21T00:00:00.000Z", weightKg: -1 }] }).ok, false);
  assert.equal(parseBackupJson({ ...valid, sessions: [{ id: "s1", date: "2026-12-21T00:00:00.000Z", kind: "workout", title: "W", exercises: [{ exerciseId: "not-real", sets: [] }] }] }).ok, false);
});

test("backup parse rejects duplicate IDs", () => {
  const dup = {
    sessions: [
      { id: "s1", date: "2026-12-21T00:00:00.000Z", kind: "rest", title: "Rest", exercises: [] },
      { id: "s1", date: "2026-12-22T00:00:00.000Z", kind: "rest", title: "Rest", exercises: [] },
    ],
    measurements: [],
    plan: null,
    settings: { unit: "kg", weeklyGoal: 3, restSeconds: 90 },
    seenBadges: [],
  };
  const res = parseBackupJson(dup);
  assert.equal(res.ok, false);
});

test("store draft survives update and clear", () => {
  resetStore();
  const entry = emptyEntry("push-up");
  useStore.getState().startDraft({ id: "d1", title: "Push", entries: [entry], startedAt: "2026-12-21T10:00:00.000Z", updatedAt: "2026-12-21T10:00:00.000Z", unit: "kg" });
  assert.equal(useStore.getState().draft?.id, "d1");
  useStore.getState().updateDraft({ title: "Push Day" });
  assert.equal(useStore.getState().draft?.title, "Push Day");
  useStore.getState().clearDraft();
  assert.equal(useStore.getState().draft, null);
});

test("store does not duplicate sessions by id", () => {
  resetStore();
  const s = mkSession({ id: "same", date: "2026-12-21T10:00:00.000Z", kind: "workout", title: "A", exercises: [] });
  useStore.getState().addSession(s);
  useStore.getState().addSession(s);
  assert.equal(useStore.getState().sessions.length, 1);
});

test("earned badges include first workout and weekly goal", () => {
  const data: AppData = {
    sessions: [mkSession({ id: "1", date: new Date(2026, 11, 21, 10, 0, 0).toISOString(), kind: "workout", title: "A", exercises: [{ exerciseId: "push-up", sets: [{ id: "s1", type: "working", weight: 0, reps: 10 }] }] })],
    measurements: [],
    plan: null,
    settings: { unit: "kg", weeklyGoal: 1, restSeconds: 90 },
    seenBadges: [],
  };
  const ids = earnedBadges(data, new Date(2026, 11, 21, 12, 0, 0)).map((b) => b.id);
  assert.ok(ids.includes("first"));
  assert.ok(ids.includes("goal"));
});

test("day key from ISO keeps local calendar day", () => {
  const local = new Date(2026, 11, 21, 0, 30, 0);
  const iso = local.toISOString();
  assert.equal(dayKey(iso), "2026-12-21");
});
