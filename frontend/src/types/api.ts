export type PageId =
  | 'command'
  | 'smarthome'
  | 'activity'
  | 'reminders'
  | 'scheduler'
  | 'alerts'
  | 'decisions'
  | 'lab'
  | 'analytics'
  | 'settings';

export type GraphicsQuality = 'LOW' | 'MEDIUM' | 'HIGH';

export interface RoomNode {
  room_id: string;
  name: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  floor_color: string;
  description: string;
  room_type: string;
  sensors: string[];
}

export interface GraphEdge {
  from_room: string;
  to_room: string;
  distance: number;
  traversal_cost: number;
  has_obstacle: boolean;
  label: string;
}

export interface Resident {
  resident_id: string;
  name: string;
  age: number;
  current_room: string;
  status: string;
  mobility_profile: string;
  preferences: string[];
  synthetic_profile?: boolean;
}

export interface Caregiver {
  caregiver_id: string;
  name: string;
  role: string;
  skills: string[];
  current_room: string;
  available_slots: number[];
  max_tasks: number;
  status: string;
}

export interface SensorInfo {
  sensor_id: string;
  name: string;
  type: string;
  room_id: string;
  status: string;
  battery: number;
  last_value: number;
  reliability: number;
}

export interface Waypoint {
  room_id: string;
  name: string;
  x: number;
  z: number;
}

export interface ActiveRoute {
  caregiver_id: string;
  caregiver_name: string;
  path: string[];
  waypoints: Waypoint[];
  total_cost: number;
  timestamp: string;
}

export interface KnowledgeBaseSnapshot {
  rooms: Record<string, RoomNode>;
  edges: GraphEdge[];
  residents: Record<string, Resident>;
  caregivers: Record<string, Caregiver>;
  sensors: Record<string, SensorInfo>;
  routines: Array<Record<string, unknown>>;
  task_templates: Record<string, Record<string, unknown>>;
  triple_count: number;
  triples: Array<{
    subject: string;
    predicate: string;
    object: string;
    source: string;
    confidence: number;
  }>;
  stats?: Record<string, number>;
}

export interface AgentDecision {
  decision_id?: number;
  timestamp: string;
  algorithms_selected: string[];
  pipeline: {
    perception: {
      stage: string;
      timestamp: string;
      sensor_id: string;
      event_type: string;
      room_id: string;
      room_name: string;
      resident_id: string;
      resident_name: string;
      value: number;
      confidence: number;
      metadata: Record<string, unknown>;
    };
    knowledge_base: {
      stage: string;
      resident_room: string;
      summary_stats: Record<string, number>;
      room_sensors: string[];
    };
    inference: {
      algorithm: string;
      initial_facts: string[];
      derived_facts: string[];
      final_facts: string[];
      fired_rules: Array<{
        rule_id: string;
        name: string;
        iteration: number;
        matched_conditions: string[];
        derived_facts: string[];
        priority: number;
        recommended_task: string;
        description: string;
      }>;
      rules_fired_count: number;
      iterations: number;
      recommended_task_template: string | null;
      explanation: string;
    };
    uncertainty: {
      algorithm: string;
      prior_probability: number;
      posterior_probability: number;
      posterior_percent: number;
      uncertainty_band: string;
      recommendation: string;
      evidence_used: Array<{
        feature: string;
        label: string;
        observed: boolean;
        likelihood_if_unusual: number;
        likelihood_if_normal: number;
        likelihood_ratio: number;
      }>;
      formula: string;
      disclaimer: string;
      explanation: string;
    };
    decision: {
      task_template: string;
      task_title: string;
      ml_priority: {
        predicted_priority: string;
        priority_score: number;
        class_probabilities: Record<string, number>;
        decision_path: string[];
        disclaimer: string;
        explanation: string;
      };
      csp_schedule: {
        algorithm: string;
        satisfiable: boolean;
        assignments: Array<{
          task_id: string;
          title: string;
          priority: number;
          required_skill: string;
          caregiver_id: string;
          caregiver_name: string;
          slot: number;
          slot_label: string;
          room_id: string;
        }>;
        workload_summary: Record<string, number>;
        backtracks: number;
        nodes_visited: number;
        explanation: string;
      };
      assigned_task: {
        task_id: string;
        title: string;
        required_skill: string;
        caregiver_id: string;
        caregiver_name: string;
        slot: number;
        slot_label: string;
      } | null;
    };
    planning: {
      selected_route: NavigationResult;
      route_comparison: {
        astar_nodes_expanded: number;
        astar_cost: number | null;
        ucs_nodes_expanded: number;
        ucs_cost: number | null;
      };
      action_plan: PlanResult;
    };
    action: {
      stage: string;
      assigned_caregiver_id: string;
      assigned_caregiver_name: string;
      task_title: string;
      priority_label: string;
      priority_score: number;
      slot_label: string;
      route_path: string[];
      route_waypoints: Waypoint[];
      route_cost: number | null;
      plan_steps_count: number;
    };
    feedback: {
      stage: string;
      status: string;
      alert_created: boolean;
      severity: string;
      reasoning_summary: string;
      recorded_to_db: boolean;
    };
  };
}

export interface NavigationResult {
  algorithm: string;
  found: boolean;
  start_room: string;
  goal_room: string;
  path: string[];
  waypoints: Waypoint[];
  total_cost: number | null;
  nodes_expanded: number;
  max_frontier_size: number;
  expansion_order: Array<{
    room_id: string;
    g_cost: number;
    h_cost?: number;
    f_cost?: number;
  }>;
  explanation: string;
}

export interface PlanResult {
  algorithm: string;
  plan_found: boolean;
  initial_state: string[];
  goal_state: string[];
  final_state?: string[];
  steps: Array<{
    step_number: number;
    action: string;
    label: string;
    preconditions: string[];
    effects: string[];
    description: string;
  }>;
  step_count: number;
  states_explored: number;
  explanation: string;
}

export interface SimulationState {
  running: boolean;
  speed: number;
  tick_count: number;
  last_updated: string;
  kb_snapshot: KnowledgeBaseSnapshot;
  active_route: ActiveRoute | null;
  last_decision: AgentDecision | null;
  db_counts: Record<string, number>;
}

export interface ScenarioItem {
  scenario_id: string;
  title: string;
  description: string;
  sensor_id: string;
  event_type: string;
  room_id: string;
  value: number;
  confidence: number;
  metadata: Record<string, unknown>;
}

export interface ReminderItem {
  id: number;
  resident_id: string;
  title: string;
  category: string;
  scheduled_time: string;
  room_id: string;
  recurrence: string;
  completed: boolean;
  notes: string;
}

export interface TaskItem {
  id: number;
  created_at: string;
  title: string;
  resident_id: string;
  room_id: string;
  required_skill: string;
  priority_label: string;
  priority_score: number;
  scheduled_slot: number | null;
  caregiver_id: string | null;
  status: string;
  reason: string;
}

export interface AlertItem {
  id: number;
  timestamp: string;
  resident_id: string;
  room_id: string;
  severity: string;
  title: string;
  description: string;
  posterior_probability: number;
  acknowledged: boolean;
}

export interface HistoryItem {
  id: number;
  timestamp: string;
  resident_id: string;
  room_id: string;
  event_type: string;
  task_title: string;
  caregiver_id: string | null;
  caregiver_name: string | null;
  priority_label: string;
  posterior_probability: number;
  route_path: string[];
  reasoning_summary: string;
  status: string;
}

export interface SensorEventItem {
  id: number;
  timestamp: string;
  sensor_id: string;
  event_type: string;
  room_id: string;
  resident_id: string;
  value: number;
  confidence: number;
  metadata: Record<string, unknown>;
}

export interface DashboardSummary {
  app: string;
  disclaimer: string;
  metrics: {
    active_residents: number;
    caregivers_online: number;
    sensors_online: number;
    total_sensors: number;
    unacknowledged_alerts: number;
    pending_tasks: number;
    completed_reminders: number;
    total_reminders: number;
    ai_decisions_logged: number;
    kb_triples: number;
  };
  ml_accuracy_percent: number;
  recent_alerts: AlertItem[];
  recent_history: HistoryItem[];
  latest_decision: {
    id: number;
    timestamp: string;
    event_type: string;
    priority_label: string;
    posterior_probability: number;
    reasoning_summary: string;
    payload: AgentDecision;
  } | null;
  simulation: {
    running: boolean;
    speed: number;
    tick_count: number;
    active_route: ActiveRoute | null;
  };
}
