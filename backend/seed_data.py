"""Synthetic seed data for Silver Assist AI initial academic demonstration."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from pathlib import Path

from .config import DB_PATH
from . import database as db


def seed_if_empty(db_path: Path = DB_PATH) -> None:
    counts = db.get_table_counts(db_path)
    if counts["reminders"] > 0 or counts["caregiver_tasks"] > 0:
        return

    now = datetime.now(timezone.utc)

    # Seed daily reminders and routines (non-medical)
    reminders = [
        {"resident_id": "res_1", "title": "Morning Hydration Glass", "category": "hydration", "scheduled_time": "08:30", "room_id": "kitchen", "recurrence": "daily", "completed": True, "notes": "Warm water or herbal tea preferred."},
        {"resident_id": "res_1", "title": "Living Room Stretch Break", "category": "mobility", "scheduled_time": "11:00", "room_id": "living_room", "recurrence": "daily", "completed": False, "notes": "Gentle 10-minute chair stretch."},
        {"resident_id": "res_1", "title": "Afternoon Tea & Reading", "category": "comfort", "scheduled_time": "15:30", "room_id": "living_room", "recurrence": "daily", "completed": False, "notes": "Dim harsh overhead glare."},
        {"resident_id": "res_2", "title": "Evening Room Wind-Down", "category": "routine", "scheduled_time": "21:00", "room_id": "bedroom", "recurrence": "daily", "completed": False, "notes": "Verify hallway nightlight sensor."},
        {"resident_id": "res_2", "title": "Morning Breakfast Routine", "category": "routine", "scheduled_time": "09:00", "room_id": "kitchen", "recurrence": "daily", "completed": True, "notes": "Check toaster/kettle idle state afterwards."},
    ]
    for rem in reminders:
        db.insert_reminder(rem, db_path)

    # Seed caregiver tasks
    tasks = [
        {"title": "Morning Hydration Check (Kitchen)", "resident_id": "res_1", "room_id": "kitchen", "required_skill": "hydration", "priority_label": "medium", "priority_score": 3, "scheduled_slot": 0, "caregiver_id": "cg_1", "status": "completed", "reason": "Scheduled morning routine support."},
        {"title": "Assisted Midday Walk (Living Room)", "resident_id": "res_1", "room_id": "living_room", "required_skill": "mobility", "priority_label": "high", "priority_score": 4, "scheduled_slot": 2, "caregiver_id": "cg_3", "status": "assigned", "reason": "Daily mobility support routine."},
        {"title": "Kitchen Appliance Safety Check", "resident_id": "res_1", "room_id": "kitchen", "required_skill": "kitchen", "priority_label": "medium", "priority_score": 3, "scheduled_slot": 1, "caregiver_id": "cg_2", "status": "pending", "reason": "Routine mid-morning thermal verification."},
        {"title": "Evening Comfort Check-In (Bedroom)", "resident_id": "res_2", "room_id": "bedroom", "required_skill": "comfort", "priority_label": "low", "priority_score": 2, "scheduled_slot": 4, "caregiver_id": "cg_1", "status": "pending", "reason": "Routine evening visit."},
    ]
    for task in tasks:
        db.insert_task(task, db_path)

    # Seed synthetic sensor events
    events = [
        {"timestamp": (now - timedelta(minutes=120)).isoformat(), "sensor_id": "sens_motion_kt", "event_type": "routine_activity", "room_id": "kitchen", "resident_id": "res_1", "value": 1.0, "confidence": 0.94, "metadata": {"note": "Morning kitchen movement"}},
        {"timestamp": (now - timedelta(minutes=75)).isoformat(), "sensor_id": "sens_motion_lr", "event_type": "chair_prolonged", "room_id": "living_room", "resident_id": "res_1", "value": 42.0, "confidence": 0.88, "metadata": {"inactivity_minutes": 42}},
        {"timestamp": (now - timedelta(minutes=30)).isoformat(), "sensor_id": "sens_bed_br", "event_type": "routine_activity", "room_id": "bedroom", "resident_id": "res_2", "value": 1.0, "confidence": 0.91, "metadata": {"note": "Mid-morning rest"}},
    ]
    for ev in events:
        db.insert_sensor_event(ev, db_path)

    # Seed alerts
    alerts = [
        {
            "timestamp": (now - timedelta(minutes=70)).isoformat(),
            "resident_id": "res_1",
            "room_id": "living_room",
            "severity": "medium",
            "title": "Prolonged Seating Interval (Simulated)",
            "description": "Armchair pressure remained active for 42 simulated minutes. Gentle hydration prompt suggested.",
            "posterior_probability": 0.56,
            "acknowledged": False,
        },
        {
            "timestamp": (now - timedelta(minutes=210)).isoformat(),
            "resident_id": "res_2",
            "room_id": "hallway",
            "severity": "low",
            "title": "Nighttime Corridor Motion (Simulated)",
            "description": "Gentle hallway lighting guidance activated automatically during overnight movement.",
            "posterior_probability": 0.41,
            "acknowledged": True,
        },
    ]
    for al in alerts:
        db.insert_alert(al, db_path)

    # Seed assistance history
    history = [
        {
            "timestamp": (now - timedelta(minutes=68)).isoformat(),
            "resident_id": "res_1",
            "room_id": "living_room",
            "event_type": "chair_prolonged",
            "task_title": "Offer Hydration & Comfort (Living Room)",
            "caregiver_id": "cg_1",
            "caregiver_name": "Maya Lin",
            "priority_label": "medium",
            "posterior_probability": 0.56,
            "route_path": ["kitchen", "hallway", "living_room"],
            "reasoning_summary": "Rule R2 matched prolonged seating + hydration interval. A* routed Maya Lin via hallway.",
            "status": "completed",
        },
        {
            "timestamp": (now - timedelta(minutes=205)).isoformat(),
            "resident_id": "res_2",
            "room_id": "hallway",
            "event_type": "hallway_night_motion",
            "task_title": "Guide With Smart Hallway Lighting (Hallway)",
            "caregiver_id": "cg_3",
            "caregiver_name": "Sofia Reyes",
            "priority_label": "low",
            "posterior_probability": 0.41,
            "route_path": ["living_room", "hallway"],
            "reasoning_summary": "Rule R3 activated gentle lighting guidance during nighttime corridor detection.",
            "status": "completed",
        },
    ]
    for h in history:
        db.insert_assistance_history(h, db_path)
