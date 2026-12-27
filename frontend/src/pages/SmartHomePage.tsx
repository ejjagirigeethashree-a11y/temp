import React, { Suspense, lazy } from 'react';
import { motion } from 'framer-motion';
import { Radio, MapPin, ShieldCheck } from 'lucide-react';
import { useSimulation } from '../context/SimulationContext';
import { LoadingPanel, StatusBadge } from '../components/ui/StateViews';

const SmartHome3D = lazy(() =>
  import('../components/SmartHome3D').then((m) => ({ default: m.SmartHome3D }))
);

export const SmartHomePage: React.FC = () => {
  const { simState, selectedRoomId, setSelectedRoomId } = useSimulation();
  if (!simState) return <LoadingPanel label="Loading 3D Smart Home geometry..." />;

  const kb = simState.kb_snapshot;
  const rooms = Object.values(kb.rooms);
  const selectedRoom = selectedRoomId ? kb.rooms[selectedRoomId] : rooms[0];
  const roomSensors = selectedRoom
    ? Object.values(kb.sensors).filter((s) => s.room_id === selectedRoom.room_id)
    : [];

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-1 gap-5 xl:grid-cols-4">
      <div className="xl:col-span-3">
        <Suspense fallback={<LoadingPanel label="Initializing Three.js scene..." />}>
          <SmartHome3D heightClass="h-[calc(100vh-145px)] min-h-[540px]" />
        </Suspense>
      </div>

      <div className="space-y-4">
        <div className="glass-card p-4">
          <h3 className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-white">
            <MapPin className="h-4 w-4 text-[#2DD4BF]" /> Rooms (KB Nodes)
          </h3>
          <div className="space-y-1.5">
            {rooms.map((r) => {
              const active = selectedRoom?.room_id === r.room_id;
              return (
                <button
                  key={r.room_id}
                  onClick={() => setSelectedRoomId(r.room_id)}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                    active
                      ? 'border-[#2DD4BF]/50 bg-[#2DD4BF]/12 text-[#2DD4BF]'
                      : 'border-white/5 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <span className="font-medium">{r.name}</span>
                  <span className="font-mono text-[10px] opacity-80">({r.x}, {r.z})</span>
                </button>
              );
            })}
          </div>
        </div>

        {selectedRoom && (
          <div className="glass-card p-4">
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-sm font-semibold text-white">{selectedRoom.name}</h4>
              <StatusBadge tone="ice">{selectedRoom.room_type}</StatusBadge>
            </div>
            <p className="mb-3 text-xs text-slate-300">{selectedRoom.description}</p>
            <h5 className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#7DD3FC]">
              <Radio className="h-3.5 w-3.5" /> Sensors ({roomSensors.length})
            </h5>
            <div className="space-y-2">
              {roomSensors.map((s) => (
                <div key={s.sensor_id} className="rounded-xl border border-white/5 bg-[#0b1525]/70 p-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-100">{s.name}</span>
                    <StatusBadge tone={s.status === 'active' ? 'teal' : 'slate'}>{s.status}</StatusBadge>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] text-slate-400">
                    <span>Val: {s.last_value}</span>
                    <span>Bat: {s.battery}%</span>
                    <span className="flex items-center gap-1 text-[#2DD4BF]">
                      <ShieldCheck className="h-3 w-3" /> {Math.round(s.reliability * 100)}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};
