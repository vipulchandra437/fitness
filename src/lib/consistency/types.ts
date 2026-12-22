export type Goal = "fat-loss" | "muscle" | "both" | "general";
export type Level = "beginner" | "intermediate" | "advanced";
export type Equipment = "bodyweight" | "dumbbells" | "barbell" | "machines" | "bands";
export type Unit = "kg" | "lb";

export type Exercise = {
  id: string;
  name: string;
  primary: string;
  secondary: string[];
  equipment: Equipment;
  difficulty: Level;
  goals: Goal[];
  cue: string;
};

export type SetType = "warmup" | "working";

export type SetEntry = {
  id: string;
  type: SetType;
  weight: number; // kg for stored sessions; display unit while drafting
  reps: number;
  rpe?: number;
};

export type ExerciseEntry = {
  exerciseId: string;
  sets: SetEntry[];
};

export type Session = {
  id: string;
  date: string;
  kind: "workout" | "rest";
  title: string;
  exercises: ExerciseEntry[];
  note?: string;
};

export type Measurement = {
  id: string;
  date: string;
  weightKg: number;
  bodyFat?: number;
};

export type PlanDay = {
  name: string;
  rest: boolean;
  exerciseIds: string[];
  cardio?: string;
};

export type Plan = {
  goal: Goal;
  level: Level;
  equipment: Equipment[];
  daysPerWeek: number;
  minutes: number;
  days: PlanDay[];
};

export type Settings = {
  unit: Unit;
  weeklyGoal: number;
  restSeconds: number;
};

export type WorkoutDraft = {
  id: string;
  title: string;
  cardio?: string;
  entries: ExerciseEntry[];
  startedAt: string;
  updatedAt: string;
  // Rest timer end timestamp (ms since epoch). Remaining is derived from this.
  restEndAt?: number;
  // Unit the draft weights were entered in, so preference changes don't corrupt values.
  unit: Unit;
};

export type AppData = {
  sessions: Session[];
  measurements: Measurement[];
  plan: Plan | null;
  settings: Settings;
  seenBadges: string[];
};
