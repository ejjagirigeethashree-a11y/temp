import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Activity, Clock, ChevronDown, Route } from 'lucide-react';
import { api } from '../services/api';
import { useSimulation } from '../context/SimulationContext';
import type { HistoryItem, SensorEventItem } from '../types/api';
import { SpatialCard } from '../components/SpatialPrimitives';
import { LoadingPanel, ErrorPanel, EmptyPanel, StatusBadge } from '../components/ui/StateViews';

export const ActivityPage: React.FC = () => {
  const { dataRevision } = useSimulation();
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [events, setEvents] = useState<SensorEventItem[]>([]);
  const [query, setQuery] = useState('');
  const [roomFilter, setRoomFilter] = useState('all');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      const [h, e] = await Promise.all([api.history(60), api.events(60)]);
      setHistory(h.history);
      setEvents(e.events);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load activity records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [dataRevision]);

  if (loading && !history.length) return <LoadingPanel label="Loading resident activity stream..." />;
  if (error) return <ErrorPanel message={error} onRetry={load} />;

  const q = query.toLowerCase();
  const filteredHistory = history.filter((item) => {
    const matchRoom = roomFilter === 'all' || item.room_id === roomFilter;
    const matchQ =
      !q ||
      item.task_title.toLowerCase().includes(q) ||
      item.event_type.toLowerCase().includes(q) ||
      item.reasoning_summary.toLowerCase().includes(q);
    return matchRoom && matchQ;
  });

  const rooms = ['all', 'living_room', 'kitchen', 'bedroom', 'bathroom', 'hallway'];

  return (
    <div className="space-y-5">
      <SpatialCard className="flex flex-wrap items-center gap-3 p-4" interactive={false}>
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search chronological activity, task, or AI reasoning..."
            className="glass-input w-full pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {rooms.map((r) => (
            <button
              key={r}
              onClick={() => setRoomFilter(r)}
              className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium capitalize transition ${
                roomFilter === r
                  ? 'border-[#2DD4BF]/50 bg-[#2DD4BF]/15 text-[#2DD4BF]'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:text-white'
              }`}
            >
              {r === 'all' ? 'All Rooms' : r.replace('_', ' ')}
            </button>
          ))}
        </div>
      </SpatialCard>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Chronological expandable stream */}
        <div className="space-y-3 xl:col-span-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Activity className="h-4 w-4 text-[#2DD4BF]" /> Assistance History ({filteredHistory.length})
          </h3>
          {filteredHistory.length === 0 ? (
            <EmptyPanel title="No matching assistance records" subtitle="Try clearing filters or trigger Run Live Demo." />
          ) : (
            <div className="relative space-y-3 pl-5">
              <div className="absolute bottom-2 left-2 top-2 w-px bg-gradient-to-b from-[#2DD4BF]/50 via-[#7DD3FC]/25 to-transparent" />
              {filteredHistory.map((item) => {
                const expanded = expandedId === item.id;
                return (
                  <div key={item.id} className="relative">
                    <span className="absolute -left-[0.95rem] top-5 h-2.5 w-2.5 rounded-full bg-[#2DD4BF] shadow-[0_0_8px_rgba(45,212,191,0.7)]" />
                    <SpatialCard className="p-4" onClick={() => setExpandedId(expanded ? null : item.id)}>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-white">{item.task_title}</p>
                            <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                          </div>
                          <p className="mt-0.5 text-xs text-slate-400">
                            {item.caregiver_name || 'Unassigned'} • {item.room_id.replace('_', ' ')} • {new Date(item.timestamp).toLocaleString()}
                          </p>
                        </div>
                        <div className="flex gap-1.5">
                          <StatusBadge tone={item.priority_label === 'high' ? 'rose' : item.priority_label === 'medium' ? 'ice' : 'slate'}>
                            {item.priority_label}
                          </StatusBadge>
                          <StatusBadge tone="teal">Bayes {Math.round(item.posterior_probability * 100)}%</StatusBadge>
                        </div>
                      </div>

                      <AnimatePresence>
                        {expanded && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="overflow-hidden"
                          >
                            <div className="mt-3 space-y-2 border-t border-white/10 pt-3 text-xs">
                              <p className="leading-relaxed text-slate-300">{item.reasoning_summary}</p>
                              {item.route_path.length > 0 && (
                                <div className="flex items-center gap-2 rounded-lg bg-[#0b1525]/80 px-3 py-2 font-mono text-[11px] text-[#7DD3FC]">
                                  <Route className="h-3.5 w-3.5 text-[#2DD4BF]" />
                                  {item.route_path.join(' → ')}
                                </div>
                              )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </SpatialCard>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Live sensor telemetry feed */}
        <div className="space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Clock className="h-4 w-4 text-[#A78BFA]" /> Sensor Event Stream ({events.length})
          </h3>
          <SpatialCard className="max-h-[620px] space-y-2 overflow-y-auto p-3" interactive={false}>
            {events.map((ev) => (
              <div key={ev.id} className="rounded-xl border border-white/5 bg-[#0b1525]/70 p-2.5 text-xs transition hover:border-[#2DD4BF]/30">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[#2DD4BF]">{ev.event_type}</span>
                  <span className="text-[10px] text-slate-400">{Math.round(ev.confidence * 100)}% conf</span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  {ev.sensor_id} • {ev.room_id.replace('_', ' ')} • val: {ev.value}
                </p>
              </div>
            ))}
          </SpatialCard>
        </div>
      </div>
    </div>
  );
};
