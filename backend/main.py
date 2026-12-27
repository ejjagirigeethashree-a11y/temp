"""Silver Assist AI — FastAPI Backend with REST APIs and Live WebSocket Hub."""

from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager
from typing import Any, Dict, List, Set

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from . import database as db
from .ai.bayesian_reasoner import compute_bayesian_posterior, list_cpt
from .ai.csp_scheduler import default_csp_caregivers, default_csp_tasks, solve_caregiver_schedule
from .ai.inference_engine import forward_chain, list_rules
from .ai.planning_engine import list_actions, plan_assistance_sequence
from .ai.search_astar import astar_search
from .ai.search_ucs import uniform_cost_search
from .config import ACADEMIC_DISCLAIMER, APP_NAME, APP_VERSION, CORS_ORIGINS, DB_PATH
from .schemas import (
    BayesianRequest,
    CSPScheduleRequest,
    InferenceRequest,
    KnowledgeFactAdd,
    NavigationRequest,
    PlanningRequest,
    PriorityPredictionRequest,
    ReminderCreate,
    ReminderUpdate,
    SensorEventCreate,
    SimulationControlRequest,
    SimulationScenarioRequest,
    TaskCreate,
    TaskStatusUpdate,
)
from .seed_data import seed_if_empty
from .simulation import SimulationManager


class ConnectionManager:
    """Manages active WebSocket clients for live smart-home updates."""

    def __init__(self) -> None:
        self.active_connections: Set[WebSocket] = set()

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self.active_connections.add(websocket)

    def disconnect(self, websocket: WebSocket) -> None:
        self.active_connections.discard(websocket)

    async def broadcast(self, message: Dict[str, Any]) -> None:
        dead: List[WebSocket] = []
        for ws in list(self.active_connections):
            try:
                await ws.send_json(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.active_connections.discard(ws)


ws_manager = ConnectionManager()
sim = SimulationManager(DB_PATH)


@asynccontextmanager
async def lifespan(app: FastAPI):
    db.init_db(DB_PATH)
    seed_if_empty(DB_PATH)
    yield


app = FastAPI(
    title=APP_NAME,
    version=APP_VERSION,
    description=ACADEMIC_DISCLAIMER,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check() -> Dict[str, Any]:
    return {
        "status": "ok",
        "app": APP_NAME,
        "version": APP_VERSION,
        "disclaimer": ACADEMIC_DISCLAIMER,
        "db_counts": db.get_table_counts(DB_PATH),
    }


@app.get("/api/dashboard/summary")
def dashboard_summary() -> Dict[str, Any]:
    alerts = db.fetch_alerts(50, DB_PATH)
    tasks = db.fetch_tasks(DB_PATH)
    reminders = db.fetch_reminders(DB_PATH)
    history = db.fetch_assistance_history(20, DB_PATH)
    decisions = db.fetch_ai_decisions(10, DB_PATH)

    return {
        "app": APP_NAME,
        "disclaimer": ACADEMIC_DISCLAIMER,
        "metrics": {
            "active_residents": len(sim.kb.residents),
            "caregivers_online": len(sim.kb.caregivers),
            "sensors_online": sum(1 for s in sim.kb.sensors.values() if s["status"] in {"online", "active"}),
            "total_sensors": len(sim.kb.sensors),
            "unacknowledged_alerts": sum(1 for a in alerts if not a["acknowledged"]),
            "pending_tasks": sum(1 for t in tasks if t["status"] in {"pending", "assigned", "in_progress"}),
            "completed_reminders": sum(1 for r in reminders if r["completed"]),
            "total_reminders": len(reminders),
            "ai_decisions_logged": db.get_table_counts(DB_PATH)["ai_decisions"],
            "kb_triples": len(sim.kb.triples),
        },
        "ml_accuracy_percent": sim.priority_model.metrics["accuracy_percent"],
        "recent_alerts": alerts[:5],
        "recent_history": history[:6],
        "latest_decision": decisions[0] if decisions else None,
        "simulation": {
            "running": sim.running,
            "speed": sim.speed,
            "tick_count": sim.tick_count,
            "active_route": sim.active_route,
        },
    }


# ---------------------------------------------------------------------------
# Smart Home State & Simulation Endpoints
# ---------------------------------------------------------------------------

@app.get("/api/home/state")
def get_home_state() -> Dict[str, Any]:
    return sim.get_state()


@app.get("/api/simulation/scenarios")
def list_simulation_scenarios() -> Dict[str, Any]:
    return {"scenarios": sim.get_scenarios()}


@app.post("/api/simulation/run-scenario")
async def run_simulation_scenario(req: SimulationScenarioRequest) -> Dict[str, Any]:
    try:
        decision = sim.run_scenario(req.scenario_id, req.resident_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    await ws_manager.broadcast({
        "type": "decision_event",
        "decision": decision,
        "state": sim.get_state(),
    })
    return decision


@app.post("/api/simulation/control")
async def control_simulation(req: SimulationControlRequest) -> Dict[str, Any]:
    state = sim.control(req.action, req.speed)
    await ws_manager.broadcast({"type": "simulation_state", "state": state})
    return state


@app.post("/api/simulation/obstacle")
async def toggle_obstacle(room_a: str, room_b: str, blocked: bool) -> Dict[str, Any]:
    updated = sim.kb.set_edge_obstacle(room_a, room_b, blocked)
    if not updated:
        raise HTTPException(status_code=404, detail=f"No corridor edge found between '{room_a}' and '{room_b}'.")
    state = sim.get_state()
    await ws_manager.broadcast({"type": "simulation_state", "state": state})
    return {"updated": True, "room_a": room_a, "room_b": room_b, "blocked": blocked}


@app.post("/api/events")
async def ingest_sensor_event(event: SensorEventCreate) -> Dict[str, Any]:
    if event.room_id not in sim.kb.rooms:
        raise HTTPException(status_code=400, detail=f"Unknown room_id: '{event.room_id}'.")
    decision = sim.run_event_pipeline(event.model_dump())
    await ws_manager.broadcast({
        "type": "decision_event",
        "decision": decision,
        "state": sim.get_state(),
    })
    return decision


@app.get("/api/events")
def get_sensor_events(limit: int = 50) -> Dict[str, Any]:
    return {"events": db.fetch_sensor_events(limit, DB_PATH)}


@app.get("/api/history")
def get_assistance_history(limit: int = 50) -> Dict[str, Any]:
    return {"history": db.fetch_assistance_history(limit, DB_PATH)}


@app.get("/api/alerts")
def get_alerts(limit: int = 50) -> Dict[str, Any]:
    return {"alerts": db.fetch_alerts(limit, DB_PATH)}


@app.post("/api/alerts/{alert_id}/acknowledge")
def ack_alert(alert_id: int) -> Dict[str, Any]:
    ok = db.acknowledge_alert(alert_id, DB_PATH)
    if not ok:
        raise HTTPException(status_code=404, detail="Alert not found.")
    return {"acknowledged": True, "alert_id": alert_id}


# ---------------------------------------------------------------------------
# Reminders & Routines CRUD
# ---------------------------------------------------------------------------

@app.get("/api/reminders")
def get_reminders() -> Dict[str, Any]:
    return {"reminders": db.fetch_reminders(DB_PATH)}


@app.post("/api/reminders", status_code=201)
def create_reminder(rem: ReminderCreate) -> Dict[str, Any]:
    rid = db.insert_reminder(rem.model_dump(), DB_PATH)
    return {"id": rid, **rem.model_dump(), "completed": False}


@app.patch("/api/reminders/{reminder_id}")
def patch_reminder(reminder_id: int, updates: ReminderUpdate) -> Dict[str, Any]:
    updated = db.update_reminder(reminder_id, updates.model_dump(exclude_none=True), DB_PATH)
    if not updated:
        raise HTTPException(status_code=404, detail="Reminder not found or no fields provided.")
    return updated


@app.delete("/api/reminders/{reminder_id}")
def remove_reminder(reminder_id: int) -> Dict[str, Any]:
    ok = db.delete_reminder(reminder_id, DB_PATH)
    if not ok:
        raise HTTPException(status_code=404, detail="Reminder not found.")
    return {"deleted": True, "id": reminder_id}


# ---------------------------------------------------------------------------
# Caregiver Tasks CRUD
# ---------------------------------------------------------------------------

@app.get("/api/tasks")
def get_tasks() -> Dict[str, Any]:
    return {"tasks": db.fetch_tasks(DB_PATH)}


@app.post("/api/tasks", status_code=201)
def create_task(task: TaskCreate) -> Dict[str, Any]:
    tid = db.insert_task(task.model_dump(), DB_PATH)
    return {"id": tid, **task.model_dump(), "status": "pending"}


@app.patch("/api/tasks/{task_id}")
def patch_task(task_id: int, updates: TaskStatusUpdate) -> Dict[str, Any]:
    updated = db.update_task_status(task_id, updates.status, updates.caregiver_id, DB_PATH)
    if not updated:
        raise HTTPException(status_code=404, detail="Task not found.")
    return updated


# ---------------------------------------------------------------------------
# AI Decisions Audit Log
# ---------------------------------------------------------------------------

@app.get("/api/ai/decisions")
def get_ai_decisions(limit: int = 25) -> Dict[str, Any]:
    return {"decisions": db.fetch_ai_decisions(limit, DB_PATH)}


# ---------------------------------------------------------------------------
# FAI Modules I – IX Lab Endpoints
# ---------------------------------------------------------------------------

@app.get("/api/ai/module1/peas")
def module1_peas() -> Dict[str, Any]:
    return {
        "module": "I",
        "title": "Intelligent Agent Architecture & PEAS",
        "peas": sim.agent.get_peas(),
        "pipeline_stages": [
            "Perception",
            "Knowledge Base",
            "Inference",
            "Uncertainty Handling",
            "Decision-Making",
            "Planning",
            "Action",
            "Feedback",
        ],
    }


@app.post("/api/ai/navigate")
def ai_navigate(req: NavigationRequest) -> Dict[str, Any]:
    try:
        if req.algorithm == "ucs":
            primary = uniform_cost_search(sim.kb, req.start_room, req.goal_room, req.avoid_obstacles)
            comparison = astar_search(sim.kb, req.start_room, req.goal_room, req.avoid_obstacles)
        else:
            primary = astar_search(sim.kb, req.start_room, req.goal_room, req.avoid_obstacles)
            comparison = uniform_cost_search(sim.kb, req.start_room, req.goal_room, req.avoid_obstacles)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    return {"result": primary, "comparison": comparison}


@app.get("/api/ai/module4/defaults")
def module4_defaults() -> Dict[str, Any]:
    return {"tasks": default_csp_tasks(), "caregivers": default_csp_caregivers()}


@app.post("/api/ai/module4/schedule")
def module4_schedule(req: CSPScheduleRequest) -> Dict[str, Any]:
    tasks = [t.model_dump() for t in req.tasks] if req.tasks is not None else None
    caregivers = [c.model_dump() for c in req.caregivers] if req.caregivers is not None else None
    return solve_caregiver_schedule(tasks, caregivers)


@app.get("/api/ai/module5/rules")
def module5_rules() -> Dict[str, Any]:
    return {"rules": list_rules()}


@app.post("/api/ai/module5/infer")
def module5_infer(req: InferenceRequest) -> Dict[str, Any]:
    return forward_chain(req.facts)


@app.get("/api/ai/module6/kb")
def module6_kb(subject: str | None = None, predicate: str | None = None) -> Dict[str, Any]:
    snapshot = sim.kb.export_snapshot()
    if subject or predicate:
        snapshot["filtered_triples"] = sim.kb.query(subject=subject, predicate=predicate)
    snapshot["stats"] = sim.kb.get_summary_stats()
    return snapshot


@app.post("/api/ai/module6/facts", status_code=201)
def module6_add_fact(fact: KnowledgeFactAdd) -> Dict[str, Any]:
    triple = sim.kb.add_triple(fact.subject, fact.predicate, fact.object, fact.source, fact.confidence)
    return {"added": triple, "total_triples": len(sim.kb.triples)}


@app.get("/api/ai/module7/actions")
def module7_actions() -> Dict[str, Any]:
    return {"actions": list_actions()}


@app.post("/api/ai/module7/plan")
def module7_plan(req: PlanningRequest) -> Dict[str, Any]:
    return plan_assistance_sequence(req.initial_facts, req.goal_facts)


@app.get("/api/ai/module8/cpt")
def module8_cpt() -> Dict[str, Any]:
    return list_cpt()


@app.post("/api/ai/module8/bayesian")
def module8_bayesian(req: BayesianRequest) -> Dict[str, Any]:
    return compute_bayesian_posterior(req.evidence)


@app.get("/api/ai/module9/model")
def module9_model() -> Dict[str, Any]:
    return sim.priority_model.get_summary()


@app.post("/api/ai/module9/predict")
def module9_predict(req: PriorityPredictionRequest) -> Dict[str, Any]:
    return sim.priority_model.predict(**req.model_dump())


# ---------------------------------------------------------------------------
# Analytics Endpoint
# ---------------------------------------------------------------------------

@app.get("/api/analytics")
def get_analytics() -> Dict[str, Any]:
    events = db.fetch_sensor_events(200, DB_PATH)
    history = db.fetch_assistance_history(200, DB_PATH)
    alerts = db.fetch_alerts(200, DB_PATH)
    tasks = db.fetch_tasks(DB_PATH)

    by_room: Dict[str, int] = {rid: 0 for rid in sim.kb.rooms.keys()}
    for ev in events:
        if ev["room_id"] in by_room:
            by_room[ev["room_id"]] += 1

    by_priority: Dict[str, int] = {"low": 0, "medium": 0, "high": 0}
    for t in tasks:
        lbl = t.get("priority_label", "medium").lower()
        by_priority[lbl] = by_priority.get(lbl, 0) + 1

    by_status: Dict[str, int] = {}
    for t in tasks:
        st = t.get("status", "pending")
        by_status[st] = by_status.get(st, 0) + 1

    return {
        "events_by_room": [
            {"room_id": rid, "room_name": sim.kb.rooms[rid].name, "count": cnt}
            for rid, cnt in by_room.items()
        ],
        "tasks_by_priority": [
            {"priority": k, "count": v} for k, v in by_priority.items()
        ],
        "tasks_by_status": [
            {"status": k, "count": v} for k, v in by_status.items()
        ],
        "alerts_summary": {
            "total": len(alerts),
            "unacknowledged": sum(1 for a in alerts if not a["acknowledged"]),
            "high": sum(1 for a in alerts if a["severity"] == "high"),
            "medium": sum(1 for a in alerts if a["severity"] == "medium"),
            "low": sum(1 for a in alerts if a["severity"] == "low"),
        },
        "ml_summary": sim.priority_model.metrics,
        "assistance_count": len(history),
    }


# ---------------------------------------------------------------------------
# WebSocket Live Stream
# ---------------------------------------------------------------------------

@app.websocket("/ws/live")
async def websocket_live(websocket: WebSocket) -> None:
    await ws_manager.connect(websocket)
    try:
        await websocket.send_json({
            "type": "initial_state",
            "state": sim.get_state(),
        })
        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type")
            if msg_type == "ping":
                await websocket.send_json({"type": "pong"})
            elif msg_type == "request_state":
                await websocket.send_json({"type": "simulation_state", "state": sim.get_state()})
            await asyncio.sleep(0)
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception:
        ws_manager.disconnect(websocket)
