import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BrainCircuit,
  ArrowRight,
  Play,
  Loader2,
  Eye,
  Database,
  GitBranch,
  Sigma,
  Scale,
  Route,
  Zap,
  CheckCircle2,
} from 'lucide-react';
import { useSimulation } from '../context/SimulationContext';
import { SpatialCard } from '../components/SpatialPrimitives';
import { EmptyPanel, StatusBadge } from '../components/ui/StateViews';

const STAGES = [
  { key: 'perception', label: 'Perception', icon: Eye, color: '#7DD3FC' },
  { key: 'knowledge_base', label: 'Knowledge Base', icon: Database, color: '#2DD4BF' },
  { key: 'inference', label: 'Inference', icon: GitBranch, color: '#2DD4BF' },
  { key: 'uncertainty', label: 'Uncertainty', icon: Sigma, color: '#A78BFA' },
  { key: 'decision', label: 'Decision-Making', icon: Scale, color: '#7DD3FC' },
  { key: 'planning', label: 'Planning', icon: Route, color: '#2DD4BF' },
  { key: 'action', label: 'Action', icon: Zap, color: '#A78BFA' },
  { key: 'feedback', label: 'Feedback', icon: CheckCircle2, color: '#2DD4BF' },
] as const;

type StageKey = (typeof STAGES)[number]['key'];

export const DecisionCentrePage: React.FC = () => {
  const { latestDecision, runScenario, isDemoRunning } = useSimulation();
  const [selectedStage, setSelectedStage] = useState<StageKey>('inference');

  if (!latestDecision) {
    return (
      <div className="space-y-4">
        <EmptyPanel
          title="No AI decision pipeline run yet"
          subtitle="Click Run Live Demo to execute Perception → Knowledge Base → Inference → Uncertainty → Decision → Planning → Action → Feedback."
        />
        <div className="flex justify-center">
          <button onClick={() => runScenario('living_room_inactivity', 'res_1')} disabled={isDemoRunning} className="btn-primary">
            {isDemoRunning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            Run Live Demo Pipeline
          </button>
        </div>
      </div>
    );
  }

  const p = latestDecision.pipeline;

  const getStageSummary = (k: StageKey): string => {
    switch (k) {
      case 'perception': return p.perception.event_type;
      case 'knowledge_base': return `${p.knowledge_base.summary_stats.triples ?? 0} triples`;
      case 'inference': return `${p.inference.rules_fired_count} rules fired`;
      case 'uncertainty': return `${p.uncertainty.posterior_percent}% Bayes`;
      case 'decision': return p.decision.ml_priority.predicted_priority.toUpperCase();
      case 'planning': return `${p.planning.action_plan.step_count} steps`;
      case 'action': return p.action.assigned_caregiver_name.split(' ')[0];
      case 'feedback': return p.feedback.recorded_to_db ? 'Saved' : 'Pending';
    }
  };

  const renderStageDetail = () => {
    switch (selectedStage) {
      case 'perception':
        return (
          <div className="grid grid-cols-2 gap-3 text-xs md:grid-cols-4">
            <div className="rounded-xl border border-white/10 bg-white/5 p-3"><div className="text-slate-400">Sensor</div><div className="mt-1 font-mono text-[#2DD4BF]">{p.perception.sensor_id}</div></div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3"><div className="text-slate-400">Event</div><div className="mt-1 font-mono text-white">{p.perception.event_type}</div></div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3"><div className="text-slate-400">Room</div><div className="mt-1 text-[#7DD3FC]">{p.perception.room_name}</div></div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3"><div className="text-slate-400">Confidence</div><div className="mt-1 font-mono text-[#A78BFA]">{Math.round(p.perception.confidence * 100)}%</div></div>
          </div>
        );
      case 'knowledge_base':
        return (
          <div className="flex flex-wrap gap-2.5 text-xs">
            {Object.entries(p.knowledge_base.summary_stats).map(([k, v]) => (
              <div key={k} className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">{k}</div>
                <div className="mt-0.5 font-mono text-lg font-bold text-[#2DD4BF]">{v}</div>
              </div>
            ))}
          </div>
        );
      case 'inference':
        return (
          <div className="space-y-3 text-xs">
            <p className="text-slate-200">{p.inference.explanation}</p>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {p.inference.fired_rules.map((r) => (
                <div key={r.rule_id} className="rounded-xl border border-[#2DD4BF]/25 bg-[#0b1525]/85 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#2DD4BF]">{r.rule_id}: {r.name}</span>
                    <StatusBadge tone="ice">Pass {r.iteration}</StatusBadge>
                  </div>
                  <p className="mt-1 text-slate-300">{r.description}</p>
                  <p className="mt-1.5 font-mono text-[11px] text-[#A78BFA]">→ {r.derived_facts.join(', ')}</p>
                </div>
              ))}
            </div>
          </div>
        );
      case 'uncertainty':
        return (
          <div className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Prior P(H) = {(p.uncertainty.prior_probability * 100).toFixed(0)}%</span>
                <span className="font-bold text-[#2DD4BF]">Posterior P(H|E) = {p.uncertainty.posterior_percent}%</span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  initial={{ width: `${p.uncertainty.prior_probability * 100}%` }}
                  animate={{ width: `${p.uncertainty.posterior_percent}%` }}
                  transition={{ duration: 0.6, ease: 'easeOut' }}
                  className="h-full rounded-full bg-gradient-to-r from-[#7DD3FC] via-[#A78BFA] to-[#2DD4BF]"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {p.uncertainty.evidence_used.map((ev) => (
                <div key={ev.feature} className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <div className="font-medium text-white">{ev.label} ({String(ev.observed)})</div>
                  <div className="mt-0.5 font-mono text-[11px] text-[#7DD3FC]">
                    LR={ev.likelihood_ratio} • P(e|H)={ev.likelihood_if_unusual} • P(e|~H)={ev.likelihood_if_normal}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      case 'decision':
        return (
          <div className="space-y-3 text-xs">
            <p className="text-sm font-semibold text-white">{p.decision.task_title}</p>
            <p className="text-slate-300">{p.decision.ml_priority.explanation}</p>
            <div className="grid grid-cols-3 gap-2.5">
              {Object.entries(p.decision.ml_priority.class_probabilities).map(([k, v]) => (
                <div key={k} className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <div className="text-[10px] uppercase text-slate-400">{k}</div>
                  <div className="mt-1 font-mono text-base font-bold text-[#2DD4BF]">{(v * 100).toFixed(1)}%</div>
                </div>
              ))}
            </div>
          </div>
        );
      case 'planning':
        return (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-[#2DD4BF]/30 bg-[#0b1525]/85 p-3">
              <div className="font-semibold text-[#2DD4BF]">{p.planning.selected_route.algorithm}</div>
              <p className="mt-1 font-mono text-white">
                {p.planning.selected_route.path.join(' → ')} (cost {p.planning.selected_route.total_cost})
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                A* expanded {p.planning.route_comparison.astar_nodes_expanded} node(s) vs UCS {p.planning.route_comparison.ucs_nodes_expanded} node(s).
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {p.planning.action_plan.steps.map((s) => (
                <div key={s.step_number} className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/5 p-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#2DD4BF]/20 text-[10px] font-bold text-[#2DD4BF]">
                    {s.step_number}
                  </span>
                  <div>
                    <div className="font-semibold text-white">{s.label}</div>
                    <div className="text-[11px] text-slate-400">{s.description}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      case 'action':
        return (
          <div className="grid grid-cols-2 gap-3 text-xs md:grid-cols-4">
            <div className="rounded-xl bg-white/5 p-3"><div className="text-slate-400">Caregiver</div><div className="mt-1 font-semibold text-[#2DD4BF]">{p.action.assigned_caregiver_name}</div></div>
            <div className="rounded-xl bg-white/5 p-3"><div className="text-slate-400">Priority</div><div className="mt-1 font-semibold uppercase text-white">{p.action.priority_label}</div></div>
            <div className="rounded-xl bg-white/5 p-3"><div className="text-slate-400">Slot</div><div className="mt-1 text-[#7DD3FC]">{p.action.slot_label}</div></div>
            <div className="rounded-xl bg-white/5 p-3"><div className="text-slate-400">Plan Steps</div><div className="mt-1 font-mono text-[#A78BFA]">{p.action.plan_steps_count}</div></div>
          </div>
        );
      default:
        return (
          <div className="space-y-3 text-xs">
            <p className="leading-relaxed text-slate-200">{p.feedback.reasoning_summary}</p>
            <div className="flex gap-2">
              <StatusBadge tone="teal">Saved to SQLite</StatusBadge>
              <StatusBadge tone={p.feedback.alert_created ? 'rose' : 'slate'}>
                {p.feedback.alert_created ? 'Alert Logged' : 'No Alert Needed'}
              </StatusBadge>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="space-y-5">
      {/* Connected Reasoning Flow Grid */}
      <SpatialCard className="p-5" interactive={false}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
            <BrainCircuit className="h-4 w-4 text-[#2DD4BF]" /> Explainable Intelligent Agent Reasoning Flow
          </h3>
          <span className="text-[11px] text-slate-400">Select any node to expand its Python output</span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
          {STAGES.map((st, idx) => {
            const Icon = st.icon;
            const active = selectedStage === st.key;
            return (
              <motion.button
                key={st.key}
                whileHover={{ y: -2 }}
                onClick={() => setSelectedStage(st.key)}
                className={`relative flex flex-col items-start gap-2 rounded-2xl border p-3 text-left transition ${
                  active
                    ? 'border-[#2DD4BF] bg-[#2DD4BF]/15 shadow-[0_0_24px_rgba(45,212,191,0.18)]'
                    : 'border-white/10 bg-[#0b1525]/70 hover:border-[#7DD3FC]/40'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10">
                    <Icon className="h-4 w-4 text-[#2DD4BF]" />
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">0{idx + 1}</span>
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">{st.label}</div>
                  <div className="mt-0.5 truncate font-mono text-[10px] text-[#7DD3FC]">
                    {getStageSummary(st.key)}
                  </div>
                </div>
                {idx < STAGES.length - 1 && (
                  <ArrowRight className="absolute -right-2.5 top-1/2 hidden h-3 w-3 -translate-y-1/2 text-[#2DD4BF]/50 xl:block" />
                )}
              </motion.button>
            );
          })}
        </div>
      </SpatialCard>

      {/* Focused Stage Panel */}
      <AnimatePresence mode="wait">
        <motion.div
          key={selectedStage}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22 }}
        >
          <SpatialCard className="p-5" interactive={false}>
            <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#7DD3FC]">
              Stage Output — {STAGES.find((s) => s.key === selectedStage)?.label}
            </h4>
            {renderStageDetail()}
          </SpatialCard>
        </motion.div>
      </AnimatePresence>

      {/* Modules Selected */}
      <SpatialCard className="p-4" interactive={false}>
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Modules Selected For This Run</h4>
        <div className="flex flex-wrap gap-2">
          {latestDecision.algorithms_selected.map((alg) => (
            <StatusBadge key={alg} tone="ice">{alg}</StatusBadge>
          ))}
        </div>
      </SpatialCard>
    </div>
  );
};
