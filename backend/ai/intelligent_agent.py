"""Module I: Intelligent Agent Architecture (PEAS Model) orchestrating the full pipeline:

Perception -> Knowledge Base -> Inference -> Uncertainty Handling ->
Decision-Making -> Planning -> Action -> Feedback.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List

from .bayesian_reasoner import compute_bayesian_posterior
from .csp_scheduler import solve_caregiver_schedule
from .decision_tree_ml import TaskPriorityModel
from .inference_engine import forward_chain
from .knowledge_base import KnowledgeBase
from .planning_engine import plan_assistance_sequence
from .search_astar import astar_search
from .search_ucs import uniform_cost_search


PEAS_SPECIFICATION = {
    "agent_name": "SilverAssistAgent",
    "agent_type": "Utility-based & Model-based Intelligent Agent (Academic Simulation)",
    "performance_measure": [
        "Timely detection of unusual simulated activity patterns",
        "Minimum indoor navigation cost for caregiver dispatch",
        "Zero constraint violations in caregiver task schedules",
        "High explainability and low false-positive task escalations",
        "Resident comfort preservation via non-intrusive gentle cues",
    ],
    "environment": {
        "name": "Simulated Smart Living Home (5 interconnected rooms)",
        "rooms": ["living_room", "hallway", "kitchen", "bedroom", "bathroom"],
        "properties": [
            "Partially observable (noisy simulated sensors)",
            "Dynamic (residents and caregivers move over time)",
            "Discrete event stream with continuous 3D spatial layout",
            "Stochastic sensor readings",
        ],
    },
    "actuators": [
        "Caregiver task assignment & notification queue",
        "Ambient smart hallway/room lighting adjustment",
        "Gentle voice/chime reminder prompts",
        "Indoor route guidance overlay in 3D twin",
        "SQLite decision audit logger",
    ],
    "sensors": [
        "Room motion sensors (infrared simulation)",
        "Armchair and bed pressure presence pads",
        "Door contact sensors (main entry, bathroom, fridge)",
        "Kitchen stove-area thermal sensor",
        "Ambient light and bathroom humidity sensors",
    ],
}


class SilverAssistAgent:
    """Central intelligent agent uniting all nine FAI modules into one explainable loop."""

    def __init__(self, kb: KnowledgeBase, priority_model: TaskPriorityModel) -> None:
        self.kb = kb
        self.priority_model = priority_model

    def get_peas(self) -> Dict[str, Any]:
        return PEAS_SPECIFICATION

    def _derive_initial_facts_and_evidence(
        self, event: Dict[str, Any]
    ) -> tuple[List[str], Dict[str, bool], Dict[str, float]]:
        etype = event.get("event_type", "").lower()
        room_id = event.get("room_id", "living_room")
        meta = event.get("metadata", {}) or {}

        facts: List[str] = ["event_received"]
        evidence: Dict[str, bool] = {}

        inactivity_minutes = float(meta.get("inactivity_minutes", 10.0))
        sensor_anomaly = float(meta.get("sensor_anomaly_score", 0.35))
        routine_missed = int(meta.get("routine_missed", 0))
        nighttime = int(meta.get("nighttime", 0))

        if nighttime:
            facts.append("nighttime")
        else:
            facts.append("daytime")

        if etype in {"inactivity", "prolonged_inactivity", "motion_absent"}:
            facts.extend(["motion_absent_long"])
            evidence["motion_absent_long"] = True
            inactivity_minutes = max(inactivity_minutes, float(event.get("value", 45.0)))
            sensor_anomaly = max(sensor_anomaly, 0.72)
        elif etype in {"chair_prolonged", "hydration_due"}:
            facts.extend(["chair_occupied_long", "hydration_due"])
            evidence["chair_occupied_long"] = True
            sensor_anomaly = max(sensor_anomaly, 0.52)
        elif etype in {"night_wandering", "hallway_night_motion"}:
            facts.extend(["nighttime", "hallway_motion_detected", "bed_empty"])
            if "daytime" in facts:
                facts.remove("daytime")
            nighttime = 1
            evidence["nighttime_hallway_motion"] = True
            sensor_anomaly = max(sensor_anomaly, 0.65)
        elif etype in {"kitchen_heat", "stove_warmth", "temp_high"}:
            facts.extend(["kitchen_temp_elevated", "kitchen_motion_absent"])
            evidence["kitchen_temp_elevated"] = True
            sensor_anomaly = max(sensor_anomaly, 0.85)
        elif etype in {"bathroom_extended", "bathroom_long"}:
            facts.extend(["bathroom_door_closed", "bathroom_duration_long"])
            evidence["bathroom_duration_long"] = True
            inactivity_minutes = max(inactivity_minutes, float(event.get("value", 32.0)))
            sensor_anomaly = max(sensor_anomaly, 0.80)
        elif etype in {"routine_missed", "missed_reminder"}:
            facts.append("routine_missed")
            routine_missed = 1
            evidence["routine_missed"] = True
            sensor_anomaly = max(sensor_anomaly, 0.58)
        else:
            facts.append(f"room_activity_{room_id}")
            sensor_anomaly = min(sensor_anomaly, 0.25)

        if routine_missed:
            if "routine_missed" not in facts:
                facts.append("routine_missed")
            evidence["routine_missed"] = True

        # Low sensor confidence indicates possible noise
        if float(event.get("confidence", 0.9)) < 0.6:
            evidence["sensor_noise_flag"] = True

        ml_features = {
            "inactivity_minutes": inactivity_minutes,
            "sensor_anomaly_score": sensor_anomaly,
            "routine_missed": routine_missed,
            "nighttime": nighttime,
        }
        return sorted(set(facts)), evidence, ml_features

    def process_event(
        self,
        event: Dict[str, Any],
        use_algorithm: str = "astar",
        existing_workload: Dict[str, int] | None = None,
    ) -> Dict[str, Any]:
        """Execute the full 8-stage intelligent agent pipeline for a sensor event."""
        timestamp = datetime.now(timezone.utc).isoformat()
        resident_id = event.get("resident_id", "res_1")
        room_id = event.get("room_id", "living_room")
        sensor_id = event.get("sensor_id", "sens_motion_lr")

        if room_id not in self.kb.rooms:
            room_id = "living_room"

        # 1. PERCEPTION
        perception = {
            "stage": "Perception",
            "timestamp": timestamp,
            "sensor_id": sensor_id,
            "event_type": event.get("event_type", "activity"),
            "room_id": room_id,
            "room_name": self.kb.rooms[room_id].name,
            "resident_id": resident_id,
            "resident_name": self.kb.residents.get(resident_id, {}).get("name", resident_id),
            "value": event.get("value", 1.0),
            "confidence": event.get("confidence", 0.85),
            "metadata": event.get("metadata", {}),
        }

        # 2. KNOWLEDGE BASE UPDATE
        self.kb.update_resident_room(resident_id, room_id)
        self.kb.update_sensor_reading(sensor_id, float(event.get("value", 1.0)), "active")
        self.kb.add_triple(sensor_id, "reported_event", event.get("event_type", "activity"), "agent", float(event.get("confidence", 0.85)))
        kb_state = {
            "stage": "Knowledge Base",
            "resident_room": room_id,
            "summary_stats": self.kb.get_summary_stats(),
            "room_sensors": self.kb.rooms[room_id].sensors,
        }

        # 3. INFERENCE (initial pass)
        initial_facts, bayes_evidence, ml_features = self._derive_initial_facts_and_evidence(event)
        inference_pass_1 = forward_chain(initial_facts)

        # 4. UNCERTAINTY HANDLING (Bayesian Reasoning)
        bayes_result = compute_bayesian_posterior(bayes_evidence)
        posterior = bayes_result["posterior_probability"]

        # Re-run inference if posterior crosses escalation threshold
        enriched_facts = list(inference_pass_1["final_facts"])
        if posterior >= 0.60 and "high_posterior_probability" not in enriched_facts:
            enriched_facts.append("high_posterior_probability")
        inference_final = forward_chain(enriched_facts)

        # 5. DECISION-MAKING (Task template + ML priority + CSP caregiver scheduling)
        template_key = inference_final["recommended_task_template"] or "assist_check_in"
        task_tpl = self.kb.task_templates.get(template_key, self.kb.task_templates["assist_check_in"])

        # Estimate caregiver distance before final routing
        default_cg_id = "cg_1"
        nearest_cg_id = default_cg_id
        best_dist = float("inf")
        for cg_id, cg in self.kb.caregivers.items():
            d = self.kb.room_distance(cg["current_room"], room_id)
            if d < best_dist:
                best_dist = d
                nearest_cg_id = cg_id

        ml_prediction = self.priority_model.predict(
            inactivity_minutes=ml_features["inactivity_minutes"],
            sensor_anomaly_score=ml_features["sensor_anomaly_score"],
            routine_missed=ml_features["routine_missed"],
            bayesian_posterior=posterior,
            nighttime=ml_features["nighttime"],
            caregiver_distance_m=round(best_dist, 2),
        )

        # CSP Scheduling: place this newly triggered task along with active routine load
        csp_tasks = [
            {
                "task_id": "t_active_event",
                "title": f"{task_tpl['title']} ({self.kb.rooms[room_id].name})",
                "priority": ml_prediction["priority_score"],
                "required_skill": task_tpl["required_skill"],
                "duration_slots": task_tpl["duration_slots"],
                "allowed_slots": [0, 1, 2, 3],
                "resident_id": resident_id,
                "room_id": room_id,
            },
            {
                "task_id": "t_routine_bg1",
                "title": "Routine Kitchen Tidy Check",
                "priority": 2,
                "required_skill": "kitchen",
                "duration_slots": 1,
                "allowed_slots": [1, 2, 3],
                "resident_id": "res_2",
                "room_id": "kitchen",
            },
            {
                "task_id": "t_routine_bg2",
                "title": "Afternoon Tea Preparation",
                "priority": 2,
                "required_skill": "hydration",
                "duration_slots": 1,
                "allowed_slots": [2, 3, 4],
                "resident_id": "res_1",
                "room_id": "kitchen",
            },
        ]
        workload_map = existing_workload or {}
        csp_caregivers = [
            {
                "caregiver_id": cid,
                "name": cg["name"],
                "skills": cg["skills"],
                "available_slots": cg["available_slots"],
                # Enforce remaining capacity relative to already active SQLite tasks
                "max_tasks": max(0, int(cg["max_tasks"]) - int(workload_map.get(cid, 0))),
            }
            for cid, cg in self.kb.caregivers.items()
        ]
        csp_result = solve_caregiver_schedule(csp_tasks, csp_caregivers)

        # If full batch cannot fit in remaining capacity, try scheduling just the active event task
        if not csp_result["satisfiable"]:
            csp_result = solve_caregiver_schedule([csp_tasks[0]], csp_caregivers)

        assigned_info = next(
            (a for a in csp_result["assignments"] if a["task_id"] == "t_active_event"),
            None,
        )
        capacity_constrained = assigned_info is None
        chosen_cg_id = assigned_info["caregiver_id"] if assigned_info else nearest_cg_id
        chosen_cg = self.kb.caregivers[chosen_cg_id]
        cg_start_room = chosen_cg["current_room"]

        # 6. NAVIGATION & PLANNING (UCS / A* + STRIPS State-Space Planner)
        astar_route = astar_search(self.kb, cg_start_room, room_id, avoid_obstacles=True)
        ucs_route = uniform_cost_search(self.kb, cg_start_room, room_id, avoid_obstacles=True)
        selected_route = astar_route if use_algorithm == "astar" else ucs_route

        plan_result = plan_assistance_sequence(
            initial_facts=["event_received"],
            goal_facts=task_tpl["goal_facts"],
        )

        # 7. ACTION
        action_summary = {
            "stage": "Action",
            "assigned_caregiver_id": chosen_cg_id,
            "assigned_caregiver_name": chosen_cg["name"],
            "task_title": f"{task_tpl['title']} ({self.kb.rooms[room_id].name})",
            "priority_label": ml_prediction["predicted_priority"],
            "priority_score": ml_prediction["priority_score"],
            "slot_label": assigned_info["slot_label"] if assigned_info else "Immediate",
            "route_path": selected_route["path"],
            "route_waypoints": selected_route["waypoints"],
            "route_cost": selected_route["total_cost"],
            "plan_steps_count": plan_result["step_count"],
        }

        # 8. FEEDBACK
        reasoning_summary = (
            f"Detected '{event.get('event_type')}' in {self.kb.rooms[room_id].name} for "
            f"{perception['resident_name']}. Forward chaining fired {inference_final['rules_fired_count']} rule(s), "
            f"Bayesian posterior reached {bayes_result['posterior_percent']}% ({bayes_result['uncertainty_band']}), "
            f"and the Decision Tree prioritized this task as {ml_prediction['predicted_priority'].upper()}. "
            f"CSP assigned {chosen_cg['name']} and {selected_route['algorithm']} generated route "
            f"{' -> '.join(selected_route['path'])} (cost {selected_route['total_cost']})."
        )
        feedback = {
            "stage": "Feedback",
            "status": "dispatched_in_simulation",
            "alert_created": posterior >= 0.45 or ml_prediction["predicted_priority"] in {"medium", "high"},
            "severity": "high" if posterior >= 0.72 else ("medium" if posterior >= 0.40 else "low"),
            "reasoning_summary": reasoning_summary,
            "recorded_to_db": True,
        }

        return {
            "timestamp": timestamp,
            "algorithms_selected": [
                "Module I: PEAS Intelligent Agent",
                "Module II: Uniform Cost Search (comparison)",
                "Module III: A* Search (selected route)" if use_algorithm == "astar" else "Module II: UCS (selected route)",
                "Module IV: CSP Backtracking Scheduler",
                "Module V: Forward-Chaining Inference",
                "Module VI: Structured Knowledge Base",
                "Module VII: STRIPS State-Space Planning",
                "Module VIII: Bayesian Posterior Reasoning",
                "Module IX: Decision Tree Task Prioritization",
            ],
            "pipeline": {
                "perception": perception,
                "knowledge_base": kb_state,
                "inference": inference_final,
                "uncertainty": bayes_result,
                "decision": {
                    "task_template": template_key,
                    "task_title": action_summary["task_title"],
                    "ml_priority": ml_prediction,
                    "csp_schedule": csp_result,
                    "assigned_task": assigned_info,
                },
                "planning": {
                    "selected_route": selected_route,
                    "route_comparison": {
                        "astar_nodes_expanded": astar_route["nodes_expanded"],
                        "astar_cost": astar_route["total_cost"],
                        "ucs_nodes_expanded": ucs_route["nodes_expanded"],
                        "ucs_cost": ucs_route["total_cost"],
                    },
                    "action_plan": plan_result,
                },
                "action": action_summary,
                "feedback": feedback,
            },
        }
