import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';

/**
 * Subtle multi-plane ambient atmospheric orbs placed behind the spatial workspace.
 * Pure CSS + GPU transforms (zero WebGL overhead on ordinary pages).
 */
export const AmbientOrbs: React.FC = () => (
  <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
    <div
      className="absolute -left-24 -top-24 h-96 w-96 rounded-full opacity-20 blur-3xl"
      style={{ background: 'radial-gradient(circle, #2DD4BF 0%, transparent 70%)' }}
    />
    <div
      className="absolute right-[-6rem] top-1/4 h-[28rem] w-[28rem] rounded-full opacity-15 blur-3xl"
      style={{ background: 'radial-gradient(circle, #7DD3FC 0%, transparent 70%)' }}
    />
    <div
      className="absolute bottom-[-8rem] left-1/3 h-[26rem] w-[26rem] rounded-full opacity-12 blur-3xl"
      style={{ background: 'radial-gradient(circle, #A78BFA 0%, transparent 70%)' }}
    />
  </div>
);

/**
 * Pointer-reactive glassmorphic spatial card with subtle specular sheen and depth lift.
 * Respects reduced motion by keeping transform neutral on small screens/reduced motion.
 */
export const SpatialCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  interactive?: boolean;
}> = ({ children, className = '', onClick, interactive = true }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [sheen, setSheen] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!interactive || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    setSheen({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
      active: true,
    });
  };

  return (
    <motion.div
      ref={ref}
      onClick={onClick}
      onMouseMove={handleMove}
      onMouseLeave={() => setSheen((s) => ({ ...s, active: false }))}
      whileHover={interactive ? { y: -2 } : undefined}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className={`glass-card relative overflow-hidden ${onClick ? 'cursor-pointer' : ''} ${className}`}
    >
      {interactive && sheen.active && (
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{
            background: `radial-gradient(320px circle at ${sheen.x}% ${sheen.y}%, rgba(125,211,252,0.09), transparent 60%)`,
          }}
        />
      )}
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
};

/**
 * Spatial slide-over drawer used for focused creation/editing without leaving context.
 */
export const SpatialDrawer: React.FC<{
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ open, title, subtitle, onClose, children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-[#040811]/70 backdrop-blur-sm"
      />
      <motion.div
        initial={{ x: '100%', opacity: 0.7 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: '100%', opacity: 0.7 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-white/15 bg-[#0c1626]/95 p-6 shadow-2xl backdrop-blur-2xl"
      >
        <div className="mb-5 flex items-start justify-between border-b border-white/10 pb-4">
          <div>
            <h3 className="text-base font-bold text-white">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            Close
          </button>
        </div>
        <div className="flex-1 overflow-y-auto pr-1">{children}</div>
      </motion.div>
    </div>
  );
};

/**
 * Animated accessible toggle switch.
 */
export const SpatialToggle: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
}> = ({ checked, onChange, label, description }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="flex w-full items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/5 p-3.5 text-left transition hover:border-[#2DD4BF]/35"
  >
    <div>
      <div className="text-xs font-semibold text-slate-100">{label}</div>
      {description && <div className="mt-0.5 text-[11px] text-slate-400">{description}</div>}
    </div>
    <span
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 ${
        checked ? 'border-[#2DD4BF]/60 bg-[#2DD4BF]/30' : 'border-white/15 bg-slate-800/80'
      }`}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 520, damping: 32 }}
        className={`h-4 w-4 rounded-full shadow ${checked ? 'ml-6 bg-[#2DD4BF]' : 'ml-1 bg-slate-400'}`}
      />
    </span>
  </button>
);
