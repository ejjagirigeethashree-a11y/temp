"""Unit tests covering all nine FAI modules and invalid input handling."""

import pytest

from backend.ai.knowledge_base import KnowledgeBase
from backend.ai.search_ucs import uniform_cost_search
from backend.ai.search_astar import astar_search
from backend.ai.csp_scheduler import solve_caregiver_schedule, default_csp_tasks, default_csp_caregivers
from backend.ai.inference_engine import forward_chain
from backend.ai.planning_engine import plan_assistance_sequence
from backend.ai.bayesian_reasoner import compute_bayesian_posterior
from backend.ai.decision_tree_ml import TaskPriorityModel
from backend.ai.intelligent_agent import SilverAssistAgent


def test_module1_intelligent_agent_pipeline():
    kb = KnowledgeBase()
    model = TaskPriorityModel()
    agent = SilverAssistAgent(kb, model)

    peas = agent.get_peas()
    assert len(peas["performance_measure"]) >= 3
    assert len(peas["sensors"]) >= 3

    decision = agent.process_event({
        "sensor_id": "sens_motion_lr",
        "event_type": "prolonged_inactivity",
        "room_id": "living_room",
        "resident_id": "res_1",
        "value": 55.0,
        "confidence": 0.92,
        "metadata": {"inactivity_minutes": 55, "sensor_anomaly_score": 0.8, "routine_missed": 1},
    })
    assert len(decision["algorithms_selected"]) == 9
    assert decision["pipeline"]["inference"]["rules_fired_count"] >= 1
    assert 0.5 < decision["pipeline"]["uncertainty"]["posterior_probability"] <= 1.0
    assert decision["pipeline"]["planning"]["selected_route"]["found"] is True
    assert decision["pipeline"]["planning"]["action_plan"]["plan_found"] is True
    assert decision["pipeline"]["feedback"]["recorded_to_db"] is True


def test_module2_and_3_search_ucs_and_astar():
    kb = KnowledgeBase()
    ucs = uniform_cost_search(kb, "kitchen", "living_room")
    astar = astar_search(kb, "kitchen", "living_room")

    assert ucs["found"] is True
    assert astar["found"] is True
    assert ucs["total_cost"] == astar["total_cost"]
    assert ucs["path"][0] == "kitchen" and ucs["path"][-1] == "living_room"
    assert astar["path"][0] == "kitchen" and astar["path"][-1] == "living_room"

    # Same room edge case
    same = astar_search(kb, "bedroom", "bedroom")
    assert same["found"] is True
    assert same["total_cost"] == 0.0

    # Invalid room input
    with pytest.raises(ValueError):
        uniform_cost_search(kb, "garage", "kitchen")
    with pytest.raises(ValueError):
        astar_search(kb, "kitchen", "attic")

    # Obstacle blocking redirects path or reports unreachable
    kb.set_edge_obstacle("hallway", "bathroom", True)
    kb.set_edge_obstacle("kitchen", "bathroom", True)
    blocked = astar_search(kb, "living_room", "bathroom", avoid_obstacles=True)
    assert blocked["found"] is False


def test_module4_csp_scheduler():
    res = solve_caregiver_schedule(default_csp_tasks(), default_csp_caregivers())
    assert res["satisfiable"] is True
    assert len(res["assignments"]) == len(default_csp_tasks())

    # Ensure no caregiver double-booked in same slot
    seen = set()
    for a in res["assignments"]:
        key = (a["caregiver_id"], a["slot"])
        assert key not in seen
        seen.add(key)

    # Unsatisfiable case: required skill unavailable and no general fallback
    unsat = solve_caregiver_schedule(
        tasks=[{
            "task_id": "t_impossible",
            "title": "Specialized Task",
            "priority": 5,
            "required_skill": "astronautics",
            "duration_slots": 1,
            "allowed_slots": [0],
        }],
        caregivers=[{
            "caregiver_id": "cg_x",
            "name": "Test Caregiver",
            "skills": ["kitchen"],
            "available_slots": [1],
            "max_tasks": 1,
        }],
    )
    assert unsat["satisfiable"] is False


def test_module5_forward_chaining_inference():
    res = forward_chain(["motion_absent_long", "daytime", "high_posterior_probability"])
    assert res["rules_fired_count"] >= 2
    assert "needs_check_in" in res["derived_facts"]
    assert "priority_caregiver_dispatch" in res["derived_facts"]

    # No matching facts
    empty = forward_chain(["unrelated_fact"])
    assert empty["rules_fired_count"] == 0


def test_module6_knowledge_base():
    kb = KnowledgeBase()
    stats = kb.get_summary_stats()
    assert stats["rooms"] == 5
    assert stats["sensors"] >= 10
    assert stats["triples"] > 20

    kb.add_triple("res_1", "prefers", "warm_tea", "test", 0.95)
    found = kb.query(subject="res_1", predicate="prefers")
    assert len(found) == 1
    assert found[0]["object"] == "warm_tea"


def test_module7_state_space_planning():
    plan = plan_assistance_sequence(
        initial_facts=["event_received"],
        goal_facts=["resident_checked_in", "event_logged"],
    )
    assert plan["plan_found"] is True
    assert plan["step_count"] >= 4
    assert "resident_checked_in" in plan["final_state"]
    assert "event_logged" in plan["final_state"]

    # Unreachable goal
    impossible = plan_assistance_sequence(
        initial_facts=["event_received"],
        goal_facts=["nonexistent_goal_state"],
        max_states=200,
    )
    assert impossible["plan_found"] is False


def test_module8_bayesian_reasoner():
    high = compute_bayesian_posterior({
        "motion_absent_long": True,
        "routine_missed": True,
        "kitchen_temp_elevated": True,
    })
    low = compute_bayesian_posterior({
        "motion_absent_long": False,
        "routine_missed": False,
        "sensor_noise_flag": True,
    })
    assert high["posterior_probability"] > low["posterior_probability"]
    assert 0.0 <= high["posterior_probability"] <= 1.0
    assert 0.0 <= low["posterior_probability"] <= 1.0
    assert high["uncertainty_band"] == "high_confidence_unusual"
    assert "unknown_feature" in compute_bayesian_posterior({"unknown_feature": True})["ignored_evidence_keys"]


def test_module9_decision_tree_ml():
    model = TaskPriorityModel()
    summary = model.get_summary()
    assert summary["metrics"]["accuracy"] >= 0.70
    assert len(summary["feature_importances"]) == 6

    high_pred = model.predict(
        inactivity_minutes=95,
        sensor_anomaly_score=0.92,
        routine_missed=1,
        bayesian_posterior=0.88,
        nighttime=1,
        caregiver_distance_m=4.0,
    )
    low_pred = model.predict(
        inactivity_minutes=5,
        sensor_anomaly_score=0.1,
        routine_missed=0,
        bayesian_posterior=0.08,
        nighttime=0,
        caregiver_distance_m=12.0,
    )
    assert high_pred["predicted_priority"] in {"medium", "high"}
    assert low_pred["predicted_priority"] in {"low", "medium"}
    assert len(high_pred["decision_path"]) >= 1
