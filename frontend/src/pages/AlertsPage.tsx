import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldAlert, CheckCircle2, ChevronDown } from 'lucide-react';
import { api } from '../services/api';
import { useSimulation } from '../context/SimulationContext';
import type { AlertItem } from '../types/api';
import { SpatialCard } from '../components/SpatialPrimitives';
import { LoadingPanel, ErrorPanel, EmptyPanel, StatusBadge } from '../components/ui/StateViews';

export const AlertsPage: React.FC = () => {
  const { dataRevision, refreshAll } = useSimulation();
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'high' | 'medium' | 'low' | 'unack'>('all');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      const res = await api.alerts(50);
      setAlerts(res.alerts);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load alerts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [dataRevision]);

  const acknowledge = async (id: number) => {
    await api.ackAlert(id);
    await load();
    refreshAll();
  };

  if (loading && !alerts.length) return <LoadingPanel label="Loading simulated alerts..." />;
  if (error) return <ErrorPanel message={error} onRetry={load} />;

  const filtered = alerts.filter((a) => {
    if (filter === 'unack') return !a.acknowledged;
    if (filter === 'all') return true;
    return a.severity === filter;
  });

  const filters: Array<{ id: typeof filter; label: string }> = [
    { id: 'all', label: `All (${alerts.length})` },
    { id: 'unack', label: `Unack (${alerts.filter((a) => !a.acknowledged).length})` },
    { id: 'high', label: 'High' },
    { id: 'medium', label: 'Medium' },
    { id: 'low', label: 'Low' },
  ];

  return (
    <div className="space-y-4">
      <SpatialCard className="flex flex-wrap items-center justify-between gap-3 border-[#FB7185]/25 p-4" interactive={false}>
        <div className="flex items-center gap-3 text-xs text-slate-300">
          <ShieldAlert className="h-5 w-5 shrink-0 text-[#FB7185]" />
          <span>
            Simulated activity alerts only. Uncertainty reflects Bayesian likelihood across synthetic sensors — <strong>not</strong> medical alarms.
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {filters.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                filter === f.id
                  ? 'border-[#2DD4BF]/50 bg-[#2DD4BF]/15 text-[#2DD4BF]'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:text-white'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </SpatialCard>

      {filtered.length === 0 ? (
        <EmptyPanel title="No alerts match this filter" subtitle="Switch filters or run a simulated scenario." />
      ) : (
        <div className="space-y-3">
          {filtered.map((al) => {
            const expanded = expandedId === al.id;
            const pct = Math.round(al.posterior_probability * 100);
            return (
              <SpatialCard
                key={al.id}
                className={`p-4 ${!al.acknowledged && al.severity === 'high' ? 'border-[#FB7185]/45' : ''}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <button
                    onClick={() => setExpandedId(expanded ? null : al.id)}
                    className="min-w-0 flex-1 space-y-1.5 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm font-semibold text-white">{al.title}</h4>
                      <StatusBadge tone={al.severity === 'high' ? 'rose' : al.severity === 'medium' ? 'ice' : 'slate'}>
                        {al.severity.toUpperCase()}
                      </StatusBadge>
                      <StatusBadge tone="violet">Posterior {pct}%</StatusBadge>
                      <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                    </div>
                    {/* Bayesian uncertainty bar */}
                    <div className="h-1.5 w-48 overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full rounded-full ${pct >= 70 ? 'bg-[#FB7185]' : pct >= 40 ? 'bg-[#A78BFA]' : 'bg-[#7DD3FC]'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Room: {al.room_id.replace('_', ' ')} • {new Date(al.timestamp).toLocaleString()}
                    </p>
                  </button>

                  <div>
                    {al.acknowledged ? (
                      <StatusBadge tone="teal">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Acknowledged
                      </StatusBadge>
                    ) : (
                      <button onClick={() => acknowledge(al.id)} className="btn-secondary text-xs">
                        Acknowledge
                      </button>
                    )}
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
                      <p className="mt-3 border-t border-white/10 pt-3 text-xs leading-relaxed text-slate-300">
                        {al.description}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </SpatialCard>
            );
          })}
        </div>
      )}
    </div>
  );
};
