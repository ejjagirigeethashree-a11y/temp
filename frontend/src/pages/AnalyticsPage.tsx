import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, CartesianGrid } from 'recharts';
import { Download } from 'lucide-react';
import { api } from '../services/api';
import { useSimulation } from '../context/SimulationContext';
import { LoadingPanel, ErrorPanel } from '../components/ui/StateViews';

export const AnalyticsPage: React.FC = () => {
  const { dataRevision } = useSimulation();
  const [data, setData] = useState<Awaited<ReturnType<typeof api.analytics>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      const res = await api.analytics();
      setData(res);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [dataRevision]);

  const exportJson = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'silver-assist-analytics.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportCsv = () => {
    if (!data) return;
    const rows = ['room_id,room_name,event_count', ...data.events_by_room.map((r) => `${r.room_id},${r.room_name},${r.count}`)];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'silver-assist-events-by-room.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading && !data) return <LoadingPanel label="Computing analytics from SQLite..." />;
  if (error || !data) return <ErrorPanel message={error || 'No analytics data'} onRetry={load} />;

  const barColors = ['#2DD4BF', '#7DD3FC', '#A78BFA', '#FB7185', '#38bdf8'];

  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h3 className="text-sm font-semibold text-white">Backend-Derived Operational Analytics</h3>
          <p className="text-xs text-slate-400">Aggregated live from SQLite records and scikit-learn evaluation metrics.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={exportCsv} className="btn-secondary text-xs"><Download className="h-3.5 w-3.5" /> Export CSV</button>
          <button onClick={exportJson} className="btn-secondary text-xs"><Download className="h-3.5 w-3.5" /> Export JSON</button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div className="glass-card p-5">
          <h4 className="mb-4 text-sm font-semibold text-white">Simulated Sensor Events by Room</h4>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.events_by_room}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="room_name" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1525', borderColor: 'rgba(255,255,255,0.15)', borderRadius: 10 }} />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {data.events_by_room.map((_, i) => <Cell key={i} fill={barColors[i % barColors.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card p-5">
          <h4 className="mb-4 text-sm font-semibold text-white">Caregiver Tasks by Priority</h4>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.tasks_by_priority}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="priority" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0b1525', borderColor: 'rgba(255,255,255,0.15)', borderRadius: 10 }} />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  <Cell fill="#7DD3FC" />
                  <Cell fill="#A78BFA" />
                  <Cell fill="#FB7185" />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="glass-card p-4"><div className="text-xs text-slate-400">Assistance Logged</div><div className="mt-1 text-2xl font-bold text-[#2DD4BF]">{data.assistance_count}</div></div>
        <div className="glass-card p-4"><div className="text-xs text-slate-400">Total Alerts</div><div className="mt-1 text-2xl font-bold text-[#FB7185]">{data.alerts_summary.total}</div></div>
        <div className="glass-card p-4"><div className="text-xs text-slate-400">ML Accuracy</div><div className="mt-1 text-2xl font-bold text-[#7DD3FC]">{data.ml_summary.accuracy_percent}%</div></div>
        <div className="glass-card p-4"><div className="text-xs text-slate-400">Synthetic Samples</div><div className="mt-1 text-2xl font-bold text-[#A78BFA]">{data.ml_summary.total_samples}</div></div>
      </div>
    </motion.div>
  );
};
