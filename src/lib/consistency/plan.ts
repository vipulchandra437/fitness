import { EXERCISES, exerciseById } from "./exercises.ts";
import type { Equipment, Exercise, Goal, Level, Plan, PlanDay } from "./types.ts";

const SPLITS: Record<number, { name: string; muscles: string[] }[]> = {
  3: [
    { name: "Legs", muscles: ["Quads", "Hamstrings", "Glutes", "Calves"] },
    { name: "Push", muscles: ["Chest", "Shoulders", "Triceps"] },
    { name: "Pull", muscles: ["Back", "Biceps", "Core"] },
  ],
  4: [
    { name: "Lower A", muscles: ["Quads", "Glutes", "Calves"] },
    { name: "Push", muscles: ["Chest", "Shoulders", "Triceps"] },
    { name: "Lower B", muscles: ["Hamstrings", "Glutes", "Core"] },
    { name: "Pull", muscles: ["Back", "Biceps"] },
  ],
  5: [
    { name: "Legs", muscles: ["Quads", "Glutes"] },
    { name: "Push", muscles: ["Chest", "Triceps"] },
    { name: "Pull", muscles: ["Back", "Biceps"] },
    { name: "Shoulders & Core", muscles: ["Shoulders", "Core"] },
    { name: "Posterior Chain", muscles: ["Hamstrings", "Glutes", "Calves"] },
  ],
  6: [
    { name: "Quads", muscles: ["Quads"] },
    { name: "Chest", muscles: ["Chest"] },
    { name: "Back", muscles: ["Back"] },
    { name: "Shoulders", muscles: ["Shoulders"] },
    { name: "Hamstrings & Glutes", muscles: ["Hamstrings", "Glutes"] },
    { name: "Arms & Core", muscles: ["Biceps", "Triceps", "Core"] },
  ],
};

const RANK: Record<Level, number> = { beginner: 0, intermediate: 1, advanced: 2 };

function allowsLevel(ex: Exercise, level: Level) {
  return RANK[ex.difficulty] <= RANK[level];
}

function matchesGoal(ex: Exercise, goal: Goal) {
  if (goal === "general" || goal === "both") return true;
  return ex.goals.includes(goal) || ex.goals.includes("general") || ex.goals.includes("both");
}

function targetsMuscles(ex: Exercise, muscles: Set<string>) {
  return muscles.has(ex.primary) || ex.secondary.some((m) => muscles.has(m));
}

function expandMuscles(muscles: string[]) {
  return new Set(muscles.flatMap((m) => (m === "Arms" ? ["Biceps", "Triceps"] : [m])));
}

function scoreExercise(ex: Exercise, muscles: Set<string>, goal: Goal) {
  let score = 0;
  if (muscles.has(ex.primary)) score += 4;
  score += ex.secondary.filter((m) => muscles.has(m)).length;
  if (goal !== "general" && goal !== "both") {
    if (ex.goals.includes(goal)) score += 2;
    else if (ex.goals.includes("both")) score += 1;
  }
  // Prefer simpler, compound-friendly picks by keeping stable order; no randomness.
  return score;
}

export type PlanBuildResult = { plan: Plan | null; issues: string[] };

export function generatePlan(input: {
  goal: Goal;
  level: Level;
  equipment: Equipment[];
  daysPerWeek: number;
  minutes: number;
}): PlanBuildResult {
  const issues: string[] = [];
  const daysCount = Math.min(6, Math.max(3, Math.round(input.daysPerWeek)));
  const split = SPLITS[daysCount];
  const perDay = input.minutes <= 30 ? 4 : input.minutes <= 45 ? 5 : input.minutes <= 60 ? 6 : 7;
  const cardio = input.goal === "fat-loss" || input.goal === "both";
  const equipment = [...new Set(input.equipment)];

  if (equipment.length === 0) {
    return { plan: null, issues: ["Pick at least one kind of equipment."] };
  }

  const allowed = EXERCISES.filter(
    (e) => equipment.includes(e.equipment) && allowsLevel(e, input.level) && matchesGoal(e, input.goal),
  );

  const used = new Set<string>();
  const days: PlanDay[] = [];

  for (const slot of split) {
    const muscles = expandMuscles(slot.muscles);
    const candidates = allowed
      .filter((e) => targetsMuscles(e, muscles))
      .sort((a, b) => scoreExercise(b, muscles, input.goal) - scoreExercise(a, muscles, input.goal) || a.name.localeCompare(b.name));

    const picked: string[] = [];
    // First pass: primary muscle match, no duplicates.
    for (const ex of candidates) {
      if (picked.length >= perDay) break;
      if (used.has(ex.id)) continue;
      if (!muscles.has(ex.primary) && picked.length > 0) continue;
      picked.push(ex.id);
      used.add(ex.id);
    }
    // Second pass: allow secondary matches if still short.
    for (const ex of candidates) {
      if (picked.length >= perDay) break;
      if (used.has(ex.id) || picked.includes(ex.id)) continue;
      picked.push(ex.id);
      used.add(ex.id);
    }

    if (picked.length === 0) {
      issues.push(
        `${slot.name}: no ${input.level}-safe ${input.goal} exercises match ${[...muscles].join(", ")} with ${equipment.join(", ")}.`,
      );
      continue;
    }
    if (picked.length < Math.min(3, perDay)) {
      issues.push(`${slot.name}: only ${picked.length} matching exercise${picked.length === 1 ? "" : "s"} found. Add equipment or change schedule.`);
    }

    days.push({
      name: slot.name,
      rest: false,
      exerciseIds: picked,
      cardio: cardio ? "8–12 min easy cardio finisher — walk, bike, or row." : undefined,
    });
  }

  if (issues.some((i) => i.includes("no ") && i.includes("exercises match"))) {
    return {
      plan: null,
      issues: [
        ...issues,
        "No plan was saved. Try adding equipment, choosing a different goal, or reducing training days.",
      ],
    };
  }

  days.push({ name: "Rest", rest: true, exerciseIds: [] });
  return {
    plan: { ...input, equipment, daysPerWeek: daysCount, days },
    issues,
  };
}

export function alternatives(exerciseId: string, equipment: Equipment[], level?: Level, goal?: Goal) {
  const current = exerciseById(exerciseId);
  if (!current) return [];
  return EXERCISES.filter((e) => {
    if (e.id === exerciseId) return false;
    if (e.primary !== current.primary) return false;
    if (equipment.length > 0 && !equipment.includes(e.equipment)) return false;
    if (level && !allowsLevel(e, level)) return false;
    if (goal && !matchesGoal(e, goal)) return false;
    return true;
  }).slice(0, 8);
}

