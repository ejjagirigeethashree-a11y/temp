"""SQLite database initialization and CRUD helper functions for Silver Assist AI."""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from .config import DB_PATH


def get_connection(db_path: Path = DB_PATH) -> sqlite3.Connection:
    conn = sqlite3.connect(str(db_path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db(db_path: Path = DB_PATH) -> None:
    db_path.parent.mkdir(parents=True, exist_ok=True)
    with get_connection(db_path) as conn:
        cur = conn.cursor()
        cur.executescript(
            """
            CREATE TABLE IF NOT EXISTS sensor_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                sensor_id TEXT NOT NULL,
                event_type TEXT NOT NULL,
                room_id TEXT NOT NULL,
                resident_id TEXT NOT NULL,
                value REAL NOT NULL,
                confidence REAL NOT NULL,
                metadata_json TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS assistance_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                resident_id TEXT NOT NULL,
                room_id TEXT NOT NULL,
                event_type TEXT NOT NULL,
                task_title TEXT NOT NULL,
                caregiver_id TEXT,
                caregiver_name TEXT,
                priority_label TEXT NOT NULL,
                posterior_probability REAL NOT NULL,
                route_path_json TEXT NOT NULL,
                reasoning_summary TEXT NOT NULL,
                status TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS alerts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                resident_id TEXT NOT NULL,
                room_id TEXT NOT NULL,
                severity TEXT NOT NULL,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                posterior_probability REAL NOT NULL,
                acknowledged INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS reminders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                resident_id TEXT NOT NULL,
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                scheduled_time TEXT NOT NULL,
                room_id TEXT NOT NULL,
                recurrence TEXT NOT NULL,
                completed INTEGER NOT NULL DEFAULT 0,
                notes TEXT NOT NULL DEFAULT ''
            );

            CREATE TABLE IF NOT EXISTS caregiver_tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT NOT NULL,
                title TEXT NOT NULL,
                resident_id TEXT NOT NULL,
                room_id TEXT NOT NULL,
                required_skill TEXT NOT NULL,
                priority_label TEXT NOT NULL,
                priority_score INTEGER NOT NULL,
                scheduled_slot INTEGER,
                caregiver_id TEXT,
                status TEXT NOT NULL DEFAULT 'pending',
                reason TEXT NOT NULL DEFAULT ''
            );

            CREATE TABLE IF NOT EXISTS ai_decisions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                resident_id TEXT NOT NULL,
                room_id TEXT NOT NULL,
                event_type TEXT NOT NULL,
                selected_algorithm TEXT NOT NULL,
                priority_label TEXT NOT NULL,
                posterior_probability REAL NOT NULL,
                reasoning_summary TEXT NOT NULL,
                payload_json TEXT NOT NULL
            );
            """
        )
        conn.commit()


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def insert_sensor_event(event: Dict[str, Any], db_path: Path = DB_PATH) -> int:
    with get_connection(db_path) as conn:
        cur = conn.execute(
            """
            INSERT INTO sensor_events
            (timestamp, sensor_id, event_type, room_id, resident_id, value, confidence, metadata_json)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                event.get("timestamp") or now_iso(),
                event["sensor_id"],
                event["event_type"],
                event["room_id"],
                event.get("resident_id", "res_1"),
                float(event.get("value", 1.0)),
                float(event.get("confidence", 0.85)),
                json.dumps(event.get("metadata", {})),
            ),
        )
        conn.commit()
        return int(cur.lastrowid)


def fetch_sensor_events(limit: int = 50, db_path: Path = DB_PATH) -> List[Dict[str, Any]]:
    with get_connection(db_path) as conn:
        rows = conn.execute(
            "SELECT * FROM sensor_events ORDER BY id DESC LIMIT ?", (limit,)
        ).fetchall()
    return [
        {
            **dict(r),
            "metadata": json.loads(r["metadata_json"]),
        }
        for r in rows
    ]


def insert_assistance_history(item: Dict[str, Any], db_path: Path = DB_PATH) -> int:
    with get_connection(db_path) as conn:
        cur = conn.execute(
            """
            INSERT INTO assistance_history
            (timestamp, resident_id, room_id, event_type, task_title, caregiver_id, caregiver_name,
             priority_label, posterior_probability, route_path_json, reasoning_summary, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                item.get("timestamp") or now_iso(),
                item["resident_id"],
                item["room_id"],
                item["event_type"],
                item["task_title"],
                item.get("caregiver_id"),
                item.get("caregiver_name"),
                item.get("priority_label", "medium"),
                float(item.get("posterior_probability", 0.0)),
                json.dumps(item.get("route_path", [])),
                item.get("reasoning_summary", ""),
                item.get("status", "completed"),
            ),
        )
        conn.commit()
        return int(cur.lastrowid)


def fetch_assistance_history(limit: int = 50, db_path: Path = DB_PATH) -> List[Dict[str, Any]]:
    with get_connection(db_path) as conn:
        rows = conn.execute(
            "SELECT * FROM assistance_history ORDER BY id DESC LIMIT ?", (limit,)
        ).fetchall()
    return [{**dict(r), "route_path": json.loads(r["route_path_json"])} for r in rows]


def insert_alert(alert: Dict[str, Any], db_path: Path = DB_PATH) -> int:
    with get_connection(db_path) as conn:
        cur = conn.execute(
            """
            INSERT INTO alerts
            (timestamp, resident_id, room_id, severity, title, description, posterior_probability, acknowledged)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                alert.get("timestamp") or now_iso(),
                alert["resident_id"],
                alert["room_id"],
                alert.get("severity", "medium"),
                alert["title"],
                alert["description"],
                float(alert.get("posterior_probability", 0.0)),
                int(bool(alert.get("acknowledged", False))),
            ),
        )
        conn.commit()
        return int(cur.lastrowid)


def fetch_alerts(limit: int = 50, db_path: Path = DB_PATH) -> List[Dict[str, Any]]:
    with get_connection(db_path) as conn:
        rows = conn.execute("SELECT * FROM alerts ORDER BY id DESC LIMIT ?", (limit,)).fetchall()
    return [{**dict(r), "acknowledged": bool(r["acknowledged"])} for r in rows]


def acknowledge_alert(alert_id: int, db_path: Path = DB_PATH) -> bool:
    with get_connection(db_path) as conn:
        cur = conn.execute("UPDATE alerts SET acknowledged = 1 WHERE id = ?", (alert_id,))
        conn.commit()
        return cur.rowcount > 0


def insert_reminder(rem: Dict[str, Any], db_path: Path = DB_PATH) -> int:
    with get_connection(db_path) as conn:
        cur = conn.execute(
            """
            INSERT INTO reminders
            (resident_id, title, category, scheduled_time, room_id, recurrence, completed, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                rem.get("resident_id", "res_1"),
                rem["title"],
                rem.get("category", "routine"),
                rem["scheduled_time"],
                rem.get("room_id", "living_room"),
                rem.get("recurrence", "daily"),
                int(bool(rem.get("completed", False))),
                rem.get("notes", ""),
            ),
        )
        conn.commit()
        return int(cur.lastrowid)


def fetch_reminders(db_path: Path = DB_PATH) -> List[Dict[str, Any]]:
    with get_connection(db_path) as conn:
        rows = conn.execute("SELECT * FROM reminders ORDER BY scheduled_time ASC, id ASC").fetchall()
    return [{**dict(r), "completed": bool(r["completed"])} for r in rows]


def update_reminder(rem_id: int, updates: Dict[str, Any], db_path: Path = DB_PATH) -> Optional[Dict[str, Any]]:
    fields = []
    values = []
    if "completed" in updates and updates["completed"] is not None:
        fields.append("completed = ?")
        values.append(int(bool(updates["completed"])))
    if "scheduled_time" in updates and updates["scheduled_time"] is not None:
        fields.append("scheduled_time = ?")
        values.append(updates["scheduled_time"])
    if "notes" in updates and updates["notes"] is not None:
        fields.append("notes = ?")
        values.append(updates["notes"])
    if not fields:
        return None
    values.append(rem_id)
    with get_connection(db_path) as conn:
        conn.execute(f"UPDATE reminders SET {', '.join(fields)} WHERE id = ?", values)
        conn.commit()
        row = conn.execute("SELECT * FROM reminders WHERE id = ?", (rem_id,)).fetchone()
    if not row:
        return None
    return {**dict(row), "completed": bool(row["completed"])}


def delete_reminder(rem_id: int, db_path: Path = DB_PATH) -> bool:
    with get_connection(db_path) as conn:
        cur = conn.execute("DELETE FROM reminders WHERE id = ?", (rem_id,))
        conn.commit()
        return cur.rowcount > 0


def insert_task(task: Dict[str, Any], db_path: Path = DB_PATH) -> int:
    with get_connection(db_path) as conn:
        cur = conn.execute(
            """
            INSERT INTO caregiver_tasks
            (created_at, title, resident_id, room_id, required_skill, priority_label,
             priority_score, scheduled_slot, caregiver_id, status, reason)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                task.get("created_at") or now_iso(),
                task["title"],
                task.get("resident_id", "res_1"),
                task.get("room_id", "living_room"),
                task.get("required_skill", "general"),
                task.get("priority_label", "medium"),
                int(task.get("priority_score", 3)),
                task.get("scheduled_slot"),
                task.get("caregiver_id"),
                task.get("status", "pending"),
                task.get("reason", ""),
            ),
        )
        conn.commit()
        return int(cur.lastrowid)


def fetch_tasks(db_path: Path = DB_PATH) -> List[Dict[str, Any]]:
    with get_connection(db_path) as conn:
        rows = conn.execute(
            "SELECT * FROM caregiver_tasks ORDER BY priority_score DESC, id DESC"
        ).fetchall()
    return [dict(r) for r in rows]


def update_task_status(
    task_id: int, status: str, caregiver_id: Optional[str] = None, db_path: Path = DB_PATH
) -> Optional[Dict[str, Any]]:
    with get_connection(db_path) as conn:
        if caregiver_id is not None:
            conn.execute(
                "UPDATE caregiver_tasks SET status = ?, caregiver_id = ? WHERE id = ?",
                (status, caregiver_id, task_id),
            )
        else:
            conn.execute(
                "UPDATE caregiver_tasks SET status = ? WHERE id = ?",
                (status, task_id),
            )
        conn.commit()
        row = conn.execute("SELECT * FROM caregiver_tasks WHERE id = ?", (task_id,)).fetchone()
    return dict(row) if row else None


def insert_ai_decision(decision: Dict[str, Any], db_path: Path = DB_PATH) -> int:
    with get_connection(db_path) as conn:
        cur = conn.execute(
            """
            INSERT INTO ai_decisions
            (timestamp, resident_id, room_id, event_type, selected_algorithm,
             priority_label, posterior_probability, reasoning_summary, payload_json)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                decision.get("timestamp") or now_iso(),
                decision["resident_id"],
                decision["room_id"],
                decision["event_type"],
                decision["selected_algorithm"],
                decision["priority_label"],
                float(decision["posterior_probability"]),
                decision["reasoning_summary"],
                json.dumps(decision["payload"]),
            ),
        )
        conn.commit()
        return int(cur.lastrowid)


def fetch_ai_decisions(limit: int = 25, db_path: Path = DB_PATH) -> List[Dict[str, Any]]:
    with get_connection(db_path) as conn:
        rows = conn.execute(
            "SELECT * FROM ai_decisions ORDER BY id DESC LIMIT ?", (limit,)
        ).fetchall()
    return [{**dict(r), "payload": json.loads(r["payload_json"])} for r in rows]


def get_active_caregiver_workloads(db_path: Path = DB_PATH) -> Dict[str, int]:
    """Count only active (unresolved) tasks per caregiver from SQLite."""
    with get_connection(db_path) as conn:
        rows = conn.execute(
            """
            SELECT caregiver_id, COUNT(*) AS cnt
            FROM caregiver_tasks
            WHERE caregiver_id IS NOT NULL
              AND status IN ('pending', 'assigned', 'in_progress')
            GROUP BY caregiver_id
            """
        ).fetchall()
    return {str(r["caregiver_id"]): int(r["cnt"]) for r in rows}


def find_active_duplicate_task(
    title: str,
    room_id: str,
    resident_id: str,
    db_path: Path = DB_PATH,
) -> Optional[Dict[str, Any]]:
    """Return an existing unresolved task matching (title, room_id, resident_id) if one exists."""
    with get_connection(db_path) as conn:
        row = conn.execute(
            """
            SELECT * FROM caregiver_tasks
            WHERE title = ?
              AND room_id = ?
              AND resident_id = ?
              AND status IN ('pending', 'assigned', 'in_progress')
            ORDER BY id DESC
            LIMIT 1
            """,
            (title, room_id, resident_id),
        ).fetchone()
    return dict(row) if row else None


def get_table_counts(db_path: Path = DB_PATH) -> Dict[str, int]:
    tables = [
        "sensor_events",
        "assistance_history",
        "alerts",
        "reminders",
        "caregiver_tasks",
        "ai_decisions",
    ]
    counts: Dict[str, int] = {}
    with get_connection(db_path) as conn:
        for tbl in tables:
            counts[tbl] = int(conn.execute(f"SELECT COUNT(*) FROM {tbl}").fetchone()[0])
    return counts
