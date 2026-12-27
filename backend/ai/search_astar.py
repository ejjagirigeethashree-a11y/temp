"""Module III: A* Search for heuristic-guided indoor smart-home navigation."""

from __future__ import annotations

import heapq
from typing import Any, Dict, List, Tuple
from .knowledge_base import KnowledgeBase


def astar_search(
    kb: KnowledgeBase,
    start_room: str,
    goal_room: str,
    avoid_obstacles: bool = True,
) -> Dict[str, Any]:
    """Find the lowest-cost path using A* with Euclidean straight-line heuristic."""
    if start_room not in kb.rooms:
        raise ValueError(f"Unknown start room: '{start_room}'. Valid rooms: {list(kb.rooms.keys())}")
    if goal_room not in kb.rooms:
        raise ValueError(f"Unknown goal room: '{goal_room}'. Valid rooms: {list(kb.rooms.keys())}")

    h_start = kb.room_distance(start_room, goal_room) * 0.5  # Admissible scaled heuristic

    if start_room == goal_room:
        r = kb.rooms[start_room]
        return {
            "algorithm": "A* Search (Euclidean Heuristic)",
            "found": True,
            "start_room": start_room,
            "goal_room": goal_room,
            "path": [start_room],
            "waypoints": [{"room_id": start_room, "name": r.name, "x": r.x, "z": r.z}],
            "total_cost": 0.0,
            "nodes_expanded": 1,
            "max_frontier_size": 1,
            "expansion_order": [{"room_id": start_room, "g_cost": 0.0, "h_cost": 0.0, "f_cost": 0.0}],
            "explanation": f"Start and goal are both '{r.name}'. Heuristic and path cost are 0.0.",
        }

    # Priority queue items: (f_cost, g_cost, counter, current_room, path)
    counter = 0
    frontier: List[Tuple[float, float, int, str, List[str]]] = [
        (h_start, 0.0, counter, start_room, [start_room])
    ]
    best_g: Dict[str, float] = {start_room: 0.0}
    explored = set()
    expansion_order: List[Dict[str, Any]] = []
    max_frontier = 1

    while frontier:
        max_frontier = max(max_frontier, len(frontier))
        f_cost, g_cost, _, current, path = heapq.heappop(frontier)

        if current in explored:
            continue
        explored.add(current)
        h_cost = kb.room_distance(current, goal_room) * 0.5
        expansion_order.append({
            "room_id": current,
            "g_cost": round(g_cost, 2),
            "h_cost": round(h_cost, 2),
            "f_cost": round(f_cost, 2),
        })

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
                "algorithm": "A* Search (Euclidean Heuristic)",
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
                    f"A* combined actual cost g(n) with admissible Euclidean heuristic h(n), "
                    f"expanding {len(expansion_order)} node(s) to find optimal route "
                    f"{' -> '.join(path)} (cost {g_cost:.2f})."
                ),
            }

        for edge in kb.get_neighbors(current, avoid_obstacles=avoid_obstacles):
            nxt = edge.to_room
            if nxt in explored:
                continue
            new_g = g_cost + edge.traversal_cost
            if nxt not in best_g or new_g < best_g[nxt]:
                best_g[nxt] = new_g
                new_h = kb.room_distance(nxt, goal_room) * 0.5
                new_f = new_g + new_h
                counter += 1
                heapq.heappush(frontier, (new_f, new_g, counter, nxt, path + [nxt]))

    return {
        "algorithm": "A* Search (Euclidean Heuristic)",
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
