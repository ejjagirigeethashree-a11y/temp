"""Regression tests for CSP active workload limits and duplicate-task prevention."""

from pathlib import Path
from backend import database as db
from backend.ai.csp_scheduler import solve_caregiver_schedule
from backend.simulation import SimulationManager


def test_duplicate_live_demo_reuses_active_task(tmp_path: Path):
    test_db = tmp_path / "reg.db"
    db.init_db(test_db)
    sim = SimulationManager(test_db)

    d1 = sim.run_scenario("living_room_inactivity", "res_1")
    assert d1["pipeline"]["feedback"]["duplicate_task_reused"] is False
    count_after_first = len(db.fetch_tasks(test_db))
    assert count_after_first == 1

    # Running the exact same scenario again should NOT duplicate the unresolved task
    d2 = sim.run_scenario("living_room_inactivity", "res_1")
    assert d2["pipeline"]["feedback"]["duplicate_task_reused"] is True
    assert len(db.fetch_tasks(test_db)) == 1

    # Running a distinct legitimate scenario creates a distinct task
    d3 = sim.run_scenario("kitchen_stove_warmth", "res_1")
    assert d3["pipeline"]["feedback"]["duplicate_task_reused"] is False
    assert len(db.fetch_tasks(test_db)) == 2


def test_completed_tasks_do_not_inflate_active_workload(tmp_path: Path):
    test_db = tmp_path / "wl.db"
    db.init_db(test_db)

    t1 = db.insert_task({"title": "Task 1", "caregiver_id": "cg_1", "status": "assigned"}, test_db)
    db.insert_task({"title": "Task 2", "caregiver_id": "cg_1", "status": "completed"}, test_db)
    db.insert_task({"title": "Task 3", "caregiver_id": "cg_2", "status": "pending"}, test_db)

    workloads = db.get_active_caregiver_workloads(test_db)
    assert workloads["cg_1"] == 1
    assert workloads["cg_2"] == 1

    db.update_task_status(t1, "completed", "cg_1", test_db)
    assert db.get_active_caregiver_workloads(test_db).get("cg_1", 0) == 0


def test_csp_respects_zero_remaining_capacity():
    res = solve_caregiver_schedule(
        tasks=[
            {
                "task_id": "t_new",
                "title": "New Check-In",
                "priority": 4,
                "required_skill": "safety_check",
                "duration_slots": 1,
                "allowed_slots": [0, 1],
            }
        ],
        caregivers=[
            {
                "caregiver_id": "cg_full",
                "name": "Full Caregiver",
                "skills": ["safety_check", "general"],
                "available_slots": [0, 1],
                "max_tasks": 0,
            }
        ],
    )
    assert res["satisfiable"] is False
    assert res["assignments"] == []
