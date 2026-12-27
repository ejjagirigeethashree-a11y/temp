import React from 'react';
import { RotateCcw, Wifi, Sliders } from 'lucide-react';
import { useSimulation } from '../context/SimulationContext';
import type { GraphicsQuality } from '../types/api';
import { SpatialCard, SpatialToggle } from '../components/SpatialPrimitives';
import { StatusBadge } from '../components/ui/StateViews';

export const SettingsPage: React.FC = () => {
  const {
    connectionStatus,
    simState,
    graphicsQuality,
    setGraphicsQuality,
    pauseAnimation,
    setPauseAnimation,
    reducedMotion,
    setReducedMotion,
    controlSim,
  } = useSimulation();

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
      <SpatialCard className="space-y-4 p-5" interactive={false}>
        <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
          <Sliders className="h-4 w-4 text-[#2DD4BF]" /> Graphics &amp; Accessibility
        </h3>
        <div>
          <label className="mb-1 block text-xs text-slate-400">3D Graphics Quality</label>
          <select
            value={graphicsQuality}
            onChange={(e) => setGraphicsQuality(e.target.value as GraphicsQuality)}
            className="glass-input w-full"
          >
            <option value="LOW" className="bg-[#070D18]">LOW (Best for ordinary laptops)</option>
            <option value="MEDIUM" className="bg-[#070D18]">MEDIUM (Balanced lighting &amp; shadows)</option>
            <option value="HIGH" className="bg-[#070D18]">HIGH (Full shadows &amp; crisp DPR)</option>
          </select>
        </div>

        <SpatialToggle
          checked={pauseAnimation}
          onChange={setPauseAnimation}
          label="Pause 3D Animations"
          description="Freeze walking gaits, sensor pulse rings, and route orb motion."
        />
        <SpatialToggle
          checked={reducedMotion}
          onChange={setReducedMotion}
          label="Reduced Motion Preference"
          description="Minimize transition distances and honor accessibility motion limits."
        />
      </SpatialCard>

      <SpatialCard className="space-y-4 p-5" interactive={false}>
        <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
          <Wifi className="h-4 w-4 text-[#7DD3FC]" /> Simulation &amp; Connection
        </h3>
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 p-3.5 text-xs">
          <span className="text-slate-300">WebSocket Status (/ws/live)</span>
          <StatusBadge tone={connectionStatus === 'connected' ? 'teal' : 'rose'}>
            {connectionStatus.toUpperCase()}
          </StatusBadge>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 p-3.5 text-xs">
          <span className="text-slate-300">Simulation Tick Count</span>
          <span className="font-mono text-sm font-bold text-[#2DD4BF]">{simState?.tick_count ?? 0}</span>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
          <label className="mb-1.5 block text-xs text-slate-300">
            Simulation Speed <span className="font-mono text-[#7DD3FC]">{simState?.speed ?? 1}x</span>
          </label>
          <input
            type="range"
            min="0.5"
            max="3"
            step="0.5"
            value={simState?.speed ?? 1}
            onChange={(e) => controlSim(simState?.running ? 'start' : 'pause', Number(e.target.value))}
            className="w-full accent-[#2DD4BF]"
          />
        </div>
        <button onClick={() => controlSim('reset')} className="btn-secondary w-full border-[#FB7185]/35 text-[#FB7185] hover:bg-[#FB7185]/10">
          <RotateCcw className="h-4 w-4" /> Reset Live Simulation State
        </button>
      </SpatialCard>
    </div>
  );
};
