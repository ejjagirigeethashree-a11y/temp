"""Live Smart Home Simulation Manager and End-to-End Scenario Orchestrator."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from . import database as db
from .ai.decision_tree_ml import TaskPriorityModel
from .ai.intelligent_agent import SilverAssistAgent
from .ai.knowledge_base import KnowledgeBase
from .config import DB_PATH


SCENARIOS: Dict[str, Dict[str, Any]] = {
    "living_room_inactivity": {
        "scenario_id": "living_room_inactivity",
        "title": "Extended Living Room Inactivity",
        "description": "Simulates 58 minutes of daytime motion absence in the living room for Eleanor Vance.",
        "sensor_id": "sens_motion_lr",
        "event_type": "prolonged_inactivity",
        "room_id": "living_room",
        "value": 58.0,
        "confidence": 0.91,
        "metadata": {
            "inactivity_minutes": 58,
            "sensor_anomaly_score": 0.79,
            "routine_missed": 1,
            "nighttime": 0,
        },
    },
    "kitchen_stove_warmth": {
        "scenario_id": "kitchen_stove_warmth",
        "title": "Unattended Kitchen Stove Warmth",
        "description": "Simulates elevated stove-area thermal reading while kitchen motion stays absent.",
        "sensor_id": "sens_temp_kt",
        "event_type": "kitchen_heat",
        "room_id": "kitchen",
        "value": 64.5,
        "confidence": 0.93,
        "metadata": {
            "inactivity_minutes": 20,
            "sensor_anomaly_score": 0.89,
            "routine_missed": 0,
            "nighttime": 0,
        },
    },
    "night_hallway_wandering": {
        "scenario_id": "night_hallway_wandering",
        "title": "Nighttime Hallway Movement",
        "description": "Simulates overnight bed exit and corridor motion requiring gentle smart-light guidance.",
        "sensor_id": "sens_motion_hw",
        "event_type": "hallway_night_motion",
        "room_id": "hallway",
        "value": 1.0,
        "confidence": 0.87,
        "metadata": {
            "inactivity_minutes": 15,
            "sensor_anomaly_score": 0.68,
            "routine_missed": 0,
            "nighttime": 1,
        },
    },
    "bathroom_extended_visit": {
        "scenario_id": "bathroom_extended_visit",
        "title": "Extended Bathroom Visit",
        "description": "Simulates a closed bathroom door lasting longer than the resident's routine baseline.",
        "sensor_id": "sens_door_bt",
        "event_type": "bathroom_extended",
        "room_id": "bathroom",
        "value": 34.0,
        "confidence": 0.88,
        "metadata": {
            "inactivity_minutes": 34,
            "sensor_anomaly_score": 0.82,
            "routine_missed": 0,
            "nighttime": 0,
        },
    },
    "hydration_reminder": {
        "scenario_id": "hydration_reminder",
        "title": "Prolonged Seating & Hydration Prompt",
        "description": "Simulates extended armchair pressure coinciding with an afternoon hydration interval.",
        "sensor_id": "sens_chair_lr",
        "event_type": "chair_prolonged",
        "room_id": "living_room",
        "value": 46.0,
        "confidence": 0.90,
        "metadata": {
            "inactivity_minutes": 46,
            "sensor_anomaly_score": 0.54,
            "routine_missed": 1,
            "nighttime": 0,
        },
    },
}


class SimulationManager:
    """Manages live smart-home simulation state, active routes, and AI agent runs."""

    def __init__(self, db_path: Path = DB_PATH) -> None:
        self.db_path = db_path
        self.kb = KnowledgeBase()
        self.priority_model = TaskPriorityModel()
        self.agent = SilverAssistAgent(self.kb, self.priority_model)
        self.running: bool = False
        self.speed: float = 1.0
        self.tick_count: int = 0
        self.last_decision: Optional[Dict[str, Any]] = None
        self.active_route: Optional[Dict[str, Any]] = None
        self.last_updated: str = datetime.now(timezone.utc).isoformat()

    def get_scenarios(self) -> List[Dict[str, Any]]:
        return list(SCENARIOS.values())

    def get_state(self) -> Dict[str, Any]:
        return {
            "running": self.running,
            "speed": self.speed,
            "tick_count": self.tick_count,
            "last_updated": self.last_updated,
            "kb_snapshot": self.kb.export_snapshot(),
            "active_route": self.active_route,
            "last_decision": self.last_decision,
            "db_counts": db.get_table_counts(self.db_path),
        }

    def control(self, action: str, speed: Optional[float] = None) -> Dict[str, Any]:
        if speed is not None:
            self.speed = float(speed)
        if action == "start":
            self.running = True
        elif action == "pause":
            self.running = False
        elif action == "reset":
            self.running = False
            self.tick_count = 0
            self.active_route = None
            self.last_decision = None
            self.kb = KnowledgeBase()
            self.agent = SilverAssistAgent(self.kb, self.priority_model)
        elif action == "step":
            self.tick_count += 1
            self._advance_synthetic_tick()
        self.last_updated = datetime.now(timezone.utc).isoformat()
        return self.get_state()

    def _advance_synthetic_tick(self) -> None:
        rooms = list(self.kb.rooms.keys())
        next_room = rooms[self.tick_count % len(rooms)]
        self.kb.update_resident_room("res_1", next_room)
        sensor_id = self.kb.rooms[next_room].sensors[0]
        self.kb.update_sensor_reading(sensor_id, 1.0, "active")

    def run_event_pipeline(self, event: Dict[str, Any]) -> Dict[str, Any]:
        """Run end-to-end agent pipeline, persist cleanly to SQLite (deduping active tasks), and update live twin."""
        db.insert_sensor_event(event, self.db_path)
        active_workloads = db.get_active_caregiver_workloads(self.db_path)
        decision = self.agent.process_event(
            event,
            use_algorithm="astar",
            existing_workload=active_workloads,
        )

        action = decision["pipeline"]["action"]
        feedback = decision["pipeline"]["feedback"]
        uncertainty = decision["pipeline"]["uncertainty"]
        perception = decision["pipeline"]["perception"]

        # Prevent duplicate unresolved identical tasks on repeated Run Live Demo clicks
        existing_dup = db.find_active_duplicate_task(
            title=action["task_title"],
            room_id=perception["room_id"],
            resident_id=perception["resident_id"],
            db_path=self.db_path,
        )
        if existing_dup:
            feedback["duplicate_task_reused"] = True
            feedback["reused_task_id"] = existing_dup["id"]
            action["assigned_caregiver_id"] = existing_dup["caregiver_id"] or action["assigned_caregiver_id"]
            action["assigned_caregiver_name"] = self.kb.caregivers.get(
                action["assigned_caregiver_id"], {}
            ).get("name", action["assigned_caregiver_name"])
        else:
            feedback["duplicate_task_reused"] = False
            # Persist alert only when creating a new unresolved task/event escalation
            if feedback["alert_created"]:
                db.insert_alert(
                    {
                        "timestamp": decision["timestamp"],
                        "resident_id": perception["resident_id"],
                        "room_id": perception["room_id"],
                        "severity": feedback["severity"],
                        "title": f"{action['task_title']} — Simulated Event",
                        "description": feedback["reasoning_summary"],
                        "posterior_probability": uncertainty["posterior_probability"],
                    },
                    self.db_path,
                )

            # Persist caregiver task only if CSP had capacity OR record as pending unassigned
            assigned_task = decision["pipeline"]["decision"]["assigned_task"]
            db.insert_task(
                {
                    "created_at": decision["timestamp"],
                    "title": action["task_title"],
                    "resident_id": perception["resident_id"],
                    "room_id": perception["room_id"],
                    "required_skill": assigned_task["required_skill"] if assigned_task else "safety_check",
                    "priority_label": action["priority_label"],
                    "priority_score": action["priority_score"],
                    "scheduled_slot": assigned_task["slot"] if assigned_task else None,
                    "caregiver_id": assigned_task["caregiver_id"] if assigned_task else None,
                    "status": "assigned" if assigned_task else "pending",
                    "reason": feedback["reasoning_summary"],
                },
                self.db_path,
            )

        # Persist assistance history
        db.insert_assistance_history(
            {
                "timestamp": decision["timestamp"],
                "resident_id": perception["resident_id"],
                "room_id": perception["room_id"],
                "event_type": perception["event_type"],
                "task_title": action["task_title"],
                "caregiver_id": action["assigned_caregiver_id"],
                "caregiver_name": action["assigned_caregiver_name"],
                "priority_label": action["priority_label"],
                "posterior_probability": uncertainty["posterior_probability"],
                "route_path": action["route_path"],
                "reasoning_summary": feedback["reasoning_summary"],
                "status": "dispatched",
            },
            self.db_path,
        )

        # Persist full AI decision trace
        decision_id = db.insert_ai_decision(
            {
                "timestamp": decision["timestamp"],
                "resident_id": perception["resident_id"],
                "room_id": perception["room_id"],
                "event_type": perception["event_type"],
                "selected_algorithm": decision["pipeline"]["planning"]["selected_route"]["algorithm"],
                "priority_label": action["priority_label"],
                "posterior_probability": uncertainty["posterior_probability"],
                "reasoning_summary": feedback["reasoning_summary"],
                "payload": decision,
            },
            self.db_path,
        )
        decision["decision_id"] = decision_id

        # Update live state for 3D visualization
        self.last_decision = decision
        self.active_route = {
            "caregiver_id": action["assigned_caregiver_id"],
            "caregiver_name": action["assigned_caregiver_name"],
            "path": action["route_path"],
            "waypoints": action["route_waypoints"],
            "total_cost": action["route_cost"],
            "timestamp": decision["timestamp"],
        }
        self.tick_count += 1
        self.last_updated = datetime.now(timezone.utc).isoformat()
        return decision

    def run_scenario(self, scenario_id: str, resident_id: str = "res_1") -> Dict[str, Any]:
        if scenario_id not in SCENARIOS:
            raise ValueError(f"Unknown scenario '{scenario_id}'. Valid scenarios: {list(SCENARIOS.keys())}")
        sc = SCENARIOS[scenario_id]
        event = {
            "sensor_id": sc["sensor_id"],
            "event_type": sc["event_type"],
            "room_id": sc["room_id"],
            "resident_id": resident_id,
            "value": sc["value"],
            "confidence": sc["confidence"],
            "metadata": dict(sc["metadata"]),
        }
        return self.run_event_pipeline(event)
