import type {
  AgentDecision,
  AlertItem,
  DashboardSummary,
  HistoryItem,
  KnowledgeBaseSnapshot,
  NavigationResult,
  PlanResult,
  ReminderItem,
  ScenarioItem,
  SensorEventItem,
  SimulationState,
  TaskItem,
} from '../types/api';

const ENV_API = import.meta.env.VITE_API_BASE_URL as string | undefined;
export const API_BASE = ENV_API ? ENV_API.replace(/\/$/, '') : '';

export function getWebSocketUrl(): string {
  const envWs = import.meta.env.VITE_WS_URL as string | undefined;
  if (envWs) return envWs;
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${window.location.host}/ws/live`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) message = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail);
    } catch {
      // ignore json parse failure
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<{ status: string; app: string; version: string; disclaimer: string; db_counts: Record<string, number> }>('/api/health'),
  dashboard: () => request<DashboardSummary>('/api/dashboard/summary'),
  homeState: () => request<SimulationState>('/api/home/state'),
  scenarios: () => request<{ scenarios: ScenarioItem[] }>('/api/simulation/scenarios'),
  runScenario: (scenario_id: string, resident_id = 'res_1') =>
    request<AgentDecision>('/api/simulation/run-scenario', {
      method: 'POST',
      body: JSON.stringify({ scenario_id, resident_id }),
    }),
  controlSimulation: (action: 'start' | 'pause' | 'reset' | 'step', speed?: number) =>
    request<SimulationState>('/api/simulation/control', {
      method: 'POST',
      body: JSON.stringify({ action, speed }),
    }),
  toggleObstacle: (room_a: string, room_b: string, blocked: boolean) =>
    request<{ updated: boolean; room_a: string; room_b: string; blocked: boolean }>(
      `/api/simulation/obstacle?room_a=${encodeURIComponent(room_a)}&room_b=${encodeURIComponent(room_b)}&blocked=${blocked}`,
      { method: 'POST' }
    ),
  events: (limit = 50) => request<{ events: SensorEventItem[] }>(`/api/events?limit=${limit}`),
  history: (limit = 50) => request<{ history: HistoryItem[] }>(`/api/history?limit=${limit}`),
  alerts: (limit = 50) => request<{ alerts: AlertItem[] }>(`/api/alerts?limit=${limit}`),
  ackAlert: (id: number) => request<{ acknowledged: boolean }>(`/api/alerts/${id}/acknowledge`, { method: 'POST' }),

  reminders: () => request<{ reminders: ReminderItem[] }>('/api/reminders'),
  createReminder: (payload: Omit<ReminderItem, 'id' | 'completed'>) =>
    request<ReminderItem>('/api/reminders', { method: 'POST', body: JSON.stringify(payload) }),
  updateReminder: (id: number, payload: { completed?: boolean; scheduled_time?: string; notes?: string }) =>
    request<ReminderItem>(`/api/reminders/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteReminder: (id: number) => request<{ deleted: boolean }>(`/api/reminders/${id}`, { method: 'DELETE' }),

  tasks: () => request<{ tasks: TaskItem[] }>('/api/tasks'),
  createTask: (payload: {
    title: string;
    resident_id: string;
    room_id: string;
    required_skill: string;
    priority_label: string;
    priority_score: number;
    scheduled_slot?: number | null;
    caregiver_id?: string | null;
    reason: string;
  }) => request<TaskItem>('/api/tasks', { method: 'POST', body: JSON.stringify(payload) }),
  updateTask: (id: number, payload: { status: string; caregiver_id?: string | null }) =>
    request<TaskItem>(`/api/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  decisions: (limit = 25) =>
    request<{
      decisions: Array<{
        id: number;
        timestamp: string;
        resident_id: string;
        room_id: string;
        event_type: string;
        selected_algorithm: string;
        priority_label: string;
        posterior_probability: number;
        reasoning_summary: string;
        payload: AgentDecision;
      }>;
    }>(`/api/ai/decisions?limit=${limit}`),

  module1Peas: () => request<{ module: string; title: string; peas: Record<string, unknown>; pipeline_stages: string[] }>('/api/ai/module1/peas'),
  navigate: (start_room: string, goal_room: string, algorithm: 'ucs' | 'astar', avoid_obstacles = true) =>
    request<{ result: NavigationResult; comparison: NavigationResult }>('/api/ai/navigate', {
      method: 'POST',
      body: JSON.stringify({ start_room, goal_room, algorithm, avoid_obstacles }),
    }),
  module4Defaults: () => request<{ tasks: Array<Record<string, unknown>>; caregivers: Array<Record<string, unknown>> }>('/api/ai/module4/defaults'),
  module4Schedule: (payload: { tasks?: unknown[]; caregivers?: unknown[] } = {}) =>
    request<{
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
      constraints_checked: string[];
      search_trace: Array<{ action: string; task_id: string; caregiver_id: string; slot: number }>;
      explanation: string;
    }>('/api/ai/module4/schedule', { method: 'POST', body: JSON.stringify(payload) }),
  module5Rules: () =>
    request<{
      rules: Array<{
        rule_id: string;
        name: string;
        conditions: string[];
        conclusions: string[];
        priority: number;
        recommended_task: string;
        description: string;
      }>;
    }>('/api/ai/module5/rules'),
  module5Infer: (facts: string[]) =>
    request<AgentDecision['pipeline']['inference']>('/api/ai/module5/infer', {
      method: 'POST',
      body: JSON.stringify({ facts }),
    }),
  module6Kb: (subject?: string, predicate?: string) => {
    const qs = new URLSearchParams();
    if (subject) qs.set('subject', subject);
    if (predicate) qs.set('predicate', predicate);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<KnowledgeBaseSnapshot & { filtered_triples?: KnowledgeBaseSnapshot['triples'] }>(`/api/ai/module6/kb${suffix}`);
  },
  module6AddFact: (fact: { subject: string; predicate: string; object: string; source?: string; confidence?: number }) =>
    request<{ added: Record<string, unknown>; total_triples: number }>('/api/ai/module6/facts', {
      method: 'POST',
      body: JSON.stringify(fact),
    }),
  module7Actions: () =>
    request<{
      actions: Array<{
        name: string;
        label: string;
        preconditions: string[];
        add_effects: string[];
        del_effects: string[];
        description: string;
      }>;
    }>('/api/ai/module7/actions'),
  module7Plan: (initial_facts: string[], goal_facts: string[]) =>
    request<PlanResult>('/api/ai/module7/plan', {
      method: 'POST',
      body: JSON.stringify({ initial_facts, goal_facts }),
    }),
  module8Cpt: () =>
    request<{
      prior_unusual_event: number;
      features: Record<string, { label: string; p_given_true: number; p_given_false: number; description: string }>;
    }>('/api/ai/module8/cpt'),
  module8Bayesian: (evidence: Record<string, boolean>) =>
    request<AgentDecision['pipeline']['uncertainty']>('/api/ai/module8/bayesian', {
      method: 'POST',
      body: JSON.stringify({ evidence }),
    }),
  module9Model: () =>
    request<{
      algorithm: string;
      metrics: {
        dataset_type: string;
        total_samples: number;
        train_samples: number;
        test_samples: number;
        accuracy: number;
        accuracy_percent: number;
        max_depth: number;
        n_leaves: number;
        class_labels: string[];
        confusion_matrix: number[][];
        classification_report: Record<string, { precision: number; recall: number; f1_score: number; support: number }>;
      };
      feature_importances: Array<{ feature: string; importance: number }>;
      tree_rules_text: string;
      disclaimer: string;
    }>('/api/ai/module9/model'),
  module9Predict: (features: {
    inactivity_minutes: number;
    sensor_anomaly_score: number;
    routine_missed: number;
    bayesian_posterior: number;
    nighttime: number;
    caregiver_distance_m: number;
  }) =>
    request<{
      algorithm: string;
      predicted_priority: string;
      priority_score: number;
      class_probabilities: Record<string, number>;
      decision_path: string[];
      disclaimer: string;
      explanation: string;
    }>('/api/ai/module9/predict', { method: 'POST', body: JSON.stringify(features) }),

  analytics: () =>
    request<{
      events_by_room: Array<{ room_id: string; room_name: string; count: number }>;
      tasks_by_priority: Array<{ priority: string; count: number }>;
      tasks_by_status: Array<{ status: string; count: number }>;
      alerts_summary: { total: number; unacknowledged: number; high: number; medium: number; low: number };
      ml_summary: { accuracy_percent: number; total_samples: number; max_depth: number; n_leaves: number };
      assistance_count: number;
    }>('/api/analytics'),
};
