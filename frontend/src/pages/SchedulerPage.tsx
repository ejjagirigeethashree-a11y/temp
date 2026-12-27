import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CalendarClock, Sparkles, Plus, CheckCircle2, UserCheck } from 'lucide-react';
import { api } from '../services/api';
import { useSimulation } from '../context/SimulationContext';
import type { TaskItem } from '../types/api';
import { SpatialCard } from '../components/SpatialPrimitives';
import { LoadingPanel, ErrorPanel, StatusBadge } from '../components/ui/StateViews';

export const SchedulerPage: React.FC = () => {
  const { dataRevision, refreshAll, simState } = useSimulation();
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [cspResult, setCspResult] = useState<Awaited<ReturnType<typeof api.module4Schedule>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [solving, setSolving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [skill, setSkill] = useState('safety_check');
  const [roomId, setRoomId] = useState('living_room');

  const load = async () => {
    try {
      setLoading(true);
      const t = await api.tasks();
      setTasks(t.tasks);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load caregiver tasks');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [dataRevision]);

  const runCsp = async () => {
    setSolving(true);
    try {
      const res = await api.module4Schedule({});
      setCspResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSP solver failed');
    } finally {
      setSolving(false);
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await api.createTask({
      title: title.trim(),
      resident_id: 'res_1',
      room_id: roomId,
      required_skill: skill,
      priority_label: 'medium',
      priority_score: 3,
      reason: 'Scheduled manually from Caregiver Scheduler',
    });
    setTitle('');
    await load();
    refreshAll();
  };

  const markComplete = async (id: number) => {
    await api.updateTask(id, { status: 'completed' });
    await load();
    refreshAll();
  };

  if (loading && !tasks.length) return <LoadingPanel label="Loading spatial task board..." />;
  if (error) return <ErrorPanel message={error} onRetry={load} />;

  const caregivers = simState ? Object.values(simState.kb_snapshot.caregivers) : [];
  const activeStatuses = new Set(['pending', 'assigned', 'in_progress']);
  const activeTasks = tasks.filter((t) => activeStatuses.has(t.status));
  const completedTasks = tasks.filter((t) => !activeStatuses.has(t.status));

  return (
    <div className="space-y-5">
      {/* CSP Action Header */}
      <SpatialCard className="flex flex-wrap items-center justify-between gap-4 p-4" interactive={false}>
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
            <CalendarClock className="h-4 w-4 text-[#2DD4BF]" /> Spatial Task Allocation Board (CSP Backtracking)
          </h3>
          <p className="text-xs text-slate-400">
            Active workload counts only unresolved tasks ({activeTasks.length} active • {completedTasks.length} completed/historical).
          </p>
        </div>
        <button onClick={runCsp} disabled={solving} className="btn-primary text-xs">
          <Sparkles className="h-4 w-4" />
          {solving ? 'Solving CSP...' : 'Solve Schedule (CSP)'}
        </button>
      </SpatialCard>

      {/* Caregiver Profile Cards with accurate active capacity bars */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {caregivers.map((cg) => {
          const activeCount = activeTasks.filter((t) => t.caregiver_id === cg.caregiver_id).length;
          const pct = Math.min(100, Math.round((activeCount / Math.max(1, cg.max_tasks)) * 100));
          const barColor = activeCount >= cg.max_tasks ? 'bg-[#FB7185]' : pct >= 75 ? 'bg-amber-400' : 'bg-[#2DD4BF]';
          return (
            <SpatialCard key={cg.caregiver_id} className="p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2DD4BF]/15 text-[#2DD4BF]">
                    <UserCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{cg.name}</p>
                    <p className="text-[11px] text-slate-400">{cg.role}</p>
                  </div>
                </div>
                <StatusBadge tone={activeCount >= cg.max_tasks ? 'rose' : 'teal'}>
                  {activeCount >= cg.max_tasks ? 'at capacity' : cg.status}
                </StatusBadge>
              </div>
              <div className="mt-3 flex flex-wrap gap-1">
                {cg.skills.map((s) => (
                  <span key={s} className="rounded-md bg-white/5 px-2 py-0.5 text-[10px] text-[#7DD3FC]">
                    {s}
                  </span>
                ))}
              </div>
              <div className="mt-3 space-y-1.5 border-t border-white/10 pt-2.5 text-[11px] text-slate-400">
                <div className="flex items-center justify-between">
                  <span>Room: {cg.current_room.replace('_', ' ')}</span>
                  <span className={`font-mono font-semibold ${activeCount >= cg.max_tasks ? 'text-[#FB7185]' : 'text-[#2DD4BF]'}`}>
                    Active: {activeCount}/{cg.max_tasks}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            </SpatialCard>
          );
        })}
      </div>

      {/* Live CSP Assignment Matrix */}
      {cspResult && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <SpatialCard className="space-y-3 border-[#2DD4BF]/35 p-4" interactive={false}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusBadge tone={cspResult.satisfiable ? 'teal' : 'rose'}>
                {cspResult.satisfiable ? 'SATISFIABLE SCHEDULE' : 'UNSATISFIABLE'}
              </StatusBadge>
              <span className="font-mono text-xs text-slate-300">
                Checked: {cspResult.nodes_visited} • Backtracks: {cspResult.backtracks}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {cspResult.constraints_checked.map((c) => (
                <span key={c} className="rounded-full border border-[#7DD3FC]/25 bg-[#7DD3FC]/10 px-2.5 py-0.5 text-[10px] text-[#7DD3FC]">
                  ✓ {c}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-4">
              {cspResult.assignments.map((a, idx) => (
                <motion.div
                  key={a.task_id}
                  initial={{ opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: idx * 0.06 }}
                  className="rounded-xl border border-[#2DD4BF]/25 bg-[#0b1525]/85 p-3 text-xs"
                >
                  <p className="font-semibold text-white">{a.title}</p>
                  <p className="mt-1 text-[#2DD4BF]">{a.caregiver_name}</p>
                  <p className="font-mono text-[11px] text-[#7DD3FC]">{a.slot_label}</p>
                  <p className="mt-1 text-[10px] text-slate-400">Skill: {a.required_skill}</p>
                </motion.div>
              ))}
            </div>
          </SpatialCard>
        </motion.div>
      )}

      {/* Create & Lanes */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <SpatialCard className="h-fit space-y-3 p-4" interactive={false}>
          <form onSubmit={handleAddTask} className="space-y-3">
            <h4 className="flex items-center gap-1.5 text-sm font-semibold text-white">
              <Plus className="h-4 w-4 text-[#7DD3FC]" /> Add Simulated Task
            </h4>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Task title..." className="glass-input w-full" required />
            <select value={skill} onChange={(e) => setSkill(e.target.value)} className="glass-input w-full">
              <option value="safety_check" className="bg-[#070D18]">safety_check</option>
              <option value="hydration" className="bg-[#070D18]">hydration</option>
              <option value="mobility" className="bg-[#070D18]">mobility</option>
              <option value="kitchen" className="bg-[#070D18]">kitchen</option>
              <option value="comfort" className="bg-[#070D18]">comfort</option>
            </select>
            <select value={roomId} onChange={(e) => setRoomId(e.target.value)} className="glass-input w-full">
              <option value="living_room" className="bg-[#070D18]">Living Room</option>
              <option value="kitchen" className="bg-[#070D18]">Kitchen</option>
              <option value="bedroom" className="bg-[#070D18]">Bedroom</option>
              <option value="bathroom" className="bg-[#070D18]">Bathroom</option>
            </select>
            <button type="submit" className="btn-secondary w-full">Create Task</button>
          </form>
        </SpatialCard>

        <div className="space-y-4 xl:col-span-2">
          <div className="space-y-2.5">
            <h4 className="text-sm font-semibold text-white">Active Tasks ({activeTasks.length})</h4>
            {activeTasks.map((t) => (
              <SpatialCard key={t.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                <div>
                  <p className="text-sm font-semibold text-white">{t.title}</p>
                  <p className="text-xs text-slate-400">
                    {t.room_id.replace('_', ' ')} • Skill: {t.required_skill} • Caregiver: {t.caregiver_id || 'Unassigned'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge tone={t.priority_label === 'high' ? 'rose' : t.priority_label === 'medium' ? 'ice' : 'slate'}>
                    {t.priority_label}
                  </StatusBadge>
                  <StatusBadge tone="violet">{t.status}</StatusBadge>
                  <button onClick={() => markComplete(t.id)} className="btn-secondary px-2.5 py-1 text-[11px]">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#2DD4BF]" /> Done
                  </button>
                </div>
              </SpatialCard>
            ))}
          </div>

          {completedTasks.length > 0 && (
            <div className="space-y-2 pt-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Completed &amp; Historical ({completedTasks.length})
              </h4>
              {completedTasks.map((t) => (
                <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/[0.03] px-3.5 py-2.5 opacity-75">
                  <div>
                    <p className="text-xs font-medium text-slate-300 line-through">{t.title}</p>
                    <p className="text-[11px] text-slate-500">{t.room_id.replace('_', ' ')} • {t.caregiver_id || 'Unassigned'}</p>
                  </div>
                  <StatusBadge tone="teal">{t.status}</StatusBadge>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
