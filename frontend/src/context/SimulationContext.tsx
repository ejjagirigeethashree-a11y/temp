import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api, getWebSocketUrl } from '../services/api';
import type {
  AgentDecision,
  DashboardSummary,
  GraphicsQuality,
  ScenarioItem,
  SimulationState,
} from '../types/api';

type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

interface SimulationContextValue {
  connectionStatus: ConnectionStatus;
  lastError: string | null;
  simState: SimulationState | null;
  dashboard: DashboardSummary | null;
  scenarios: ScenarioItem[];
  latestDecision: AgentDecision | null;
  isDemoRunning: boolean;
  demoFeedback: string | null;
  graphicsQuality: GraphicsQuality;
  setGraphicsQuality: (q: GraphicsQuality) => void;
  pauseAnimation: boolean;
  setPauseAnimation: (p: boolean) => void;
  reducedMotion: boolean;
  setReducedMotion: (r: boolean) => void;
  selectedRoomId: string | null;
  setSelectedRoomId: (id: string | null) => void;
  refreshAll: () => Promise<void>;
  runScenario: (scenarioId: string, residentId?: string) => Promise<AgentDecision | null>;
  controlSim: (action: 'start' | 'pause' | 'reset' | 'step', speed?: number) => Promise<void>;
  toggleObstacle: (roomA: string, roomB: string, blocked: boolean) => Promise<void>;
  dataRevision: number;
}

const SimulationContext = createContext<SimulationContextValue | null>(null);

export const SimulationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('connecting');
  const [lastError, setLastError] = useState<string | null>(null);
  const [simState, setSimState] = useState<SimulationState | null>(null);
  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [scenarios, setScenarios] = useState<ScenarioItem[]>([]);
  const [latestDecision, setLatestDecision] = useState<AgentDecision | null>(null);
  const [isDemoRunning, setIsDemoRunning] = useState(false);
  const [demoFeedback, setDemoFeedback] = useState<string | null>(null);
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>('MEDIUM');
  const [pauseAnimation, setPauseAnimation] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false
  );
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>('living_room');
  const [dataRevision, setDataRevision] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const retryDelayRef = useRef(1000);
  const mountedRef = useRef(true);

  const refreshAll = useCallback(async () => {
    try {
      const [dash, state, scen] = await Promise.all([
        api.dashboard(),
        api.homeState(),
        api.scenarios(),
      ]);
      if (!mountedRef.current) return;
      setDashboard(dash);
      setSimState(state);
      setScenarios(scen.scenarios);
      if (state.last_decision) {
        setLatestDecision(state.last_decision);
      } else if (dash.latest_decision?.payload) {
        setLatestDecision(dash.latest_decision.payload);
      }
      setLastError(null);
      setDataRevision((v) => v + 1);
    } catch (err) {
      if (!mountedRef.current) return;
      setLastError(err instanceof Error ? err.message : 'Unable to reach Silver Assist AI backend');
    }
  }, []);

  // Single WebSocket connection with controlled exponential backoff
  useEffect(() => {
    mountedRef.current = true;

    const connect = () => {
      if (!mountedRef.current) return;
      setConnectionStatus('connecting');
      const ws = new WebSocket(getWebSocketUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        if (!mountedRef.current) return;
        setConnectionStatus('connected');
        retryDelayRef.current = 1000;
      };

      ws.onmessage = (event) => {
        if (!mountedRef.current) return;
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'initial_state' || msg.type === 'simulation_state') {
            if (msg.state) {
              setSimState(msg.state);
              if (msg.state.last_decision) setLatestDecision(msg.state.last_decision);
            }
          } else if (msg.type === 'decision_event') {
            if (msg.decision) setLatestDecision(msg.decision);
            if (msg.state) setSimState(msg.state);
            setDataRevision((v) => v + 1);
            // Pull refreshed summary counters asynchronously
            api.dashboard().then((d) => mountedRef.current && setDashboard(d)).catch(() => {});
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => {
        if (!mountedRef.current) return;
        setConnectionStatus('error');
      };

      ws.onclose = () => {
        if (!mountedRef.current) return;
        setConnectionStatus('disconnected');
        const delay = Math.min(retryDelayRef.current, 15000);
        retryDelayRef.current = delay * 1.6;
        retryTimerRef.current = window.setTimeout(connect, delay);
      };
    };

    refreshAll();
    connect();

    return () => {
      mountedRef.current = false;
      if (retryTimerRef.current) window.clearTimeout(retryTimerRef.current);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [refreshAll]);

  const runScenario = useCallback(async (scenarioId: string, residentId = 'res_1') => {
    setIsDemoRunning(true);
    setDemoFeedback('Sending simulated event to Python AI engine...');
    try {
      const decision = await api.runScenario(scenarioId, residentId);
      setLatestDecision(decision);
      setDemoFeedback(
        `Completed: ${decision.pipeline.action.assigned_caregiver_name} dispatched via ${decision.pipeline.action.route_path.join(' → ')} (${decision.pipeline.uncertainty.posterior_percent}% posterior)`
      );
      await refreshAll();
      return decision;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Scenario execution failed';
      setDemoFeedback(`Error: ${msg}`);
      setLastError(msg);
      return null;
    } finally {
      setIsDemoRunning(false);
    }
  }, [refreshAll]);

  const controlSim = useCallback(async (action: 'start' | 'pause' | 'reset' | 'step', speed?: number) => {
    try {
      const state = await api.controlSimulation(action, speed);
      setSimState(state);
      if (action === 'reset') {
        setLatestDecision(null);
        setDemoFeedback('Simulation reset to initial smart-home state.');
      }
      await refreshAll();
    } catch (err) {
      setLastError(err instanceof Error ? err.message : 'Simulation control failed');
    }
  }, [refreshAll]);

  const toggleObstacle = useCallback(async (roomA: string, roomB: string, blocked: boolean) => {
    try {
      await api.toggleObstacle(roomA, roomB, blocked);
      await refreshAll();
    } catch (err) {
      setLastError(err instanceof Error ? err.message : 'Failed to toggle corridor obstacle');
    }
  }, [refreshAll]);

  return (
    <SimulationContext.Provider
      value={{
        connectionStatus,
        lastError,
        simState,
        dashboard,
        scenarios,
        latestDecision,
        isDemoRunning,
        demoFeedback,
        graphicsQuality,
        setGraphicsQuality,
        pauseAnimation,
        setPauseAnimation,
        reducedMotion,
        setReducedMotion,
        selectedRoomId,
        setSelectedRoomId,
        refreshAll,
        runScenario,
        controlSim,
        toggleObstacle,
        dataRevision,
      }}
    >
      {children}
    </SimulationContext.Provider>
  );
};

export function useSimulation() {
  const ctx = useContext(SimulationContext);
  if (!ctx) throw new Error('useSimulation must be used inside SimulationProvider');
  return ctx;
}
