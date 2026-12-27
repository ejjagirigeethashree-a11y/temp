import React, { Suspense, lazy } from 'react';
import { motion } from 'framer-motion';
import {
  Users,
  Radio,
  ShieldAlert,
  BrainCircuit,
  CheckCircle2,
  Play,
  Pause,
  StepForward,
  RotateCcw,
  ArrowRight,
} from 'lucide-react';
import { useSimulation } from '../context/SimulationContext';
import { LoadingPanel, ErrorPanel, StatusBadge } from '../components/ui/StateViews';
import type { PageId } from '../types/api';

const SmartHome3D = lazy(() =>
  import('../components/SmartHome3D').then((m) => ({ default: m.SmartHome3D }))
);

export const CommandCentrePage: React.FC<{ onNavigate: (page: PageId) => void }> = ({ onNavigate }) => {
  const { dashboard, simState, latestDecision, lastError, refreshAll, controlSim, runScenario, scenarios, isDemoRunning } =
    useSimulation();

  if (lastError && !dashboard) return <ErrorPanel message={lastError} onRetry={refreshAll} />;
  if (!dashboard || !simState) return <LoadingPanel label="Connecting to Silver Assist AI backend..." />;

  const m = dashboard.metrics;
  const kpis = [
    { label: 'Active Residents', value: m.active_residents, sub: 'Synthetic profiles', icon: Users, color: 'text-[#A78BFA]' },
    { label: 'Sensors Online', value: `${m.sensors_online}/${m.total_sensors}`, sub: `${m.kb_triples} KB triples`, icon: Radio, color: 'text-[#2DD4BF]' },
    { label: 'Unack Alerts', value: m.unacknowledged_alerts, sub: `${m.pending_tasks} pending tasks`, icon: ShieldAlert, color: m.unacknowledged_alerts > 0 ? 'text-[#FB7185]' : 'text-[#7DD3FC]' },
    { label: 'ML Priority Acc', value: `${dashboard.ml_accuracy_percent}%`, sub: `${m.ai_decisions_logged} decisions logged`, icon: BrainCircuit, color: 'text-[#7DD3FC]' },
  ];

  const caregivers = Object.values(simState.kb_snapshot.caregivers);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="space-y-5"
    >
      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="glass-card glass-card-hover p-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-400">{k.label}</p>
                  <p className="mt-1.5 text-2xl font-bold tracking-tight text-white">{k.value}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{k.sub}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
                  <Icon className={`h-5 w-5 ${k.color}`} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Spatial Workspace: Embedded 3D Smart Home + Right Live Panel */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="space-y-3 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">Interactive Smart Home Twin</h3>
              <p className="text-xs text-slate-400">
                Driven by Python Knowledge Base coordinates • Click rooms, sensors, residents, or caregivers
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button onClick={() => controlSim(simState.running ? 'pause' : 'start')} className="btn-secondary px-2.5 py-1.5 text-xs">
                {simState.running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {simState.running ? 'Pause' : 'Start'}
              </button>
              <button onClick={() => controlSim('step')} className="btn-secondary px-2.5 py-1.5 text-xs">
                <StepForward className="h-3.5 w-3.5" /> Step
              </button>
              <button onClick={() => controlSim('reset')} className="btn-secondary px-2.5 py-1.5 text-xs">
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <Suspense fallback={<LoadingPanel label="Loading 3D Smart Home..." />}>
            <SmartHome3D heightClass="h-[460px]" />
          </Suspense>

          {/* Quick Scenario Launchers */}
          <div className="glass-card p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#7DD3FC]">
                Simulated Event Scenarios
              </span>
              <span className="text-[11px] text-slate-400">Tick #{simState.tick_count}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {scenarios.map((sc) => (
                <button
                  key={sc.scenario_id}
                  disabled={isDemoRunning}
                  onClick={() => runScenario(sc.scenario_id, 'res_1')}
                  className="rounded-lg border border-white/10 bg-[#101C2C]/80 px-3 py-1.5 text-xs text-slate-200 transition hover:border-[#2DD4BF]/50 hover:text-[#2DD4BF] disabled:opacity-50"
                >
                  {sc.title}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Operational Stack */}
        <div className="space-y-4">
          {/* Latest AI Decision */}
          <div className="glass-card p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Latest AI Decision</h3>
              <button onClick={() => onNavigate('decisions')} className="flex items-center gap-1 text-xs text-[#2DD4BF] hover:underline">
                Inspect <ArrowRight className="h-3 w-3" />
              </button>
            </div>
            {latestDecision ? (
              <div className="space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  <StatusBadge tone={latestDecision.pipeline.action.priority_label === 'high' ? 'rose' : 'teal'}>
                    {latestDecision.pipeline.action.priority_label.toUpperCase()} PRIORITY
                  </StatusBadge>
                  <StatusBadge tone="ice">
                    Bayes {latestDecision.pipeline.uncertainty.posterior_percent}%
                  </StatusBadge>
                </div>
                <p className="text-xs font-medium text-white">{latestDecision.pipeline.action.task_title}</p>
                <p className="text-xs leading-relaxed text-slate-300">{latestDecision.pipeline.feedback.reasoning_summary}</p>
                <div className="rounded-xl border border-white/10 bg-[#0b1525]/70 p-2.5 font-mono text-[11px] text-[#2DD4BF]">
                  Route: {latestDecision.pipeline.action.route_path.join(' → ')}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400">Click “Run Live Demo” or any scenario to trigger the full 8-stage AI pipeline.</p>
            )}
          </div>

          {/* Caregiver Availability */}
          <div className="glass-card p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Caregiver Team</h3>
              <button onClick={() => onNavigate('scheduler')} className="text-xs text-[#7DD3FC] hover:underline">
                Scheduler
              </button>
            </div>
            <div className="space-y-2">
              {caregivers.map((cg) => (
                <div key={cg.caregiver_id} className="flex items-center justify-between rounded-xl border border-white/5 bg-white/5 px-3 py-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-100">{cg.name}</p>
                    <p className="text-[11px] capitalize text-slate-400">{cg.current_room.replace('_', ' ')}</p>
                  </div>
                  <StatusBadge tone="teal">{cg.status}</StatusBadge>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Alerts Preview */}
          <div className="glass-card p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Recent Alerts</h3>
              <button onClick={() => onNavigate('alerts')} className="text-xs text-[#FB7185] hover:underline">
                View all
              </button>
            </div>
            <div className="space-y-2">
              {dashboard.recent_alerts.slice(0, 3).map((al) => (
                <div key={al.id} className="rounded-xl border border-white/5 bg-white/5 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-medium text-slate-100">{al.title}</span>
                    {al.acknowledged ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#2DD4BF]" />
                    ) : (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[#FB7185]" />
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {al.room_id.replace('_', ' ')} • Bayes {Math.round(al.posterior_probability * 100)}%
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
