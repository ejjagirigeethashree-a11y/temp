"""Pydantic schemas for Silver Assist AI REST API and WebSocket payloads."""

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class SensorEventCreate(BaseModel):
    sensor_id: str = Field(..., min_length=1)
    event_type: str = Field(..., min_length=1)
    room_id: str = Field(..., min_length=1)
    resident_id: str = Field(default="res_1")
    value: float = Field(default=1.0)
    confidence: float = Field(default=0.85, ge=0.0, le=1.0)
    metadata: Dict[str, Any] = Field(default_factory=dict)


class NavigationRequest(BaseModel):
    start_room: str = Field(..., min_length=1)
    goal_room: str = Field(..., min_length=1)
    algorithm: str = Field(default="astar", pattern="^(ucs|astar)$")
    avoid_obstacles: bool = Field(default=True)


class CSPTaskItem(BaseModel):
    task_id: str
    title: str
    priority: int = Field(default=2, ge=1, le=5)
    required_skill: str = Field(default="general")
    duration_slots: int = Field(default=1, ge=1, le=4)
    allowed_slots: List[int] = Field(default_factory=lambda: [0, 1, 2, 3, 4, 5])
    resident_id: str = Field(default="res_1")
    room_id: str = Field(default="living_room")


class CSPCaregiverItem(BaseModel):
    caregiver_id: str
    name: str
    skills: List[str]
    available_slots: List[int]
    max_tasks: int = Field(default=4, ge=1, le=10)


class CSPScheduleRequest(BaseModel):
    tasks: Optional[List[CSPTaskItem]] = None
    caregivers: Optional[List[CSPCaregiverItem]] = None


class InferenceRequest(BaseModel):
    facts: List[str] = Field(default_factory=list)


class PlanningRequest(BaseModel):
    initial_facts: List[str] = Field(default_factory=list)
    goal_facts: List[str] = Field(default_factory=list)


class BayesianRequest(BaseModel):
    evidence: Dict[str, bool] = Field(default_factory=dict)


class PriorityPredictionRequest(BaseModel):
    inactivity_minutes: float = Field(..., ge=0.0, le=1440.0)
    sensor_anomaly_score: float = Field(..., ge=0.0, le=1.0)
    routine_missed: int = Field(..., ge=0, le=1)
    bayesian_posterior: float = Field(..., ge=0.0, le=1.0)
    nighttime: int = Field(..., ge=0, le=1)
    caregiver_distance_m: float = Field(..., ge=0.0, le=50.0)


class ReminderCreate(BaseModel):
    resident_id: str = Field(default="res_1")
    title: str = Field(..., min_length=1)
    category: str = Field(default="routine")
    scheduled_time: str = Field(..., min_length=1)
    room_id: str = Field(default="living_room")
    recurrence: str = Field(default="daily")
    notes: str = Field(default="")


class ReminderUpdate(BaseModel):
    completed: Optional[bool] = None
    scheduled_time: Optional[str] = None
    notes: Optional[str] = None


class TaskCreate(BaseModel):
    title: str = Field(..., min_length=1)
    resident_id: str = Field(default="res_1")
    room_id: str = Field(default="living_room")
    required_skill: str = Field(default="general")
    priority_label: str = Field(default="medium")
    priority_score: int = Field(default=2, ge=1, le=5)
    scheduled_slot: Optional[int] = Field(default=None, ge=0, le=12)
    caregiver_id: Optional[str] = None
    reason: str = Field(default="Manual task creation")


class TaskStatusUpdate(BaseModel):
    status: str = Field(..., pattern="^(pending|assigned|in_progress|completed|cancelled)$")
    caregiver_id: Optional[str] = None


class SimulationScenarioRequest(BaseModel):
    scenario_id: str = Field(default="living_room_inactivity")
    resident_id: str = Field(default="res_1")


class SimulationControlRequest(BaseModel):
    action: str = Field(..., pattern="^(start|pause|reset|step)$")
    speed: Optional[float] = Field(default=None, ge=0.25, le=4.0)


class KnowledgeFactAdd(BaseModel):
    subject: str = Field(..., min_length=1)
    predicate: str = Field(..., min_length=1)
    object: str = Field(..., min_length=1)
    source: str = Field(default="manual")
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)
