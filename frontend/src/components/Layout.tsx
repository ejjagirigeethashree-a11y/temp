import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Box,
  Activity,
  Bell,
  CalendarClock,
  ShieldAlert,
  BrainCircuit,
  FlaskConical,
  BarChart3,
  Settings,
  Play,
  Loader2,
  Wifi,
  WifiOff,
  Sparkles,
} from 'lucide-react';
import { useSimulation } from '../context/SimulationContext';
import { AmbientOrbs } from './SpatialPrimitives';
import type { PageId } from '../types/api';

const NAV_ITEMS: Array<{ id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'command', label: 'Command Centre', icon: LayoutDashboard },
  { id: 'smarthome', label: 'Smart Home 3D', icon: Box },
  { id: 'activity', label: 'Resident Activity', icon: Activity },
  { id: 'reminders', label: 'Reminders & Routines', icon: Bell },
  { id: 'scheduler', label: 'Caregiver Scheduler', icon: CalendarClock },
  { id: 'alerts', label: 'Alerts', icon: ShieldAlert },
  { id: 'decisions', label: 'AI Decision Centre', icon: BrainCircuit },
  { id: 'lab', label: 'AI Algorithms Lab', icon: FlaskConical },
  { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Layout: React.FC<{
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  children: React.ReactNode;
}> = ({ activePage, onNavigate, children }) => {
  const { connectionStatus, isDemoRunning, demoFeedback, runScenario, dashboard } = useSimulation();

  const statusTone =
    connectionStatus === 'connected'
      ? 'border-[#2DD4BF]/40 bg-[#2DD4BF]/12 text-[#2DD4BF]'
      : connectionStatus === 'connecting'
      ? 'border-[#7DD3FC]/40 bg-[#7DD3FC]/12 text-[#7DD3FC]'
      : 'border-[#FB7185]/45 bg-[#FB7185]/15 text-[#FB7185]';

  const activeNav = NAV_ITEMS.find((n) => n.id === activePage);

  return (
    <div className="spatial-canvas-bg spatial-grid relative flex min-h-screen w-full text-[#F1F5F9]">
      <AmbientOrbs />

      {/* Left Glassmorphic Spatial Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-white/10 bg-[#070D18]/72 p-4 backdrop-blur-2xl lg:flex">
        <div className="mb-6 flex items-center gap-3 px-1">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#2DD4BF] to-[#7DD3FC] text-[#070D18] shadow-tealGlow">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white">Silver Assist AI</h1>
            <p className="text-[11px] text-[#7DD3FC]">Spatial Care Platform</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto pr-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            const badge =
              item.id === 'alerts' && dashboard?.metrics.unacknowledged_alerts
                ? dashboard.metrics.unacknowledged_alerts
                : 0;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`relative flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-medium transition ${
                  active ? 'text-[#2DD4BF]' : 'text-slate-300 hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="activeNavPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-xl border border-[#2DD4BF]/35 bg-[#2DD4BF]/14 shadow-[0_0_24px_rgba(45,212,191,0.12)]"
                  />
                )}
                <span className="relative z-10 flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {badge > 0 && (
                  <span className="relative z-10 rounded-full bg-[#FB7185]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#FB7185]">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-4 rounded-xl border border-white/10 bg-[#101C2C]/75 p-3 text-[10px] leading-relaxed text-slate-400">
          <strong className="text-[#7DD3FC]">Academic Simulation</strong> — Synthetic data only. Not a medical device or emergency response service.
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#070D18]/72 px-4 py-3 backdrop-blur-2xl md:px-6">
          <div className="flex items-center gap-3 overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.h2
                key={activePage}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="text-lg font-bold tracking-tight text-white md:text-xl"
              >
                {activeNav?.label ?? 'Command Centre'}
              </motion.h2>
            </AnimatePresence>
            <span className={`badge-pill ${statusTone}`}>
              {connectionStatus === 'connected' ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {connectionStatus === 'connected' ? 'LIVE WS' : connectionStatus.toUpperCase()}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {demoFeedback && (
              <motion.span
                key={demoFeedback}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="hidden max-w-xs truncate rounded-lg border border-[#2DD4BF]/25 bg-[#101C2C]/80 px-2.5 py-1 text-[11px] text-[#7DD3FC] xl:inline-block"
                title={demoFeedback}
              >
                {demoFeedback}
              </motion.span>
            )}
            <button
              onClick={() => runScenario('living_room_inactivity', 'res_1')}
              disabled={isDemoRunning}
              className="btn-primary text-xs md:text-sm"
            >
              {isDemoRunning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              Run Live Demo
            </button>
          </div>
        </header>

        {/* Mobile Nav Strip */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-white/10 bg-[#070D18]/60 px-3 py-2 lg:hidden">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  active ? 'bg-[#2DD4BF] text-[#070D18]' : 'bg-white/5 text-slate-300'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label.split(' ')[0]}
              </button>
            );
          })}
        </div>

        {/* Depth-based spatial page viewport */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 md:p-6" style={{ perspective: 1200 }}>
          <AnimatePresence mode="wait">
            <motion.div
              key={activePage}
              initial={{ opacity: 0, y: 14, scale: 0.988 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.992 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
};
