"""Module V: Forward-Chaining Rule-Based Inference Engine for elderly assistance rules."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Dict, List, Set


@dataclass(frozen=True)
class InferenceRule:
    rule_id: str
    name: str
    conditions: List[str]
    conclusions: List[str]
    priority: int
    recommended_task: str
    description: str


DEFAULT_RULES: List[InferenceRule] = [
    InferenceRule(
        rule_id="R1",
        name="Extended Daytime Inactivity",
        conditions=["motion_absent_long", "daytime"],
        conclusions=["unusual_inactivity_detected", "needs_check_in"],
        priority=4,
        recommended_task="assist_check_in",
        description="Triggers a gentle wellness check-in when motion is absent for an extended daytime period.",
    ),
    InferenceRule(
        rule_id="R2",
        name="Prolonged Chair Presence",
        conditions=["chair_occupied_long", "hydration_due"],
        conclusions=["hydration_reminder_needed", "needs_hydration_prompt"],
        priority=3,
        recommended_task="hydration_prompt",
        description="Suggests offering water or tea when a resident remains seated beyond routine intervals.",
    ),
    InferenceRule(
        rule_id="R3",
        name="Nighttime Hallway Movement",
        conditions=["nighttime", "hallway_motion_detected"],
        conclusions=["night_navigation_active", "enable_gentle_hallway_lights"],
        priority=4,
        recommended_task="lighting_guidance",
        description="Turns on gentle pathway lighting when nighttime corridor movement is sensed.",
    ),
    InferenceRule(
        rule_id="R4",
        name="Kitchen Stove Warmth Unattended",
        conditions=["kitchen_temp_elevated", "kitchen_motion_absent"],
        conclusions=["appliance_attention_flag", "needs_kitchen_safety_check"],
        priority=5,
        recommended_task="kitchen_safety_check",
        description="Flags a caregiver verification when stove-area warmth persists without nearby kitchen motion.",
    ),
    InferenceRule(
        rule_id="R5",
        name="Extended Bathroom Visit",
        conditions=["bathroom_door_closed", "bathroom_duration_long"],
        conclusions=["unusual_bathroom_duration", "needs_check_in"],
        priority=5,
        recommended_task="assist_check_in",
        description="Prompts a polite doorway check-in if a simulated bathroom visit runs longer than usual.",
    ),
    InferenceRule(
        rule_id="R6",
        name="Missed Scheduled Routine",
        conditions=["routine_missed"],
        conclusions=["routine_support_needed", "needs_routine_reminder"],
        priority=3,
        recommended_task="routine_reminder_support",
        description="Creates a reminder-assistance task whenever a scheduled daily routine is missed.",
    ),
    InferenceRule(
        rule_id="R7",
        name="Escalate Check-In With High Uncertainty",
        conditions=["needs_check_in", "high_posterior_probability"],
        conclusions=["priority_caregiver_dispatch", "log_decision_audit"],
        priority=5,
        recommended_task="assist_check_in",
        description="Escalates a check-in to caregiver dispatch when Bayesian reasoning confirms elevated likelihood.",
    ),
    InferenceRule(
        rule_id="R8",
        name="Nighttime Out-of-Bed Guidance",
        conditions=["nighttime", "bed_empty"],
        conclusions=["possible_night_wandering", "enable_gentle_hallway_lights"],
        priority=4,
        recommended_task="lighting_guidance",
        description="Activates gentle guidance lighting when bed presence clears during nighttime hours.",
    ),
]


def forward_chain(
    initial_facts: List[str],
    rules: List[InferenceRule] | None = None,
) -> Dict[str, Any]:
    """Run forward-chaining inference until a fixed point is reached."""
    rule_set = rules if rules is not None else DEFAULT_RULES
    working_memory: Set[str] = {f.strip() for f in initial_facts if f and f.strip()}
    initial_snapshot = sorted(working_memory)

    fired_rules: List[Dict[str, Any]] = []
    fired_ids: Set[str] = set()
    iteration = 0

    changed = True
    while changed:
        changed = False
        iteration += 1
        for rule in sorted(rule_set, key=lambda r: -r.priority):
            if rule.rule_id in fired_ids:
                continue
            if all(cond in working_memory for cond in rule.conditions):
                new_facts = [c for c in rule.conclusions if c not in working_memory]
                for c in rule.conclusions:
                    working_memory.add(c)
                fired_ids.add(rule.rule_id)
                fired_rules.append({
                    "rule_id": rule.rule_id,
                    "name": rule.name,
                    "iteration": iteration,
                    "matched_conditions": rule.conditions,
                    "derived_facts": new_facts if new_facts else rule.conclusions,
                    "priority": rule.priority,
                    "recommended_task": rule.recommended_task,
                    "description": rule.description,
                })
                changed = True

    derived_only = sorted(working_memory - set(initial_snapshot))
    recommended_task = (
        max(fired_rules, key=lambda r: r["priority"])["recommended_task"]
        if fired_rules
        else "assist_check_in"
    )

    return {
        "algorithm": "Forward-Chaining Inference",
        "initial_facts": initial_snapshot,
        "derived_facts": derived_only,
        "final_facts": sorted(working_memory),
        "fired_rules": fired_rules,
        "rules_fired_count": len(fired_rules),
        "iterations": iteration,
        "recommended_task_template": recommended_task if fired_rules else None,
        "explanation": (
            f"Forward chaining fired {len(fired_rules)} rule(s) over {iteration} pass(es), "
            f"deriving {len(derived_only)} new fact(s). Top recommended task: '{recommended_task}'."
            if fired_rules
            else "No inference rules matched the provided facts; environment remains in routine monitoring state."
        ),
    }


def list_rules() -> List[Dict[str, Any]]:
    return [
        {
            "rule_id": r.rule_id,
            "name": r.name,
            "conditions": r.conditions,
            "conclusions": r.conclusions,
            "priority": r.priority,
            "recommended_task": r.recommended_task,
            "description": r.description,
        }
        for r in DEFAULT_RULES
    ]
