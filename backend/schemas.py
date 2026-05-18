from typing import List, Optional
from pydantic import BaseModel, Field


# Domain models
class Exercise(BaseModel):
    id: int
    name: str
    muscle_group: str
    equipment: Optional[str] = None
    type: str = "strength"  # strength | cardio | mobility


class WorkoutItem(BaseModel):
    exercise_id: int
    sets: Optional[int] = Field(default=None, ge=1)
    reps: Optional[int] = Field(default=None, ge=1)
    duration_seconds: Optional[int] = Field(default=None, ge=1)
    notes: Optional[str] = Field(default=None, max_length=500)


class Workout(BaseModel):
    id: int
    name: str
    items: List[WorkoutItem]


class WorkoutCreate(BaseModel):
    name: str = Field(max_length=200)
    items: List[WorkoutItem]


# AI Types
class ChatMessage(BaseModel):
    role: str = Field(max_length=50)
    content: str = Field(max_length=8000)


class ChatRequest(BaseModel):
    prompt: Optional[str] = Field(default=None, max_length=8000)
    messages: Optional[List[ChatMessage]] = Field(default=None, max_length=50)
    model: Optional[str] = Field(default=None, max_length=100)
    temperature: Optional[float] = 0.7


class ChatResult(BaseModel):
    reply: str
    model: str

# -------------------------
# AI Workout Planning (structured outputs)
# -------------------------
class RawTargetMuscleGroups(BaseModel):
    primary: list[str] = []
    secondary: list[str] = []


class RawExercise(BaseModel):
    exercise_id: int
    name: str
    equipment_type: Optional[str] = None
    target_muscle_groups: RawTargetMuscleGroups
    utility: Optional[str] = None


class AIWorkoutItemSuggestion(BaseModel):
    exercise: RawExercise
    prescription: WorkoutItem  # sets/reps for strength OR duration_seconds for cardio/mobility


class AIWorkoutPlan(BaseModel):
    name: str
    items: list[AIWorkoutItemSuggestion]

# Multi-day program
class AIWorkoutDay(BaseModel):
    name: str
    items: list[AIWorkoutItemSuggestion]

class AIWorkoutProgram(BaseModel):
    name: str
    days: list[AIWorkoutDay]
    suggestions: Optional[list[AIWorkoutItemSuggestion]] = None


# -------------------------
# FitFlow Generator (SWIFT-004/005/006)
# -------------------------
class FitflowExerciseItem(BaseModel):
    exercise_id: int
    name: str
    sets: Optional[int] = None
    reps: Optional[int] = None
    duration_seconds: Optional[int] = None
    notes: Optional[str] = None
    muscle_group: str
    equipment: Optional[str] = None


class FitflowSection(BaseModel):
    label: str           # "Warm-Up" | "Main Set" | "Cool-Down"
    duration_minutes: int
    exercises: List[FitflowExerciseItem]


class FitflowGenerateRequest(BaseModel):
    equipment_list: List[str] = Field(max_length=10)
    focus_area: str = Field(max_length=50)
    model: Optional[str] = Field(default=None, max_length=100)


class FitflowGenerateResponse(BaseModel):
    workout_session_id: str
    name: str
    warm_up: FitflowSection
    main_set: FitflowSection
    cool_down: FitflowSection
