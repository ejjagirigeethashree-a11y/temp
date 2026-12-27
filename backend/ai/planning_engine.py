"""Module VII: State-Space Planning (STRIPS-style BFS planner)
for multi-step elderly assistance action sequences.
"""

from __future__ import annotations

from collections import deque
from dataclasses import dataclass
from typing import Any, Dict, FrozenSet, List, Set, Tuple


@dataclass(frozen=True)
class PlanningAction:
    name: str
    label: str
    preconditions: FrozenSet[str]
    add_effects: FrozenSet[str]
    del_effects: FrozenSet[str]
    description: str


DEFAULT_ACTIONS: List[PlanningAction] = [
    PlanningAction(
        name="verify_sensor_telemetry",
        label="Verify Sensor Telemetry",
        preconditions=frozenset({"event_received"}),
        add_effects=frozenset({"telemetry_verified"}),
        del_effects=frozenset(),
        description="Cross-check recent readings from adjacent room sensors.",
    ),
    PlanningAction(
        name="adjust_ambient_lighting",
        label="Adjust Ambient Lighting",
        preconditions=frozenset({"telemetry_verified"}),
        add_effects=frozenset({"lights_adjusted"}),
        del_effects=frozenset(),
        description="Raise hallway and room lighting to comfortable warm level.",
    ),
    PlanningAction(
        name="select_caregiver",
        label="Assign Available Caregiver",
        preconditions=frozenset({"telemetry_verified"}),
        add_effects=frozenset({"caregiver_assigned"}),
        del_effects=frozenset(),
        description="Match task skill and time slot with an available caregiver.",
    ),
    PlanningAction(
        name="compute_indoor_route",
        label="Compute Optimal Indoor Route",
        preconditions=frozenset({"caregiver_assigned"}),
        add_effects=frozenset({"route_planned"}),
        del_effects=frozenset(),
        description="Generate obstacle-free indoor path from caregiver to resident.",
    ),
    PlanningAction(
        name="navigate_to_resident",
        label="Navigate to Resident Room",
        preconditions=frozenset({"route_planned"}),
        add_effects=frozenset({"caregiver_arrived", "path_guided"}),
        del_effects=frozenset(),
        description="Move caregiver along the computed A*/UCS waypoints.",
    ),
    PlanningAction(
        name="perform_check_in",
        label="Perform Friendly Check-In",
        preconditions=frozenset({"caregiver_arrived"}),
        add_effects=frozenset({"resident_checked_in", "comfort_confirmed"}),
        del_effects=frozenset(),
        description="Greet resident, confirm comfort, and note any assistance needs.",
    ),
    PlanningAction(
        name="offer_hydration",
        label="Offer Hydration & Refreshment",
        preconditions=frozenset({"caregiver_arrived"}),
        add_effects=frozenset({"hydration_offered", "comfort_confirmed"}),
        del_effects=frozenset(),
        description="Offer water or warm tea to support daily hydration routine.",
    ),
    PlanningAction(
        name="verify_appliance_idle",
        label="Verify Kitchen Appliance Idle",
        preconditions=frozenset({"caregiver_arrived"}),
        add_effects=frozenset({"appliance_verified"}),
        del_effects=frozenset(),
        description="Visually confirm kitchen stove/kettle is safely turned off.",
    ),
    PlanningAction(
        name="deliver_routine_reminder",
        label="Deliver Routine Reminder",
        preconditions=frozenset({"telemetry_verified"}),
        add_effects=frozenset({"reminder_delivered"}),
        del_effects=frozenset(),
        description="Play a gentle chime and display the scheduled reminder prompt.",
    ),
    PlanningAction(
        name="log_assistance_outcome",
        label="Log Assistance Outcome",
        preconditions=frozenset({"telemetry_verified"}),
        add_effects=frozenset({"event_logged"}),
        del_effects=frozenset(),
        description="Persist reasoning trace, action results, and feedback in SQLite.",
    ),
]


def plan_assistance_sequence(
    initial_facts: List[str],
    goal_facts: List[str],
    actions: List[PlanningAction] | None = None,
    max_states: int = 1200,
) -> Dict[str, Any]:
    """Find a shortest valid multi-step action plan using state-space BFS."""
    action_list = actions if actions is not None else DEFAULT_ACTIONS
    start_state = frozenset(f.strip() for f in initial_facts if f and f.strip())
    goal_set = frozenset(f.strip() for f in goal_facts if f and f.strip())

    if not goal_set:
        return {
            "algorithm": "State-Space Planning (STRIPS BFS)",
            "plan_found": True,
            "initial_state": sorted(start_state),
            "goal_state": [],
            "steps": [],
            "step_count": 0,
            "states_explored": 1,
            "explanation": "No goal facts requested; empty plan already satisfies the goal.",
        }

    if goal_set.issubset(start_state):
        return {
            "algorithm": "State-Space Planning (STRIPS BFS)",
            "plan_found": True,
            "initial_state": sorted(start_state),
            "goal_state": sorted(goal_set),
            "steps": [],
            "step_count": 0,
            "states_explored": 1,
            "explanation": "All requested goal facts already hold in the initial state.",
        }

    queue: deque[Tuple[FrozenSet[str], List[PlanningAction]]] = deque([(start_state, [])])
    visited: Set[FrozenSet[str]] = {start_state}
    explored = 0

    while queue and explored < max_states:
        state, plan = queue.popleft()
        explored += 1

        for act in action_list:
            if not act.preconditions.issubset(state):
                continue
            next_state = (state - act.del_effects) | act.add_effects
            if next_state == state or next_state in visited:
                continue
            new_plan = plan + [act]
            if goal_set.issubset(next_state):
                steps = [
                    {
                        "step_number": idx + 1,
                        "action": a.name,
                        "label": a.label,
                        "preconditions": sorted(a.preconditions),
                        "effects": sorted(a.add_effects),
                        "description": a.description,
                    }
                    for idx, a in enumerate(new_plan)
                ]
                return {
                    "algorithm": "State-Space Planning (STRIPS BFS)",
                    "plan_found": True,
                    "initial_state": sorted(start_state),
                    "goal_state": sorted(goal_set),
                    "final_state": sorted(next_state),
                    "steps": steps,
                    "step_count": len(steps),
                    "states_explored": explored,
                    "explanation": (
                        f"Planned a {len(steps)}-step assistance sequence achieving "
                        f"{sorted(goal_set)} after exploring {explored} state(s)."
                    ),
                }
            visited.add(next_state)
            queue.append((next_state, new_plan))

    return {
        "algorithm": "State-Space Planning (STRIPS BFS)",
        "plan_found": False,
        "initial_state": sorted(start_state),
        "goal_state": sorted(goal_set),
        "steps": [],
        "step_count": 0,
        "states_explored": explored,
        "explanation": (
            f"Unable to reach goal facts {sorted(goal_set)} from {sorted(start_state)} "
            f"within {explored} explored state(s)."
        ),
    }


def list_actions() -> List[Dict[str, Any]]:
    return [
        {
            "name": a.name,
            "label": a.label,
            "preconditions": sorted(a.preconditions),
            "add_effects": sorted(a.add_effects),
            "del_effects": sorted(a.del_effects),
            "description": a.description,
        }
        for a in DEFAULT_ACTIONS
    ]
