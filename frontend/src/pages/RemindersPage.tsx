import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Trash2, CheckCircle2, Circle, Pencil, Clock, MapPin, ChevronDown } from 'lucide-react';
import { api } from '../services/api';
import { useSimulation } from '../context/SimulationContext';
import type { ReminderItem } from '../types/api';
import { SpatialCard, SpatialDrawer } from '../components/SpatialPrimitives';
import { LoadingPanel, ErrorPanel, EmptyPanel, StatusBadge } from '../components/ui/StateViews';

const CATEGORY_DOT: Record<string, string> = {
  hydration: 'bg-[#2DD4BF] shadow-[0_0_12px_rgba(45,212,191,0.6)]',
  mobility: 'bg-[#7DD3FC] shadow-[0_0_12px_rgba(125,211,252,0.6)]',
  comfort: 'bg-[#A78BFA] shadow-[0_0_12px_rgba(167,139,250,0.6)]',
  routine: 'bg-slate-300 shadow-[0_0_10px_rgba(203,213,225,0.45)]',
};

const CATEGORY_TONE: Record<string, 'teal' | 'ice' | 'violet' | 'slate'> = {
  hydration: 'teal',
  mobility: 'ice',
  comfort: 'violet',
  routine: 'slate',
};

export const RemindersPage: React.FC = () => {
  const { refreshAll } = useSimulation();
  const [items, setItems] = useState<ReminderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  // Sliding glass drawer state for create OR edit
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ReminderItem | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('hydration');
  const [time, setTime] = useState('14:00');
  const [roomId, setRoomId] = useState('living_room');
  const [notes, setNotes] = useState('');

  const load = async () => {
    try {
      setLoading(true);
      const res = await api.reminders();
      setItems(res.reminders);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reminders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setEditingItem(null);
    setTitle('');
    setCategory('hydration');
    setTime('14:00');
    setRoomId('living_room');
    setNotes('');
    setDrawerOpen(true);
  };

  const openEdit = (item: ReminderItem) => {
    setEditingItem(item);
    setTitle(item.title);
    setCategory(item.category);
    setTime(item.scheduled_time);
    setRoomId(item.room_id);
    setNotes(item.notes || '');
    setDrawerOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingItem) {
      await api.updateReminder(editingItem.id, { scheduled_time: time, notes: notes.trim() });
    } else {
      if (!title.trim()) return;
      await api.createReminder({
        resident_id: 'res_1',
        title: title.trim(),
        category,
        scheduled_time: time,
        room_id: roomId,
        recurrence: 'daily',
        notes: notes.trim(),
      });
    }
    setDrawerOpen(false);
    await load();
    refreshAll();
  };

  const toggleDone = async (item: ReminderItem) => {
    await api.updateReminder(item.id, { completed: !item.completed });
    await load();
    refreshAll();
  };

  const remove = async (id: number) => {
    await api.deleteReminder(id);
    await load();
    refreshAll();
  };

  if (loading && !items.length) return <LoadingPanel label="Loading daily timeline..." />;
  if (error) return <ErrorPanel message={error} onRetry={load} />;

  const doneCount = items.filter((i) => i.completed).length;

  return (
    <div className="relative space-y-5 pb-20">
      {/* Header summary bar */}
      <SpatialCard className="flex flex-wrap items-center justify-between gap-4 p-5" interactive={false}>
        <div>
          <h3 className="text-sm font-semibold text-white">Interactive Daily Timeline</h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Scheduled Reminders &amp; Routines • {doneCount} of {items.length} completed today
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden h-2 w-36 overflow-hidden rounded-full bg-white/10 sm:block">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${items.length ? (doneCount / items.length) * 100 : 0}%` }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
              className="h-full rounded-full bg-gradient-to-r from-[#2DD4BF] to-[#7DD3FC]"
            />
          </div>
        </div>
      </SpatialCard>

      {/* Chronological Timeline */}
      {items.length === 0 ? (
        <EmptyPanel title="Your daily timeline is clear" subtitle="Click Add Reminder to schedule a gentle routine cue." />
      ) : (
        <div className="relative space-y-3.5 pl-16 sm:pl-24">
          {/* Vertical glowing timeline spine */}
          <div
            className="absolute bottom-2 left-[2.35rem] top-2 w-px sm:left-[4.25rem]"
            style={{ background: 'linear-gradient(180deg, rgba(45,212,191,0.5), rgba(125,211,252,0.25), rgba(167,139,250,0.4))' }}
          />
          <AnimatePresence>
            {items.map((r, idx) => {
              const expanded = expandedId === r.id;
              return (
                <motion.div
                  key={r.id}
                  layout
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 16, scale: 0.96 }}
                  transition={{ duration: 0.25, delay: Math.min(idx * 0.04, 0.24) }}
                  className="relative"
                >
                  {/* Time badge */}
                  <span className="absolute -left-16 top-4 w-12 text-right font-mono text-xs font-semibold text-[#7DD3FC] sm:-left-24 sm:w-14">
                    {r.scheduled_time}
                  </span>
                  {/* Glowing category node */}
                  <span
                    className={`absolute -left-[1.95rem] top-[1.35rem] h-3.5 w-3.5 rounded-full border-2 border-[#070D18] sm:-left-[2.1rem] ${
                      r.completed ? 'bg-[#2DD4BF] opacity-55' : CATEGORY_DOT[r.category] || CATEGORY_DOT.routine
                    }`}
                  />

                  <SpatialCard className={`p-4 ${r.completed ? 'opacity-75' : ''}`}>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <button
                          onClick={() => toggleDone(r)}
                          className="mt-0.5 text-[#2DD4BF] transition hover:scale-110"
                          aria-label="Toggle completed"
                        >
                          {r.completed ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5 text-slate-400" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <button
                            onClick={() => setExpandedId(expanded ? null : r.id)}
                            className="flex w-full items-center gap-2 text-left"
                          >
                            <span className={`text-sm font-semibold ${r.completed ? 'text-slate-400 line-through' : 'text-white'}`}>
                              {r.title}
                            </span>
                            <ChevronDown
                              className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${expanded ? 'rotate-180' : ''}`}
                            />
                          </button>
                          <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                            <span className="flex items-center gap-1 capitalize">
                              <MapPin className="h-3 w-3 text-[#7DD3FC]" /> {r.room_id.replace('_', ' ')}
                            </span>
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3 text-[#2DD4BF]" /> {r.recurrence}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <StatusBadge tone={CATEGORY_TONE[r.category] || 'slate'}>{r.category}</StatusBadge>
                        <button
                          onClick={() => openEdit(r)}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-[#7DD3FC]/15 hover:text-[#7DD3FC]"
                          aria-label="Edit reminder"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => remove(r.id)}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-[#FB7185]/15 hover:text-[#FB7185]"
                          aria-label="Delete reminder"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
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
                          <div className="mt-3 rounded-xl border border-white/10 bg-[#0b1525]/70 p-3 text-xs text-slate-300">
                            <strong className="text-[#7DD3FC]">Cue Notes:</strong>{' '}
                            {r.notes || 'Gentle ambient chime and display prompt.'}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </SpatialCard>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Floating Add Reminder control */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.96 }}
        onClick={openCreate}
        className="btn-primary fixed bottom-6 right-6 z-40 rounded-full px-5 py-3 shadow-[0_12px_36px_rgba(45,212,191,0.35)]"
      >
        <Plus className="h-4 w-4" /> New Reminder
      </motion.button>

      {/* Sliding glass creation/editing drawer */}
      <SpatialDrawer
        open={drawerOpen}
        title={editingItem ? 'Edit Reminder' : 'Create Daily Reminder'}
        subtitle={editingItem ? `Updating "${editingItem.title}"` : 'Add a gentle non-medical routine prompt to SQLite.'}
        onClose={() => setDrawerOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {!editingItem && (
            <div>
              <label className="mb-1 block text-xs text-slate-400">Title</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Afternoon Herbal Tea" className="glass-input w-full" required />
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Scheduled Time</label>
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="glass-input w-full" required />
            </div>
            {!editingItem && (
              <div>
                <label className="mb-1 block text-xs text-slate-400">Category</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="glass-input w-full">
                  <option value="hydration" className="bg-[#070D18]">Hydration</option>
                  <option value="mobility" className="bg-[#070D18]">Mobility</option>
                  <option value="comfort" className="bg-[#070D18]">Comfort</option>
                  <option value="routine" className="bg-[#070D18]">Routine</option>
                </select>
              </div>
            )}
          </div>
          {!editingItem && (
            <div>
              <label className="mb-1 block text-xs text-slate-400">Room</label>
              <select value={roomId} onChange={(e) => setRoomId(e.target.value)} className="glass-input w-full">
                <option value="living_room" className="bg-[#070D18]">Living Room</option>
                <option value="kitchen" className="bg-[#070D18]">Kitchen</option>
                <option value="bedroom" className="bg-[#070D18]">Bedroom</option>
                <option value="bathroom" className="bg-[#070D18]">Bathroom</option>
              </select>
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs text-slate-400">Notes</label>
            <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Gentle cue preference..." className="glass-input w-full" />
          </div>
          <button type="submit" className="btn-primary w-full">
            {editingItem ? 'Save Changes' : 'Add to Timeline'}
          </button>
        </form>
      </SpatialDrawer>
    </div>
  );
};
