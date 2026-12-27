"""Module VI: Structured Knowledge Base representing residents, rooms,
indoor navigation graph, routines, sensors, caregivers, and assistance tasks.
"""

from __future__ import annotations

from dataclasses import dataclass, field, asdict
from typing import Any, Dict, List, Optional, Set, Tuple
import copy


@dataclass
class RoomNode:
    room_id: str
    name: str
    x: float  # 3D world X (meters)
    z: float  # 3D world Z (meters)
    width: float
    depth: float
    floor_color: str
    description: str
    room_type: str
    sensors: List[str] = field(default_factory=list)


@dataclass
class GraphEdge:
    from_room: str
    to_room: str
    distance: float  # meters / base cost
    traversal_cost: float  # weighted cost (e.g., narrow doorway, floor type)
    has_obstacle: bool = False
    label: str = ""


class KnowledgeBase:
    """Semantic knowledge base for the Silver Assist AI smart home."""

    def __init__(self) -> None:
        self.rooms: Dict[str, RoomNode] = {}
        self.edges: List[GraphEdge] = []
        self.residents: Dict[str, Dict[str, Any]] = {}
        self.caregivers: Dict[str, Dict[str, Any]] = {}
        self.sensors: Dict[str, Dict[str, Any]] = {}
        self.routines: List[Dict[str, Any]] = []
        self.triples: List[Dict[str, Any]] = []
        self.task_templates: Dict[str, Dict[str, Any]] = {}
        self._load_default_ontology()

    def _load_default_ontology(self) -> None:
        # 5 core smart home rooms matching the 3D spatial layout
        default_rooms = [
            RoomNode(
                room_id="living_room",
                name="Living Room",
                x=-4.0,
                z=2.5,
                width=6.0,
                depth=5.0,
                floor_color="#1c2a3a",
                description="Primary lounge area with seating, smart TV, and ambient light sensors.",
                room_type="common",
                sensors=["sens_motion_lr", "sens_ambient_lr", "sens_chair_lr"],
            ),
            RoomNode(
                room_id="hallway",
                name="Hallway",
                x=0.5,
                z=0.0,
                width=3.2,
                depth=8.0,
                floor_color="#162230",
                description="Central corridor connecting all rooms with doorway transition sensors.",
                room_type="corridor",
                sensors=["sens_motion_hw", "sens_door_main"],
            ),
            RoomNode(
                room_id="kitchen",
                name="Kitchen",
                x=5.0,
                z=2.5,
                width=5.6,
                depth=5.0,
                floor_color="#1a2936",
                description="Compact smart kitchen with stove proximity, fridge door, and motion sensors.",
                room_type="utility",
                sensors=["sens_motion_kt", "sens_fridge_kt", "sens_temp_kt"],
            ),
            RoomNode(
                room_id="bedroom",
                name="Bedroom",
                x=-4.0,
                z=-3.0,
                width=6.0,
                depth=5.2,
                floor_color="#182534",
                description="Quiet resting suite with bed presence, nightstand lamp, and sleep-pattern monitor.",
                room_type="private",
                sensors=["sens_bed_br", "sens_motion_br", "sens_night_br"],
            ),
            RoomNode(
                room_id="bathroom",
                name="Bathroom",
                x=5.0,
                z=-3.0,
                width=5.6,
                depth=5.2,
                floor_color="#152635",
                description="Accessible bathroom with non-slip flooring, humidity, and entry-exit sensors.",
                room_type="private",
                sensors=["sens_motion_bt", "sens_humidity_bt", "sens_door_bt"],
            ),
        ]
        for r in default_rooms:
            self.rooms[r.room_id] = r

        # Bidirectional weighted indoor navigation graph
        edge_specs: List[Tuple[str, str, float, float, str]] = [
            ("living_room", "hallway", 4.5, 4.5, "Main archway"),
            ("bedroom", "hallway", 5.0, 5.2, "Bedroom door"),
            ("kitchen", "hallway", 4.8, 5.0, "Kitchen pass-through"),
            ("bathroom", "hallway", 5.2, 6.0, "Accessible bath door"),
            # Direct secondary path (longer but avoids hallway congestion)
            ("living_room", "bedroom", 5.5, 6.8, "Pocket door corridor"),
            ("kitchen", "bathroom", 5.5, 7.2, "Utility rear passage"),
        ]
        for u, v, dist, cost, label in edge_specs:
            self.edges.append(GraphEdge(u, v, dist, cost, False, label))
            self.edges.append(GraphEdge(v, u, dist, cost, False, label))

        self.residents = {
            "res_1": {
                "resident_id": "res_1",
                "name": "Eleanor Vance",
                "age": 78,
                "current_room": "living_room",
                "status": "active",
                "mobility_profile": "steady_with_cane",
                "preferences": ["warm_lighting", "gentle_chime", "afternoon_tea"],
                "synthetic_profile": True,
            },
            "res_2": {
                "resident_id": "res_2",
                "name": "Arthur Patel",
                "age": 82,
                "current_room": "bedroom",
                "status": "resting",
                "mobility_profile": "walker_assisted",
                "preferences": ["low_volume_alerts", "bright_hallway_night"],
                "synthetic_profile": True,
            },
        }

        self.caregivers = {
            "cg_1": {
                "caregiver_id": "cg_1",
                "name": "Maya Lin",
                "role": "Primary Care Assistant",
                "skills": ["general", "mobility", "hydration", "comfort", "safety_check"],
                "current_room": "kitchen",
                "available_slots": [0, 1, 2, 3, 4, 5],
                "max_tasks": 4,
                "status": "available",
            },
            "cg_2": {
                "caregiver_id": "cg_2",
                "name": "David Brooks",
                "role": "Home Support Aide",
                "skills": ["general", "kitchen", "routine", "safety_check"],
                "current_room": "hallway",
                "available_slots": [1, 2, 3, 4, 5],
                "max_tasks": 3,
                "status": "available",
            },
            "cg_3": {
                "caregiver_id": "cg_3",
                "name": "Sofia Reyes",
                "role": "Evening Care Coordinator",
                "skills": ["general", "mobility", "comfort", "routine", "hydration"],
                "current_room": "living_room",
                "available_slots": [0, 2, 3, 4, 5],
                "max_tasks": 4,
                "status": "available",
            },
        }

        self.sensors = {
            "sens_motion_lr": {"sensor_id": "sens_motion_lr", "name": "Living Room Motion", "type": "motion", "room_id": "living_room", "status": "online", "battery": 94, "last_value": 1.0, "reliability": 0.92},
            "sens_ambient_lr": {"sensor_id": "sens_ambient_lr", "name": "Living Room Light", "type": "light", "room_id": "living_room", "status": "online", "battery": 88, "last_value": 320.0, "reliability": 0.96},
            "sens_chair_lr": {"sensor_id": "sens_chair_lr", "name": "Armchair Pressure", "type": "pressure", "room_id": "living_room", "status": "online", "battery": 81, "last_value": 0.0, "reliability": 0.89},
            "sens_motion_hw": {"sensor_id": "sens_motion_hw", "name": "Hallway Motion", "type": "motion", "room_id": "hallway", "status": "online", "battery": 91, "last_value": 0.0, "reliability": 0.93},
            "sens_door_main": {"sensor_id": "sens_door_main", "name": "Entry Door Contact", "type": "contact", "room_id": "hallway", "status": "online", "battery": 97, "last_value": 0.0, "reliability": 0.98},
            "sens_motion_kt": {"sensor_id": "sens_motion_kt", "name": "Kitchen Motion", "type": "motion", "room_id": "kitchen", "status": "online", "battery": 86, "last_value": 1.0, "reliability": 0.91},
            "sens_fridge_kt": {"sensor_id": "sens_fridge_kt", "name": "Fridge Door Sensor", "type": "contact", "room_id": "kitchen", "status": "online", "battery": 79, "last_value": 0.0, "reliability": 0.95},
            "sens_temp_kt": {"sensor_id": "sens_temp_kt", "name": "Stove Area Thermal", "type": "thermal", "room_id": "kitchen", "status": "online", "battery": 90, "last_value": 23.5, "reliability": 0.90},
            "sens_bed_br": {"sensor_id": "sens_bed_br", "name": "Bed Presence Pad", "type": "pressure", "room_id": "bedroom", "status": "online", "battery": 84, "last_value": 0.0, "reliability": 0.88},
            "sens_motion_br": {"sensor_id": "sens_motion_br", "name": "Bedroom Motion", "type": "motion", "room_id": "bedroom", "status": "online", "battery": 93, "last_value": 0.0, "reliability": 0.92},
            "sens_night_br": {"sensor_id": "sens_night_br", "name": "Nightstand Lamp Sensor", "type": "light", "room_id": "bedroom", "status": "online", "battery": 95, "last_value": 45.0, "reliability": 0.97},
            "sens_motion_bt": {"sensor_id": "sens_motion_bt", "name": "Bathroom Motion", "type": "motion", "room_id": "bathroom", "status": "online", "battery": 77, "last_value": 0.0, "reliability": 0.87},
            "sens_humidity_bt": {"sensor_id": "sens_humidity_bt", "name": "Bathroom Humidity", "type": "humidity", "room_id": "bathroom", "status": "online", "battery": 82, "last_value": 48.0, "reliability": 0.94},
            "sens_door_bt": {"sensor_id": "sens_door_bt", "name": "Bathroom Door Contact", "type": "contact", "room_id": "bathroom", "status": "online", "battery": 89, "last_value": 0.0, "reliability": 0.96},
        }

        self.routines = [
            {"routine_id": "rt_1", "resident_id": "res_1", "title": "Morning Hydration Check", "room_id": "kitchen", "time": "08:30", "category": "hydration"},
            {"routine_id": "rt_2", "resident_id": "res_1", "title": "Midday Stretch & Walk", "room_id": "living_room", "time": "11:00", "category": "mobility"},
            {"routine_id": "rt_3", "resident_id": "res_1", "title": "Afternoon Tea Break", "room_id": "kitchen", "time": "15:30", "category": "comfort"},
            {"routine_id": "rt_4", "resident_id": "res_2", "title": "Evening Rest Preparation", "room_id": "bedroom", "time": "21:00", "category": "routine"},
        ]

        self.task_templates = {
            "assist_check_in": {
                "title": "Friendly Check-In Visit",
                "required_skill": "safety_check",
                "duration_slots": 1,
                "goal_facts": ["resident_checked_in", "comfort_confirmed", "event_logged"],
            },
            "hydration_prompt": {
                "title": "Offer Hydration & Comfort",
                "required_skill": "hydration",
                "duration_slots": 1,
                "goal_facts": ["hydration_offered", "comfort_confirmed", "event_logged"],
            },
            "lighting_guidance": {
                "title": "Guide With Smart Hallway Lighting",
                "required_skill": "mobility",
                "duration_slots": 1,
                "goal_facts": ["lights_adjusted", "path_guided", "event_logged"],
            },
            "kitchen_safety_check": {
                "title": "Verify Kitchen Appliance Idle State",
                "required_skill": "kitchen",
                "duration_slots": 1,
                "goal_facts": ["appliance_verified", "resident_checked_in", "event_logged"],
            },
            "routine_reminder_support": {
                "title": "Assist With Scheduled Routine",
                "required_skill": "routine",
                "duration_slots": 1,
                "goal_facts": ["reminder_delivered", "comfort_confirmed", "event_logged"],
            },
        }

        # Populate semantic triples (subject, predicate, object)
        for r in default_rooms:
            self.add_triple(r.room_id, "is_a", "Room", "ontology")
            for s_id in r.sensors:
                self.add_triple(s_id, "located_in", r.room_id, "ontology")
        for edge in self.edges:
            self.add_triple(edge.from_room, "connected_to", edge.to_room, "topology")
        for res_id, res in self.residents.items():
            self.add_triple(res_id, "is_a", "Resident", "ontology")
            self.add_triple(res_id, "currently_in", res["current_room"], "state")
        for cg_id, cg in self.caregivers.items():
            self.add_triple(cg_id, "is_a", "Caregiver", "ontology")
            self.add_triple(cg_id, "currently_in", cg["current_room"], "state")
            for skill in cg["skills"]:
                self.add_triple(cg_id, "has_skill", skill, "ontology")
        for rt in self.routines:
            self.add_triple(rt["routine_id"], "scheduled_for", rt["resident_id"], "routine")
            self.add_triple(rt["routine_id"], "takes_place_in", rt["room_id"], "routine")

    def add_triple(
        self,
        subject: str,
        predicate: str,
        obj: str,
        source: str = "manual",
        confidence: float = 1.0,
    ) -> Dict[str, Any]:
        # Replace existing state triple if same subject+predicate for single-valued state predicates
        if predicate in {"currently_in", "status"}:
            self.triples = [
                t for t in self.triples if not (t["subject"] == subject and t["predicate"] == predicate)
            ]
        triple = {
            "subject": subject,
            "predicate": predicate,
            "object": obj,
            "source": source,
            "confidence": round(float(confidence), 3),
        }
        if triple not in self.triples:
            self.triples.append(triple)
        return triple

    def query(
        self,
        subject: Optional[str] = None,
        predicate: Optional[str] = None,
        obj: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        results = []
        for t in self.triples:
            if subject and t["subject"] != subject:
                continue
            if predicate and t["predicate"] != predicate:
                continue
            if obj and t["object"] != obj:
                continue
            results.append(t)
        return results

    def get_neighbors(self, room_id: str, avoid_obstacles: bool = True) -> List[GraphEdge]:
        neighbors = []
        for edge in self.edges:
            if edge.from_room == room_id:
                if avoid_obstacles and edge.has_obstacle:
                    continue
                neighbors.append(edge)
        return neighbors

    def set_edge_obstacle(self, room_a: str, room_b: str, blocked: bool) -> bool:
        updated = False
        for edge in self.edges:
            if (edge.from_room == room_a and edge.to_room == room_b) or (
                edge.from_room == room_b and edge.to_room == room_a
            ):
                edge.has_obstacle = blocked
                updated = True
        return updated

    def room_distance(self, room_a: str, room_b: str) -> float:
        """Straight-line Euclidean distance between two room centers (admissible heuristic for A*)."""
        ra = self.rooms.get(room_a)
        rb = self.rooms.get(room_b)
        if not ra or not rb:
            raise ValueError(f"Unknown room(s): {room_a}, {room_b}")
        dx = ra.x - rb.x
        dz = ra.z - rb.z
        return (dx * dx + dz * dz) ** 0.5

    def update_resident_room(self, resident_id: str, room_id: str) -> None:
        if resident_id in self.residents and room_id in self.rooms:
            self.residents[resident_id]["current_room"] = room_id
            self.add_triple(resident_id, "currently_in", room_id, "simulation")

    def update_caregiver_room(self, caregiver_id: str, room_id: str) -> None:
        if caregiver_id in self.caregivers and room_id in self.rooms:
            self.caregivers[caregiver_id]["current_room"] = room_id
            self.add_triple(caregiver_id, "currently_in", room_id, "simulation")

    def update_sensor_reading(self, sensor_id: str, value: float, status: str = "online") -> None:
        if sensor_id in self.sensors:
            self.sensors[sensor_id]["last_value"] = value
            self.sensors[sensor_id]["status"] = status

    def export_snapshot(self) -> Dict[str, Any]:
        return {
            "rooms": {k: asdict(v) for k, v in self.rooms.items()},
            "edges": [asdict(e) for e in self.edges],
            "residents": copy.deepcopy(self.residents),
            "caregivers": copy.deepcopy(self.caregivers),
            "sensors": copy.deepcopy(self.sensors),
            "routines": copy.deepcopy(self.routines),
            "task_templates": copy.deepcopy(self.task_templates),
            "triple_count": len(self.triples),
            "triples": copy.deepcopy(self.triples[-60:]),
        }

    def get_summary_stats(self) -> Dict[str, Any]:
        return {
            "rooms": len(self.rooms),
            "directed_edges": len(self.edges),
            "residents": len(self.residents),
            "caregivers": len(self.caregivers),
            "sensors": len(self.sensors),
            "routines": len(self.routines),
            "triples": len(self.triples),
        }
