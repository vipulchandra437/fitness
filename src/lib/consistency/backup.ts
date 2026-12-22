import { z } from "zod";
import { EXERCISES } from "./exercises.ts";
import type { AppData } from "./types.ts";

const exerciseIds = new Set(EXERCISES.map((e) => e.id));
const GOALS = ["fat-loss", "muscle", "both", "general"] as const;
const LEVELS = ["beginner", "intermediate", "advanced"] as const;
const EQUIPMENT = ["bodyweight", "dumbbells", "barbell", "machines", "bands"] as const;
const UNITS = ["kg", "lb"] as const;
const SET_TYPES = ["warmup", "working"] as const;

const nonEmptyString = z.string().trim().min(1);
const isoDateString = z.string().refine((v) => !Number.isNaN(new Date(v).getTime()), "Invalid date");
const finiteNumber = z.number().finite();

const setSchema = z.object({
  id: nonEmptyString,
  type: z.enum(SET_TYPES),
  weight: finiteNumber.min(0).max(500),
  reps: z.number().int().min(0).max(100),
  rpe: finiteNumber.min(0).max(10).optional(),
});

const entrySchema = z.object({
  exerciseId: z.string().refine((id) => exerciseIds.has(id), "Unknown exercise id"),
  sets: z.array(setSchema).max(50),
});

const sessionSchema = z.object({
  id: nonEmptyString,
  date: isoDateString,
  kind: z.enum(["workout", "rest"]),
  title: z.string().max(120),
  exercises: z.array(entrySchema).max(50),
  note: z.string().max(1000).optional(),
}).superRefine((s, ctx) => {
  if (s.kind === "rest" && s.exercises.length > 0) {
    ctx.addIssue({ code: "custom", message: "Rest sessions cannot contain exercises" });
  }
});

const measurementSchema = z.object({
  id: nonEmptyString,
  date: isoDateString,
  weightKg: finiteNumber.gt(0).max(500),
  bodyFat: finiteNumber.min(2).max(70).optional(),
});

const planDaySchema = z.object({
  name: nonEmptyString.max(80),
  rest: z.boolean(),
  exerciseIds: z.array(z.string().refine((id) => exerciseIds.has(id), "Unknown exercise id")).max(20),
  cardio: z.string().max(200).optional(),
});

const planSchema = z.object({
  goal: z.enum(GOALS),
  level: z.enum(LEVELS),
  equipment: z.array(z.enum(EQUIPMENT)).min(1).max(10),
  daysPerWeek: z.number().int().min(1).max(7),
  minutes: z.number().int().min(10).max(180),
  days: z.array(planDaySchema).min(1).max(14),
});

const settingsSchema = z.object({
  unit: z.enum(UNITS),
  weeklyGoal: z.number().int().min(1).max(7),
  restSeconds: z.number().int().min(15).max(300),
});

const dataSchema = z.object({
  sessions: z.array(sessionSchema).max(5000),
  measurements: z.array(measurementSchema).max(5000),
  plan: planSchema.nullable(),
  settings: settingsSchema,
  seenBadges: z.array(z.string().max(100)).max(200),
});

const v1EnvelopeSchema = z.object({
  version: z.literal(1),
  exportedAt: isoDateString.optional(),
  data: dataSchema,
});

export type BackupParseResult =
  | { ok: true; data: AppData; version: number }
  | { ok: false; error: string };

function uniqueIds(items: { id: string }[], label: string) {
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.id)) return `Duplicate ${label} id: ${item.id}`;
    seen.add(item.id);
  }
  return null;
}

function normalizeLegacy(input: unknown): unknown {
  if (!input || typeof input !== "object" || Array.isArray(input)) return input;
  const obj = input as Record<string, unknown>;
  // Versioned envelope
  if ("version" in obj) return obj;
  // Original unversioned backup shape
  if ("sessions" in obj || "measurements" in obj || "plan" in obj || "settings" in obj) {
    return { version: 1, data: obj };
  }
  return obj;
}

export function parseBackupJson(input: unknown): BackupParseResult {
  const normalized = normalizeLegacy(input);
  if (!normalized || typeof normalized !== "object" || Array.isArray(normalized)) {
    return { ok: false, error: "That file is not a Consistency backup." };
  }
  const obj = normalized as Record<string, unknown>;
  const version = obj.version;
  if (version !== 1) {
    return { ok: false, error: `Unsupported backup version${version == null ? "" : `: ${String(version)}`}.` };
  }

  const parsed = v1EnvelopeSchema.safeParse(normalized);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    const path = first?.path?.length ? `${first.path.join(".")}: ` : "";
    return { ok: false, error: `Invalid backup: ${path}${first?.message ?? "unknown error"}.` };
  }

  const data = parsed.data.data;

  const dupSession = uniqueIds(data.sessions, "session");
  if (dupSession) return { ok: false, error: dupSession };
  const dupMeasurement = uniqueIds(data.measurements, "measurement");
  if (dupMeasurement) return { ok: false, error: dupMeasurement };

  // Extra semantic checks
  for (const s of data.sessions) {
    const ids = new Set<string>();
    for (const ex of s.exercises) {
      for (const set of ex.sets) {
        if (ids.has(set.id)) return { ok: false, error: `Duplicate set id in session ${s.id}.` };
        ids.add(set.id);
      }
    }
  }

  return { ok: true, version: 1, data: data as AppData };
}

