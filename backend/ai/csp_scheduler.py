"""Module IV: Constraint Satisfaction Problem (CSP) with Backtracking
for assigning caregiver tasks subject to skill, availability, overlap, and workload constraints.
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple


SLOT_LABELS = {
    0: "08:00–09:00",
    1: "09:00–10:00",
    2: "10:00–11:00",
    3: "11:00–12:00",
    4: "12:00–13:00",
    5: "13:00–14:00",
    6: "14:00–15:00",
}


def default_csp_tasks() -> List[Dict[str, Any]]:
    return [
        {
            "task_id": "t_hydration",
            "title": "Morning Hydration Check",
            "priority": 4,
            "required_skill": "hydration",
            "duration_slots": 1,
            "allowed_slots": [0, 1, 2],
            "resident_id": "res_1",
            "room_id": "kitchen",
        },
        {
            "task_id": "t_mobility",
            "title": "Assisted Midday Walk",
            "priority": 5,
            "required_skill": "mobility",
            "duration_slots": 1,
            "allowed_slots": [1, 2, 3],
            "resident_id": "res_1",
            "room_id": "living_room",
        },
        {
            "task_id": "t_kitchen_check",
            "title": "Kitchen Appliance Safety Check",
            "priority": 3,
            "required_skill": "kitchen",
            "duration_slots": 1,
            "allowed_slots": [1, 2, 4],
            "resident_id": "res_1",
            "room_id": "kitchen",
        },
        {
            "task_id": "t_comfort_visit",
            "title": "Afternoon Comfort Check-In",
            "priority": 2,
            "required_skill": "comfort",
            "duration_slots": 1,
            "allowed_slots": [2, 3, 4, 5],
            "resident_id": "res_2",
            "room_id": "bedroom",
        },
    ]


def default_csp_caregivers() -> List[Dict[str, Any]]:
    return [
        {
            "caregiver_id": "cg_1",
            "name": "Maya Lin",
            "skills": ["general", "mobility", "hydration", "comfort", "safety_check"],
            "available_slots": [0, 1, 2, 3, 4, 5],
            "max_tasks": 3,
        },
        {
            "caregiver_id": "cg_2",
            "name": "David Brooks",
            "skills": ["general", "kitchen", "routine", "safety_check"],
            "available_slots": [1, 2, 3, 4, 5],
            "max_tasks": 3,
        },
        {
            "caregiver_id": "cg_3",
            "name": "Sofia Reyes",
            "skills": ["general", "mobility", "comfort", "routine", "hydration"],
            "available_slots": [0, 2, 3, 4, 5],
            "max_tasks": 3,
        },
    ]


def solve_caregiver_schedule(
    tasks: Optional[List[Dict[str, Any]]] = None,
    caregivers: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Solve caregiver task assignment using MRV-ordered backtracking search."""
    task_list = list(tasks) if tasks is not None else default_csp_tasks()
    cg_list = list(caregivers) if caregivers is not None else default_csp_caregivers()

    if not task_list:
        return {
            "algorithm": "CSP Backtracking (MRV Heuristic)",
            "satisfiable": True,
            "assignments": [],
            "backtracks": 0,
            "nodes_visited": 0,
            "constraints_checked": [
                "Skill compatibility",
                "Caregiver slot availability",
                "No double-booking per caregiver slot",
                "Maximum workload per caregiver",
                "Task allowed time window",
            ],
            "explanation": "No tasks provided; empty schedule is trivially satisfied.",
        }

    if not cg_list:
        return {
            "algorithm": "CSP Backtracking (MRV Heuristic)",
            "satisfiable": False,
            "assignments": [],
            "backtracks": 0,
            "nodes_visited": 0,
            "constraints_checked": ["Skill compatibility", "Caregiver availability"],
            "explanation": "Cannot schedule tasks because no caregivers are available.",
        }

    # Build domain of valid (caregiver_id, start_slot) for each task
    def build_domain(task: Dict[str, Any]) -> List[Tuple[str, int]]:
        req_skill = task.get("required_skill", "general")
        duration = max(1, int(task.get("duration_slots", 1)))
        allowed = task.get("allowed_slots", [0, 1, 2, 3, 4, 5])
        domain: List[Tuple[str, int]] = []
        for cg in cg_list:
            # Skip caregivers with zero remaining task capacity
            if int(cg.get("max_tasks", 4)) <= 0:
                continue
            skills = set(cg.get("skills", []))
            if req_skill not in skills and "general" not in skills:
                continue
            avail = set(cg.get("available_slots", []))
            for slot in allowed:
                needed = set(range(slot, slot + duration))
                if needed.issubset(avail):
                    domain.append((cg["caregiver_id"], slot))
        # Prefer exact skill match then earlier slot
        domain.sort(
            key=lambda pair: (
                0 if req_skill in next(c["skills"] for c in cg_list if c["caregiver_id"] == pair[0]) else 1,
                pair[1],
            )
        )
        return domain

    # Order variables by Minimum Remaining Values (MRV), breaking ties by highest priority
    domains = {t["task_id"]: build_domain(t) for t in task_list}
    ordered_tasks = sorted(
        task_list,
        key=lambda t: (len(domains[t["task_id"]]), -int(t.get("priority", 1))),
    )
    cg_map = {c["caregiver_id"]: c for c in cg_list}

    occupied: Dict[str, set] = {c["caregiver_id"]: set() for c in cg_list}
    workload: Dict[str, int] = {c["caregiver_id"]: 0 for c in cg_list}
    assignment: Dict[str, Tuple[str, int]] = {}
    stats = {"nodes_visited": 0, "backtracks": 0}
    trace: List[Dict[str, Any]] = []

    def is_consistent(task: Dict[str, Any], cg_id: str, start_slot: int) -> bool:
        duration = max(1, int(task.get("duration_slots", 1)))
        needed = set(range(start_slot, start_slot + duration))
        if workload[cg_id] >= int(cg_map[cg_id].get("max_tasks", 4)):
            return False
        if occupied[cg_id].intersection(needed):
            return False
        return True

    def backtrack(idx: int) -> bool:
        if idx == len(ordered_tasks):
            return True
        task = ordered_tasks[idx]
        tid = task["task_id"]
        duration = max(1, int(task.get("duration_slots", 1)))

        for cg_id, start_slot in domains[tid]:
            stats["nodes_visited"] += 1
            if not is_consistent(task, cg_id, start_slot):
                continue

            # Assign
            assignment[tid] = (cg_id, start_slot)
            needed = set(range(start_slot, start_slot + duration))
            occupied[cg_id].update(needed)
            workload[cg_id] += 1
            if len(trace) < 40:
                trace.append({
                    "action": "assign",
                    "task_id": tid,
                    "caregiver_id": cg_id,
                    "slot": start_slot,
                })

            if backtrack(idx + 1):
                return True

            # Undo (backtrack)
            stats["backtracks"] += 1
            del assignment[tid]
            occupied[cg_id].difference_update(needed)
            workload[cg_id] -= 1
            if len(trace) < 40:
                trace.append({
                    "action": "backtrack",
                    "task_id": tid,
                    "caregiver_id": cg_id,
                    "slot": start_slot,
                })

        return False

    satisfiable = backtrack(0)
    formatted_assignments = []
    if satisfiable:
        for task in task_list:
            cg_id, slot = assignment[task["task_id"]]
            cg = cg_map[cg_id]
            formatted_assignments.append({
                "task_id": task["task_id"],
                "title": task["title"],
                "priority": task.get("priority", 2),
                "required_skill": task.get("required_skill", "general"),
                "resident_id": task.get("resident_id", "res_1"),
                "room_id": task.get("room_id", "living_room"),
                "caregiver_id": cg_id,
                "caregiver_name": cg["name"],
                "slot": slot,
                "slot_label": SLOT_LABELS.get(slot, f"Slot {slot}"),
                "duration_slots": task.get("duration_slots", 1),
            })
        formatted_assignments.sort(key=lambda a: (a["slot"], -int(a["priority"])))

    return {
        "algorithm": "CSP Backtracking (MRV Heuristic)",
        "satisfiable": satisfiable,
        "assignments": formatted_assignments,
        "workload_summary": workload,
        "backtracks": stats["backtracks"],
        "nodes_visited": stats["nodes_visited"],
        "search_trace": trace,
        "constraints_checked": [
            "Skill compatibility (exact or general fallback)",
            "Caregiver slot availability",
            "No overlapping slot assignments",
            "Caregiver maximum task capacity",
            "Allowed task time window",
        ],
        "explanation": (
            f"Scheduled {len(formatted_assignments)}/{len(task_list)} task(s) with "
            f"{stats['backtracks']} backtrack(s) across {stats['nodes_visited']} checked assignment(s)."
            if satisfiable
            else f"No valid schedule satisfies all constraints after {stats['backtracks']} backtrack(s)."
        ),
    }
