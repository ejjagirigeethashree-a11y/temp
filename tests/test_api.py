"""Integration tests for FastAPI REST endpoints, WebSocket stream, and end-to-end scenario."""

from fastapi.testclient import TestClient

from backend.main import app


def test_health_and_dashboard():
    with TestClient(app) as client:
        r = client.get("/api/health")
        assert r.status_code == 200
        assert r.json()["status"] == "ok"

        d = client.get("/api/dashboard/summary")
        assert d.status_code == 200
        data = d.json()
        assert data["metrics"]["sensors_online"] >= 10
        assert data["ml_accuracy_percent"] >= 70.0


def test_end_to_end_scenario_and_persistence():
    with TestClient(app) as client:
        scenarios = client.get("/api/simulation/scenarios")
        assert scenarios.status_code == 200
        assert len(scenarios.json()["scenarios"]) >= 4

        run = client.post(
            "/api/simulation/run-scenario",
            json={"scenario_id": "kitchen_stove_warmth", "resident_id": "res_1"},
        )
        assert run.status_code == 200
        payload = run.json()
        assert "decision_id" in payload
        assert payload["pipeline"]["planning"]["selected_route"]["found"] is True

        # Invalid scenario returns 400
        bad = client.post(
            "/api/simulation/run-scenario",
            json={"scenario_id": "does_not_exist"},
        )
        assert bad.status_code == 400

        # Decision is persisted in SQLite
        decisions = client.get("/api/ai/decisions").json()["decisions"]
        assert len(decisions) >= 1


def test_reminders_crud():
    with TestClient(app) as client:
        created = client.post(
            "/api/reminders",
            json={
                "resident_id": "res_1",
                "title": "Pytest Evening Tea",
                "category": "comfort",
                "scheduled_time": "17:00",
                "room_id": "living_room",
            },
        )
        assert created.status_code == 201
        rid = created.json()["id"]

        patched = client.patch(f"/api/reminders/{rid}", json={"completed": True})
        assert patched.status_code == 200
        assert patched.json()["completed"] is True

        deleted = client.delete(f"/api/reminders/{rid}")
        assert deleted.status_code == 200
        assert deleted.json()["deleted"] is True


def test_ai_lab_endpoints():
    with TestClient(app) as client:
        assert client.get("/api/ai/module1/peas").status_code == 200

        nav = client.post("/api/ai/navigate", json={"start_room": "living_room", "goal_room": "bathroom", "algorithm": "astar"})
        assert nav.status_code == 200
        assert nav.json()["result"]["found"] is True

        bad_nav = client.post("/api/ai/navigate", json={"start_room": "living_room", "goal_room": "invalid_room"})
        assert bad_nav.status_code == 400

        assert client.post("/api/ai/module4/schedule", json={}).status_code == 200
        assert client.post("/api/ai/module5/infer", json={"facts": ["nighttime", "hallway_motion_detected"]}).status_code == 200
        assert client.get("/api/ai/module6/kb").status_code == 200
        assert client.post("/api/ai/module7/plan", json={"initial_facts": ["event_received"], "goal_facts": ["event_logged"]}).status_code == 200
        assert client.post("/api/ai/module8/bayesian", json={"evidence": {"routine_missed": True}}).status_code == 200
        assert client.get("/api/ai/module9/model").status_code == 200
        assert client.post(
            "/api/ai/module9/predict",
            json={
                "inactivity_minutes": 40,
                "sensor_anomaly_score": 0.7,
                "routine_missed": 1,
                "bayesian_posterior": 0.65,
                "nighttime": 0,
                "caregiver_distance_m": 6.5,
            },
        ).status_code == 200


def test_websocket_live_stream():
    with TestClient(app) as client:
        with client.websocket_connect("/ws/live") as ws:
            initial = ws.receive_json()
            assert initial["type"] == "initial_state"
            assert "kb_snapshot" in initial["state"]

            ws.send_json({"type": "ping"})
            pong = ws.receive_json()
            assert pong["type"] == "pong"
