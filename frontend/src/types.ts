export type Exercise = {
  id: number;
  name: string;
  muscle_group: string;
  equipment?: string | null;
  // backend uses: "strength" | "cardio" | "mobility"
  type: string;
};

export type WorkoutItem = {
  exercise_id: number;
  sets?: number;
  reps?: number;
  duration_seconds?: number;
  notes?: string;
};

export type Workout = {
  id: number;
  name: string;
  items: WorkoutItem[];
};

export type WorkoutCreate = {
  name: string;
  items: WorkoutItem[];
};

// FitFlow Generator types
export type FitflowExerciseItem = {
  exercise_id: number;
  name: string;
  sets?: number | null;
  reps?: number | null;
  duration_seconds?: number | null;
  notes?: string | null;
  muscle_group: string;
  equipment?: string | null;
};

export type FitflowSection = {
  label: string;
  duration_minutes: number;
  exercises: FitflowExerciseItem[];
};

export type FitflowGenerateRequest = {
  equipment_list: string[];
  focus_area: string;
};

export type FitflowGenerateResponse = {
  workout_session_id: string;
  name: string;
  warm_up: FitflowSection;
  main_set: FitflowSection;
  cool_down: FitflowSection;
};
