"""Module II: Uniform Cost Search (UCS) for optimal indoor smart-home navigation."""

from __future__ import annotations

import heapq
from typing import Any, Dict, List, Optional, Tuple
from .knowledge_base import KnowledgeBase


def uniform_cost_search(
    kb: KnowledgeBase,
    start_room: str,
    goal_room: str,
    avoid_obstacles: bool = True,
) -> Dict[str, Any]:
    """Find the lowest-cost path between two rooms using Uniform Cost Search.

    Returns path, total cost, waypoints (3D coordinates), expanded node trace, and metrics.
    """
    if start_room not in kb.rooms:
        raise ValueError(f"Unknown start room: '{start_room}'. Valid rooms: {list(kb.rooms.keys())}")
    if goal_room not in kb.rooms:
        raise ValueError(f"Unknown goal room: '{goal_room}'. Valid rooms: {list(kb.rooms.keys())}")

    if start_room == goal_room:
        r = kb.rooms[start_room]
        return {
            "algorithm": "Uniform Cost Search (UCS)",
            "found": True,
            "start_room": start_room,
            "goal_room": goal_room,
            "path": [start_room],
            "waypoints": [{"room_id": start_room, "name": r.name, "x": r.x, "z": r.z}],
            "total_cost": 0.0,
            "nodes_expanded": 1,
            "max_frontier_size": 1,
            "expansion_order": [{"room_id": start_room, "g_cost": 0.0}],
            "explanation": f"Start and goal are both '{r.name}'. Zero travel cost required.",
        }

    # Priority queue items: (cumulative_cost, counter, current_room, path)
    counter = 0
    frontier: List[Tuple[float, int, str, List[str]]] = [(0.0, counter, start_room, [start_room])]
    best_cost: Dict[str, float] = {start_room: 0.0}
    explored = set()
    expansion_order: List[Dict[str, Any]] = []
    max_frontier = 1

    while frontier:
        max_frontier = max(max_frontier, len(frontier))
        g_cost, _, current, path = heapq.heappop(frontier)

        if current in explored:
            continue
        explored.add(current)
        expansion_order.append({"room_id": current, "g_cost": round(g_cost, 2)})

        if current == goal_room:
            waypoints = [
                {
                    "room_id": rid,
                    "name": kb.rooms[rid].name,
                    "x": kb.rooms[rid].x,
                    "z": kb.rooms[rid].z,
                }
                for rid in path
            ]
            return {
                "algorithm": "Uniform Cost Search (UCS)",
                "found": True,
                "start_room": start_room,
                "goal_room": goal_room,
                "path": path,
                "waypoints": waypoints,
                "total_cost": round(g_cost, 2),
                "nodes_expanded": len(expansion_order),
                "max_frontier_size": max_frontier,
                "expansion_order": expansion_order,
                "explanation": (
                    f"UCS explored {len(expansion_order)} room node(s) in strict ascending path-cost order "
                    f"and found optimal route {' -> '.join(path)} with total traversal cost {g_cost:.2f}."
                ),
            }

        for edge in kb.get_neighbors(current, avoid_obstacles=avoid_obstacles):
            nxt = edge.to_room
            if nxt in explored:
                continue
            new_cost = g_cost + edge.traversal_cost
            if nxt not in best_cost or new_cost < best_cost[nxt]:
                best_cost[nxt] = new_cost
                counter += 1
                heapq.heappush(frontier, (new_cost, counter, nxt, path + [nxt]))

    return {
        "algorithm": "Uniform Cost Search (UCS)",
        "found": False,
        "start_room": start_room,
        "goal_room": goal_room,
        "path": [],
        "waypoints": [],
        "total_cost": None,
        "nodes_expanded": len(expansion_order),
        "max_frontier_size": max_frontier,
        "expansion_order": expansion_order,
        "explanation": (
            f"No obstacle-free route found from '{start_room}' to '{goal_room}' "
            f"after expanding {len(expansion_order)} node(s)."
        ),
    }
