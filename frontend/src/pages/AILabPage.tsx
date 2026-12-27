import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FlaskConical, Play, Code2, ArrowRight, CheckCircle2 } from 'lucide-react';
import { api } from '../services/api';
import { SpatialCard } from '../components/SpatialPrimitives';
import { StatusBadge } from '../components/ui/StateViews';

const MODULES = [
  { id: 'I', label: 'I • PEAS' },
  { id: 'II', label: 'II • UCS' },
  { id: 'III', label: 'III • A*' },
  { id: 'IV', label: 'IV • CSP' },
  { id: 'V', label: 'V • Inference' },
  { id: 'VI', label: 'VI • Knowledge' },
  { id: 'VII', label: 'VII • Planning' },
  { id: 'VIII', label: 'VIII • Bayesian' },
  { id: 'IX', label: 'IX • Decision Tree' },
] as const;

type ModId = (typeof MODULES)[number]['id'];

const GRAPH_COORDS: Record<string, [number, number]> = {
  bedroom: [110, 75],
  living_room: [110, 215],
  hallway: [290, 145],
  bathroom: [470, 75],
  kitchen: [470, 215],
};

const GRAPH_EDGES: Array<[string, string]> = [
  ['living_room', 'hallway'],
  ['bedroom', 'hallway'],
  ['kitchen', 'hallway'],
  ['bathroom', 'hallway'],
  ['living_room', 'bedroom'],
  ['kitchen', 'bathroom'],
];

export const AILabPage: React.FC = () => {
  const [active, setActive] = useState<ModId>('I');
  const [output, setOutput] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [showRaw, setShowRaw] = useState(false);

  const [startRoom, setStartRoom] = useState('living_room');
  const [goalRoom, setGoalRoom] = useState('bathroom');
  const [selectedFacts, setSelectedFacts] = useState<string[]>(['motion_absent_long', 'daytime', 'high_posterior_probability']);
  const [newSubj, setNewSubj] = useState('res_1');
  const [newPred, setNewPred] = useState('prefers');
  const [newObj, setNewObj] = useState('warm_lighting');
  const [evidence, setEvidence] = useState<Record<string, boolean>>({
    motion_absent_long: true,
    routine_missed: true,
    kitchen_temp_elevated: false,
    nighttime_hallway_motion: false,
    sensor_noise_flag: false,
  });
  const [inactivityMin, setInactivityMin] = useState(55);
  const [anomalyScore, setAnomalyScore] = useState(0.78);
  const [bayesPost, setBayesPost] = useState(0.72);
  const [routineMissed, setRoutineMissed] = useState(1);

  const runModule = async (mod: ModId) => {
    setLoading(true);
    try {
      let res: any = null;
      if (mod === 'I') res = await api.module1Peas();
      else if (mod === 'II') res = await api.navigate(startRoom, goalRoom, 'ucs');
      else if (mod === 'III') res = await api.navigate(startRoom, goalRoom, 'astar');
      else if (mod === 'IV') res = await api.module4Schedule({});
      else if (mod === 'V') res = await api.module5Infer(selectedFacts);
      else if (mod === 'VI') res = await api.module6Kb();
      else if (mod === 'VII') res = await api.module7Plan(['event_received'], ['resident_checked_in', 'event_logged']);
      else if (mod === 'VIII') res = await api.module8Bayesian(evidence);
      else if (mod === 'IX') {
        const [model, prediction] = await Promise.all([
          api.module9Model(),
          api.module9Predict({
            inactivity_minutes: inactivityMin,
            sensor_anomaly_score: anomalyScore,
            routine_missed: routineMissed,
            bayesian_posterior: bayesPost,
            nighttime: 0,
            caregiver_distance_m: 6.5,
          }),
        ]);
        res = { model, prediction };
      }
      setOutput(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setOutput(null);
    runModule(active);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const toggleFact = (f: string) => {
    setSelectedFacts((prev) => (prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]));
  };

  const addKbFact = async () => {
    if (!newSubj || !newPred || !newObj) return;
    await api.module6AddFact({ subject: newSubj, predicate: newPred, object: newObj });
    runModule('VI');
  };

  const renderVisual = () => {
    if (!output) return <p className="py-8 text-center text-xs text-slate-400">Computing live result from Python engine...</p>;

    // MODULE I: Visual PEAS Diagram
    if (active === 'I' && output.peas) {
      const p = output.peas;
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {[
              { title: 'Performance Measure', items: p.performance_measure || [], tone: 'border-[#2DD4BF]/35 text-[#2DD4BF]' },
              { title: 'Environment', items: p.environment?.properties || [], tone: 'border-[#7DD3FC]/35 text-[#7DD3FC]' },
              { title: 'Actuators', items: p.actuators || [], tone: 'border-[#A78BFA]/35 text-[#d8b4fe]' },
              { title: 'Sensors', items: p.sensors || [], tone: 'border-[#2DD4BF]/35 text-[#2DD4BF]' },
            ].map((quad) => (
              <div key={quad.title} className={`rounded-2xl border bg-[#0b1525]/80 p-4 ${quad.tone}`}>
                <div className="mb-2 text-xs font-bold uppercase tracking-wider">{quad.title}</div>
                <ul className="space-y-1 text-xs text-slate-300">
                  {quad.items.map((it: string) => <li key={it}>• {it}</li>)}
                </ul>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-3">
            {(output.pipeline_stages || []).map((st: string, i: number) => (
              <React.Fragment key={st}>
                <StatusBadge tone="ice">{st}</StatusBadge>
                {i < output.pipeline_stages.length - 1 && <ArrowRight className="h-3 w-3 text-slate-500" />}
              </React.Fragment>
            ))}
          </div>
        </div>
      );
    }

    // MODULE II & III: Interactive SVG Graph + Expansion Metrics
    if ((active === 'II' || active === 'III') && output.result) {
      const r = output.result;
      const cmp = output.comparison;
      const pathSet = new Set<string>(r.path || []);
      const isPathEdge = (u: string, v: string) => {
        const arr: string[] = r.path || [];
        for (let i = 0; i < arr.length - 1; i++) {
          if ((arr[i] === u && arr[i + 1] === v) || (arr[i] === v && arr[i + 1] === u)) return true;
        }
        return false;
      };
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <svg viewBox="0 0 580 285" className="w-full rounded-2xl border border-white/10 bg-[#070D18]/90">
              {GRAPH_EDGES.map(([u, v], i) => {
                const [x1, y1] = GRAPH_COORDS[u];
                const [x2, y2] = GRAPH_COORDS[v];
                const hit = isPathEdge(u, v);
                return (
                  <line
                    key={i}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={hit ? '#2DD4BF' : 'rgba(125,211,252,0.22)'}
                    strokeWidth={hit ? 4.5 : 2}
                  />
                );
              })}
              {Object.entries(GRAPH_COORDS).map(([id, [cx, cy]]) => {
                const onPath = pathSet.has(id);
                const isEnd = id === r.start_room || id === r.goal_room;
                return (
                  <g key={id}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isEnd ? 28 : 24}
                      fill={onPath ? '#163d4a' : '#111d2e'}
                      stroke={isEnd ? '#2DD4BF' : onPath ? '#7DD3FC' : 'rgba(255,255,255,0.2)'}
                      strokeWidth={isEnd ? 3 : 1.5}
                    />
                    <text x={cx} y={cy + 4} textAnchor="middle" fill="#F1F5F9" fontSize="10" fontWeight="600">
                      {id.replace('_', ' ')}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-white/5 p-3"><div className="text-slate-400">Total Cost</div><div className="mt-1 font-mono text-lg font-bold text-[#2DD4BF]">{r.total_cost}</div></div>
                <div className="rounded-xl bg-white/5 p-3"><div className="text-slate-400">Expanded</div><div className="mt-1 font-mono text-lg font-bold text-[#7DD3FC]">{r.nodes_expanded}</div></div>
                <div className="rounded-xl bg-white/5 p-3"><div className="text-slate-400">Vs {cmp?.algorithm?.split(' ')[0]}</div><div className="mt-1 font-mono text-lg font-bold text-[#A78BFA]">{cmp?.nodes_expanded}</div></div>
              </div>
              <p className="rounded-xl border border-[#2DD4BF]/25 bg-[#0b1525]/80 p-3 text-slate-300">{r.explanation}</p>
              <div className="max-h-40 space-y-1.5 overflow-y-auto">
                {(r.expansion_order || []).map((step: any, i: number) => (
                  <div key={i} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-1.5 font-mono text-[11px]">
                    <span className="text-white">{i + 1}. {step.room_id}</span>
                    <span className="text-[#7DD3FC]">
                      g={step.g_cost}{step.h_cost !== undefined ? `  h=${step.h_cost}  f=${step.f_cost}` : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      );
    }

    // MODULE IV: CSP Assignment Cards
    if (active === 'IV' && output.assignments) {
      return (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={output.satisfiable ? 'teal' : 'rose'}>
              {output.satisfiable ? 'SATISFIABLE' : 'UNSATISFIABLE'}
            </StatusBadge>
            <StatusBadge tone="ice">Nodes: {output.nodes_visited}</StatusBadge>
            <StatusBadge tone="violet">Backtracks: {output.backtracks}</StatusBadge>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
            {output.assignments.map((a: any) => (
              <div key={a.task_id} className="rounded-2xl border border-[#2DD4BF]/30 bg-[#0b1525]/85 p-3.5">
                <div className="font-semibold text-white">{a.title}</div>
                <div className="mt-1.5 text-[#2DD4BF]">{a.caregiver_name}</div>
                <div className="font-mono text-[#7DD3FC]">{a.slot_label}</div>
                <div className="mt-1 text-[10px] text-slate-400">Skill: {a.required_skill}</div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    // MODULE V: Forward-Chaining Flow
    if (active === 'V' && output.fired_rules) {
      return (
        <div className="grid grid-cols-1 gap-4 text-xs lg:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-[#0b1525]/80 p-4">
            <div className="mb-2 font-semibold uppercase tracking-wider text-[#7DD3FC]">Initial Facts ({output.initial_facts?.length || 0})</div>
            <div className="flex flex-wrap gap-1.5">
              {(output.initial_facts || []).map((f: string) => <StatusBadge key={f} tone="slate">{f}</StatusBadge>)}
            </div>
          </div>
          <div className="rounded-2xl border border-[#2DD4BF]/30 bg-[#0b1525]/80 p-4">
            <div className="mb-2 font-semibold uppercase tracking-wider text-[#2DD4BF]">Fired Rules ({output.rules_fired_count})</div>
            <div className="space-y-2">
              {(output.fired_rules || []).map((r: any) => (
                <div key={r.rule_id} className="rounded-lg bg-white/5 p-2">
                  <div className="font-semibold text-white">{r.rule_id}: {r.name}</div>
                  <div className="font-mono text-[10px] text-[#7DD3FC]">Pass {r.iteration} → {r.recommended_task}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-[#A78BFA]/30 bg-[#0b1525]/80 p-4">
            <div className="mb-2 font-semibold uppercase tracking-wider text-[#d8b4fe]">Derived Facts ({output.derived_facts?.length || 0})</div>
            <div className="flex flex-wrap gap-1.5">
              {(output.derived_facts || []).map((f: string) => <StatusBadge key={f} tone="violet">{f}</StatusBadge>)}
            </div>
          </div>
        </div>
      );
    }

    // MODULE VI: Knowledge Base Summary & Semantic Triples
    if (active === 'VI' && output.triples) {
      return (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {Object.entries(output.stats || {}).map(([k, v]) => (
              <div key={k} className="rounded-xl bg-white/5 p-3">
                <div className="text-[10px] uppercase text-slate-400">{k}</div>
                <div className="mt-1 font-mono text-lg font-bold text-[#2DD4BF]">{String(v)}</div>
              </div>
            ))}
          </div>
          <div className="max-h-72 space-y-1.5 overflow-y-auto rounded-2xl border border-white/10 bg-[#070D18]/80 p-3">
            {(output.triples || []).slice(-20).reverse().map((t: any, i: number) => (
              <div key={i} className="flex flex-wrap items-center gap-2 rounded-lg bg-white/5 px-3 py-1.5 font-mono text-[11px]">
                <span className="text-[#7DD3FC]">{t.subject}</span>
                <span className="text-[#A78BFA]">[{t.predicate}]</span>
                <span className="text-[#2DD4BF]">{t.object}</span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    // MODULE VII: State-Space Planning Steps
    if (active === 'VII' && output.steps) {
      return (
        <div className="space-y-3 text-xs">
          <p className="text-slate-300">{output.explanation}</p>
          <div className="space-y-2">
            {output.steps.map((s: any) => (
              <div key={s.step_number} className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#0b1525]/80 p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#2DD4BF]/20 font-mono text-xs font-bold text-[#2DD4BF]">
                  {s.step_number}
                </span>
                <div>
                  <div className="font-semibold text-white">{s.label}</div>
                  <div className="text-[11px] text-slate-400">{s.description}</div>
                  <div className="mt-1 font-mono text-[10px] text-[#7DD3FC]">
                    pre: [{s.preconditions.join(', ')}] → add: [{s.effects.join(', ')}]
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    // MODULE VIII: Bayesian Visual Gauge
    if (active === 'VIII' && output.posterior_probability !== undefined) {
      return (
        <div className="space-y-4 text-xs">
          <div className="rounded-2xl border border-[#2DD4BF]/30 bg-[#0b1525]/80 p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-slate-400">Prior P(UnusualEvent) = {(output.prior_probability * 100).toFixed(0)}%</span>
              <span className="font-mono text-base font-bold text-[#2DD4BF]">Posterior = {output.posterior_percent}%</span>
            </div>
            <div className="h-4 overflow-hidden rounded-full bg-white/10">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${output.posterior_percent}%` }}
                transition={{ duration: 0.55, ease: 'easeOut' }}
                className="h-full rounded-full bg-gradient-to-r from-[#7DD3FC] via-[#A78BFA] to-[#2DD4BF]"
              />
            </div>
            <p className="mt-2 text-slate-300">{output.recommendation}</p>
          </div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {(output.evidence_used || []).map((ev: any) => (
              <div key={ev.feature} className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-white">{ev.label}</span>
                  <StatusBadge tone={ev.observed ? 'violet' : 'slate'}>{String(ev.observed)}</StatusBadge>
                </div>
                <div className="mt-1 font-mono text-[11px] text-[#7DD3FC]">
                  Likelihood Ratio: {ev.likelihood_ratio}
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    // MODULE IX: Decision Tree Feature Importance + Prediction Path
    if (active === 'IX' && output.prediction && output.model) {
      const m = output.model.metrics;
      const pred = output.prediction;
      return (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div className="space-y-3 rounded-2xl border border-[#2DD4BF]/30 bg-[#0b1525]/85 p-4">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">Live Priority Prediction</span>
                <StatusBadge tone={pred.predicted_priority === 'high' ? 'rose' : pred.predicted_priority === 'medium' ? 'ice' : 'teal'}>
                  {pred.predicted_priority.toUpperCase()}
                </StatusBadge>
              </div>
              <div className="space-y-2">
                {Object.entries(pred.class_probabilities).map(([k, v]: any) => (
                  <div key={k}>
                    <div className="mb-0.5 flex justify-between font-mono text-[11px]">
                      <span className="capitalize text-slate-300">{k}</span>
                      <span className="text-[#2DD4BF]">{(v * 100).toFixed(1)}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full bg-gradient-to-r from-[#7DD3FC] to-[#2DD4BF]" style={{ width: `${v * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="rounded-xl bg-white/5 p-2.5 font-mono text-[11px] text-[#7DD3FC]">
                Path: {pred.decision_path.join(' → ')}
              </div>
            </div>

            <div className="space-y-2.5 rounded-2xl border border-white/10 bg-[#0b1525]/85 p-4">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">Feature Importance (Synthetic Tree)</span>
                <StatusBadge tone="ice">Acc {m.accuracy_percent}%</StatusBadge>
              </div>
              {(output.model.feature_importances || []).map((fi: any) => (
                <div key={fi.feature}>
                  <div className="mb-0.5 flex justify-between font-mono text-[11px]">
                    <span className="text-slate-300">{fi.feature}</span>
                    <span className="text-[#A78BFA]">{(fi.importance * 100).toFixed(1)}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-gradient-to-r from-[#A78BFA] to-[#2DD4BF]" style={{ width: `${Math.max(4, fi.importance * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <p className="text-[11px] text-slate-400">
            <CheckCircle2 className="mr-1 inline h-3.5 w-3.5 text-[#2DD4BF]" /> {pred.disclaimer}
          </p>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="space-y-5">
      <SpatialCard className="p-4" interactive={false}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <FlaskConical className="h-4 w-4 text-[#2DD4BF]" /> FAI Modules I–IX Visual Lab
          </div>
          <button onClick={() => setShowRaw(!showRaw)} className="btn-secondary px-2.5 py-1 text-[11px]">
            <Code2 className="h-3.5 w-3.5" /> {showRaw ? 'Hide Raw JSON' : 'Show Raw JSON'}
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {MODULES.map((m) => (
            <button
              key={m.id}
              onClick={() => setActive(m.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                active === m.id
                  ? 'border-[#2DD4BF] bg-[#2DD4BF]/18 text-[#2DD4BF] shadow-[0_0_18px_rgba(45,212,191,0.16)]'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:border-[#7DD3FC]/40 hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </SpatialCard>

      {/* Parameter Controls */}
      {(active === 'II' || active === 'III') && (
        <SpatialCard className="flex flex-wrap items-end gap-3 p-4" interactive={false}>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Start Room</label>
            <select value={startRoom} onChange={(e) => setStartRoom(e.target.value)} className="glass-input">
              {Object.keys(GRAPH_COORDS).map((rm) => <option key={rm} value={rm} className="bg-[#070D18]">{rm.replace('_', ' ')}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Goal Room</label>
            <select value={goalRoom} onChange={(e) => setGoalRoom(e.target.value)} className="glass-input">
              {Object.keys(GRAPH_COORDS).map((rm) => <option key={rm} value={rm} className="bg-[#070D18]">{rm.replace('_', ' ')}</option>)}
            </select>
          </div>
          <button onClick={() => runModule(active)} className="btn-primary text-xs"><Play className="h-3.5 w-3.5" /> Run {active === 'II' ? 'UCS' : 'A*'}</button>
        </SpatialCard>
      )}

      {active === 'V' && (
        <SpatialCard className="space-y-3 p-4" interactive={false}>
          <div className="flex flex-wrap gap-2">
            {['motion_absent_long', 'daytime', 'nighttime', 'hallway_motion_detected', 'chair_occupied_long', 'hydration_due', 'kitchen_temp_elevated', 'kitchen_motion_absent', 'routine_missed', 'high_posterior_probability'].map((f) => (
              <button
                key={f}
                onClick={() => toggleFact(f)}
                className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] transition ${
                  selectedFacts.includes(f) ? 'border-[#2DD4BF] bg-[#2DD4BF]/18 text-[#2DD4BF]' : 'border-white/10 bg-white/5 text-slate-400'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <button onClick={() => runModule('V')} className="btn-primary text-xs"><Play className="h-3.5 w-3.5" /> Run Forward Chaining</button>
        </SpatialCard>
      )}

      {active === 'VI' && (
        <SpatialCard className="flex flex-wrap items-end gap-2 p-4" interactive={false}>
          <input value={newSubj} onChange={(e) => setNewSubj(e.target.value)} placeholder="subject" className="glass-input w-32 text-xs" />
          <input value={newPred} onChange={(e) => setNewPred(e.target.value)} placeholder="predicate" className="glass-input w-32 text-xs" />
          <input value={newObj} onChange={(e) => setNewObj(e.target.value)} placeholder="object" className="glass-input w-36 text-xs" />
          <button onClick={addKbFact} className="btn-primary text-xs">Add Triple</button>
        </SpatialCard>
      )}

      {active === 'VIII' && (
        <SpatialCard className="space-y-3 p-4" interactive={false}>
          <div className="flex flex-wrap gap-2">
            {Object.entries(evidence).map(([k, val]) => (
              <button
                key={k}
                onClick={() => setEvidence((prev) => ({ ...prev, [k]: !prev[k] }))}
                className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] ${
                  val ? 'border-[#A78BFA] bg-[#A78BFA]/20 text-[#d8b4fe]' : 'border-white/10 bg-white/5 text-slate-400'
                }`}
              >
                {k}: {String(val)}
              </button>
            ))}
          </div>
          <button onClick={() => runModule('VIII')} className="btn-primary text-xs"><Play className="h-3.5 w-3.5" /> Compute Posterior</button>
        </SpatialCard>
      )}

      {active === 'IX' && (
        <SpatialCard className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-4" interactive={false}>
          <label className="text-xs text-slate-300">
            Inactivity: {inactivityMin}m
            <input type="range" min="0" max="120" value={inactivityMin} onChange={(e) => setInactivityMin(Number(e.target.value))} className="mt-1 w-full accent-[#2DD4BF]" />
          </label>
          <label className="text-xs text-slate-300">
            Anomaly: {anomalyScore}
            <input type="range" min="0" max="1" step="0.05" value={anomalyScore} onChange={(e) => setAnomalyScore(Number(e.target.value))} className="mt-1 w-full accent-[#2DD4BF]" />
          </label>
          <label className="text-xs text-slate-300">
            Bayes Posterior: {bayesPost}
            <input type="range" min="0" max="1" step="0.05" value={bayesPost} onChange={(e) => setBayesPost(Number(e.target.value))} className="mt-1 w-full accent-[#A78BFA]" />
          </label>
          <div className="flex items-end gap-2">
            <button onClick={() => setRoutineMissed(routineMissed ? 0 : 1)} className="btn-secondary text-xs">Missed: {routineMissed}</button>
            <button onClick={() => runModule('IX')} className="btn-primary text-xs">Predict</button>
          </div>
        </SpatialCard>
      )}

      {/* Primary Visualization Panel */}
      <SpatialCard className="p-5" interactive={false}>
        <div className="mb-3 flex items-center justify-between">
          <h4 className="text-sm font-semibold text-white">Module {active} Visualization</h4>
          <StatusBadge tone="teal">{loading ? 'COMPUTING...' : 'LIVE RESULT'}</StatusBadge>
        </div>
        {renderVisual()}
      </SpatialCard>

      {/* Optional Collapsible Raw JSON Inspector */}
      <AnimatePresence>
        {showRaw && output && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <pre className="max-h-96 overflow-auto rounded-2xl border border-white/10 bg-[#070D18] p-4 font-mono text-[11px] leading-relaxed text-slate-300">
              {JSON.stringify(output, null, 2)}
            </pre>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
