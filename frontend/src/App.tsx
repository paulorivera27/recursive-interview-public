import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type {
  Exercise,
  Workout,
  WorkoutCreate,
  WorkoutItem,
  FitflowGenerateResponse,
} from "./types";
import * as api from "./api";

type ExerciseType = "strength" | "cardio" | "mobility";
type FfStep = "closed" | "equipment" | "focus" | "generating" | "result";

function getExerciseById(
  exercises: Exercise[],
  id: number,
): Exercise | undefined {
  return exercises.find((e) => e.id === id);
}

export default function App() {
  // Catalog
  const [allExercises, setAllExercises] = useState<Exercise[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [workouts, setWorkouts] = useState<Workout[]>([]);

  // Filters
  const [q, setQ] = useState("");
  const [muscleGroup, setMuscleGroup] = useState("");
  const [exType, setExType] = useState<ExerciseType | "">("");

  // Builder
  const [workoutName, setWorkoutName] = useState("");
  const [items, setItems] = useState<WorkoutItem[]>([]);

  // UI
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>("");

  // FitFlow wizard
  const [ffStep, setFfStep] = useState<FfStep>("closed");
  const [ffEquipment, setFfEquipment] = useState<string[]>([]);
  const [ffFocusArea, setFfFocusArea] = useState("");
  const [ffResult, setFfResult] = useState<FitflowGenerateResponse | null>(
    null,
  );
  const [ffError, setFfError] = useState("");

  // Distinct filter options from the full catalog
  const muscleGroups = useMemo(() => {
    const set = new Set(allExercises.map((e) => e.muscle_group));
    return Array.from(set).sort();
  }, [allExercises]);

  // (initial data now loaded via react-query)
  const {
    data: initData,
    isLoading: initLoading,
    error: initError,
  } = useQuery<{ exercises: Exercise[]; workouts: Workout[] }, Error>({
    queryKey: ["initial"],
    queryFn: api.getInitialData,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    staleTime: Infinity,
    retry: 0, // ensure only one attempt for initial load per requirement
  });

  React.useEffect(() => {
    if (initData) {
      setAllExercises(initData.exercises);
      setExercises(initData.exercises);
      setWorkouts(initData.workouts);
    }
  }, [initData]);

  React.useEffect(() => {
    if (initError) {
      setError((initError as any)?.message ?? String(initError));
    }
  }, [initError]);

  const busy = loading || initLoading;

  async function runSearch() {
    try {
      setLoading(true);
      setError("");
      const list = await api.getExercises({
        q: q || undefined,
        muscle_group: muscleGroup || undefined,
        type: exType || undefined,
      });
      setExercises(list);
    } catch (e: any) {
      setError(e?.message ?? String(e));
    } finally {
      setLoading(false);
    }
  }

  function addExercise(ex: Exercise) {
    const defaultItem: WorkoutItem =
      ex.type === "strength"
        ? { exercise_id: ex.id, sets: 3, reps: 10 }
        : { exercise_id: ex.id, duration_seconds: 300 };
    setItems((prev) => [...prev, defaultItem]);
  }

  function removeItem(idx: number) {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  }

  function updateItemNumber<K extends keyof WorkoutItem>(
    idx: number,
    key: K,
    value: string,
  ) {
    setItems((prev) => {
      const next = [...prev];
      const n = value.trim() === "" ? undefined : Number(value);
      // @ts-ignore - allow numeric field update by key; values are number | undefined
      next[idx][key] = Number.isFinite(n) ? (n as any) : undefined;
      return next;
    });
  }

  function updateItemText(idx: number, value: string) {
    setItems((prev) => {
      const next = [...prev];
      next[idx].notes = value;
      return next;
    });
  }

  async function saveWorkout() {
    try {
      setLoading(true);
      setError("");

      if (!workoutName.trim()) {
        throw new Error("Please provide a workout name.");
      }
      if (items.length === 0) {
        throw new Error("Add at least one exercise to the workout.");
      }

      // Validate each item to mirror server rules
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const ex = getExerciseById(allExercises, it.exercise_id);
        if (!ex)
          throw new Error(
            `Item ${i + 1}: Exercise not found (id=${it.exercise_id})`,
          );
        const hasSetsReps = it.sets !== undefined && it.reps !== undefined;
        const hasDuration = it.duration_seconds !== undefined;
        if (!hasSetsReps && !hasDuration) {
          throw new Error(
            `Item ${i + 1}: Provide sets & reps for strength or duration_seconds for cardio/mobility`,
          );
        }
      }

      const payload: WorkoutCreate = {
        name: workoutName.trim(),
        items,
      };
      await api.createWorkout(payload);

      // Refresh workouts, reset builder
      const w = await api.getWorkouts();
      setWorkouts(w);
      setWorkoutName("");
      setItems([]);
    } catch (e: any) {
      setError(e?.message ?? String(e));
    } finally {
      setLoading(false);
    }
  }

  async function deleteWorkout(id: number) {
    try {
      setLoading(true);
      setError("");
      await api.deleteWorkout(id);
      const w = await api.getWorkouts();
      setWorkouts(w);
    } catch (e: any) {
      setError(e?.message ?? String(e));
    } finally {
      setLoading(false);
    }
  }

  const EQUIPMENT_OPTIONS = [
    "No Equipment",
    "Dumbbells",
    "Kettlebell",
    "Full Gym",
    "Resistance Band",
    "Pull-up Bar",
  ];
  const FOCUS_AREAS = [
    "Full Body",
    "Upper Body",
    "Lower Body",
    "Core & Balance",
    "Cardio",
  ];

  function toggleEquipment(opt: string) {
    setFfEquipment((prev) =>
      prev.includes(opt) ? prev.filter((e) => e !== opt) : [...prev, opt],
    );
  }

  function resetFitflow() {
    setFfStep("closed");
    setFfEquipment([]);
    setFfFocusArea("");
    setFfResult(null);
    setFfError("");
  }

  async function runGenerate() {
    try {
      setFfStep("generating");
      setFfError("");
      const result = await api.generateFitflow({
        equipment_list: ffEquipment,
        focus_area: ffFocusArea,
      });
      setFfResult(result);
      setFfStep("result");
    } catch (e: any) {
      setFfError(e?.message ?? String(e));
      setFfStep("focus");
    }
  }

  return (
    <div className="app">
      <header className="header">
        <h1>FitFlow Workout Builder</h1>
        <div className="status">
          {busy && <span className="badge">Loading...</span>}
          {error && <span className="error">{error}</span>}
        </div>
      </header>

      <section className="fitflow-entry">
        <button className="fitflow-card" onClick={() => setFfStep("equipment")}>
          <span className="fitflow-card-icon">⚡</span>
          <div className="fitflow-card-text">
            <div className="fitflow-card-title">Generate 60-Min AI Workout</div>
            <div className="fitflow-card-sub">
              5 min warm-up · 50 min main set · 5 min cool-down
            </div>
          </div>
          <span className="btn primary">Start →</span>
        </button>
      </section>

      <main className="content">
        <section className="panel left">
          <h2>Exercises</h2>

          <div className="filters">
            <input
              className="input"
              placeholder="Search by name..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <select
              className="input"
              value={muscleGroup}
              onChange={(e) => setMuscleGroup(e.target.value)}
            >
              <option value="">All muscle groups</option>
              {muscleGroups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
            <select
              className="input"
              value={exType}
              onChange={(e) => setExType(e.target.value as ExerciseType | "")}
            >
              <option value="">All types</option>
              <option value="strength">Strength</option>
              <option value="cardio">Cardio</option>
              <option value="mobility">Mobility</option>
            </select>
            <button className="btn" onClick={runSearch}>
              Search
            </button>
          </div>

          <ul className="list">
            {exercises.map((ex) => (
              <li key={ex.id} className="list-item">
                <div>
                  <div className="title">{ex.name}</div>
                  <div className="sub">
                    {ex.muscle_group} • {ex.type}
                    {ex.equipment ? ` • ${ex.equipment}` : ""}
                  </div>
                </div>
                <button className="btn" onClick={() => addExercise(ex)}>
                  Add
                </button>
              </li>
            ))}
            {exercises.length === 0 && (
              <div className="muted">No exercises found.</div>
            )}
          </ul>
        </section>

        <section className="panel right">
          <h2>Build Workout</h2>
          <div className="builder">
            <input
              className="input"
              placeholder="Workout name (e.g., Push Day)"
              value={workoutName}
              onChange={(e) => setWorkoutName(e.target.value)}
            />

            <div className="builder-items">
              {items.map((it, idx) => {
                const ex = getExerciseById(allExercises, it.exercise_id);
                const type = (ex?.type || "strength") as ExerciseType;
                return (
                  <div key={idx} className="builder-item">
                    <div className="builder-head">
                      <div className="title">
                        {ex?.name ?? `Exercise #${it.exercise_id}`}
                      </div>
                      <button
                        className="btn btn-danger"
                        onClick={() => removeItem(idx)}
                      >
                        Remove
                      </button>
                    </div>

                    {type === "strength" ? (
                      <div className="row">
                        <label className="label">
                          Sets
                          <input
                            className="input small"
                            type="number"
                            min={1}
                            value={it.sets ?? ""}
                            onChange={(e) =>
                              updateItemNumber(idx, "sets", e.target.value)
                            }
                          />
                        </label>
                        <label className="label">
                          Reps
                          <input
                            className="input small"
                            type="number"
                            min={1}
                            value={it.reps ?? ""}
                            onChange={(e) =>
                              updateItemNumber(idx, "reps", e.target.value)
                            }
                          />
                        </label>
                      </div>
                    ) : (
                      <div className="row">
                        <label className="label">
                          Duration (seconds)
                          <input
                            className="input small"
                            type="number"
                            min={1}
                            value={it.duration_seconds ?? ""}
                            onChange={(e) =>
                              updateItemNumber(
                                idx,
                                "duration_seconds",
                                e.target.value,
                              )
                            }
                          />
                        </label>
                      </div>
                    )}

                    <label className="label">
                      Notes
                      <textarea
                        className="input"
                        rows={2}
                        placeholder="Optional notes..."
                        value={it.notes ?? ""}
                        onChange={(e) => updateItemText(idx, e.target.value)}
                      />
                    </label>
                  </div>
                );
              })}
              {items.length === 0 && (
                <div className="muted">
                  No items yet. Add exercises from the list.
                </div>
              )}
            </div>

            <button
              className="btn primary"
              onClick={saveWorkout}
              disabled={items.length === 0}
            >
              Save Workout
            </button>
          </div>

          <div className="saved">
            <h3>Saved Workouts</h3>
            <ul className="list">
              {workouts.map((w) => (
                <li key={w.id} className="list-item">
                  <div>
                    <div className="title">{w.name}</div>
                    <div className="sub">{w.items.length} items</div>
                  </div>
                  <button
                    className="btn btn-danger"
                    onClick={() => deleteWorkout(w.id)}
                  >
                    Delete
                  </button>
                </li>
              ))}
              {workouts.length === 0 && (
                <div className="muted">No saved workouts.</div>
              )}
            </ul>
          </div>
        </section>
      </main>
      <footer className="footer">Backend API at /api • React + Vite</footer>

      {ffStep !== "closed" && (
        <div
          className="fitflow-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) resetFitflow();
          }}
        >
          <div className="fitflow-modal">
            {ffStep === "equipment" && (
              <div className="fitflow-step">
                <h2>What equipment do you have?</h2>
                <p className="fitflow-hint">Select all that apply</p>
                <div className="chip-group">
                  {EQUIPMENT_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      className={`chip${ffEquipment.includes(opt) ? " selected" : ""}`}
                      onClick={() => toggleEquipment(opt)}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
                <div className="fitflow-actions">
                  <button className="btn" onClick={resetFitflow}>
                    Cancel
                  </button>
                  <button
                    className="btn primary"
                    disabled={ffEquipment.length === 0}
                    onClick={() => setFfStep("focus")}
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}

            {ffStep === "focus" && (
              <div className="fitflow-step">
                <h2>What's your focus today?</h2>
                <p className="fitflow-hint">Pick one</p>
                <div className="chip-group">
                  {FOCUS_AREAS.map((area) => (
                    <button
                      key={area}
                      className={`chip${ffFocusArea === area ? " selected" : ""}`}
                      onClick={() => setFfFocusArea(area)}
                    >
                      {area}
                    </button>
                  ))}
                </div>
                <div className="fitflow-actions">
                  <button
                    className="btn"
                    onClick={() => setFfStep("equipment")}
                  >
                    ← Back
                  </button>
                  <button
                    className="btn primary"
                    disabled={!ffFocusArea}
                    onClick={runGenerate}
                  >
                    Generate Workout
                  </button>
                </div>
              </div>
            )}

            {ffStep === "generating" && (
              <div className="fitflow-step fitflow-loading">
                <div className="fitflow-spinner" />
                <p>Building your 60-min workout…</p>
              </div>
            )}

            {ffStep === "result" && ffResult && (
              <div className="fitflow-step fitflow-result">
                <div className="fitflow-result-header">
                  <h2>{ffResult.name}</h2>
                  <button className="btn" onClick={resetFitflow}>
                    ✕ Close
                  </button>
                </div>
                {ffError && <div className="error">{ffError}</div>}
                {(["warm_up", "main_set", "cool_down"] as const).map((key) => {
                  const section = ffResult[key];
                  return (
                    <div key={key} className="fitflow-section">
                      <div className="fitflow-section-header">
                        <span className="fitflow-section-label">
                          {section.label}
                        </span>
                        <span className="fitflow-section-time">
                          {section.duration_minutes} min
                        </span>
                      </div>
                      <div className="fitflow-exercises">
                        {section.exercises.map((ex, i) => (
                          <div key={i} className="fitflow-exercise-card">
                            <div className="fitflow-ex-name">{ex.name}</div>
                            <div className="fitflow-ex-meta">
                              {ex.sets && ex.reps
                                ? `${ex.sets} × ${ex.reps} reps`
                                : ex.duration_seconds
                                  ? `${ex.duration_seconds}s`
                                  : "—"}
                              {" · "}
                              {ex.muscle_group}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
