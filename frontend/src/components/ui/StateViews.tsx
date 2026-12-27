import React from 'react';
import { AlertTriangle, Loader2, Inbox } from 'lucide-react';

export const LoadingPanel: React.FC<{ label?: string }> = ({ label = 'Loading live data...' }) => (
  <div className="glass-card flex flex-col items-center justify-center gap-3 p-10 text-center">
    <Loader2 className="h-7 w-7 animate-spin text-[#2DD4BF]" />
    <p className="text-sm text-slate-300">{label}</p>
  </div>
);

export const ErrorPanel: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <div className="glass-card flex flex-col items-center justify-center gap-3 border-[#FB7185]/35 p-8 text-center">
    <AlertTriangle className="h-7 w-7 text-[#FB7185]" />
    <p className="text-sm font-medium text-[#FB7185]">{message}</p>
    {onRetry && (
      <button onClick={onRetry} className="btn-secondary text-xs">
        Retry Request
      </button>
    )}
  </div>
);

export const EmptyPanel: React.FC<{ title: string; subtitle?: string }> = ({ title, subtitle }) => (
  <div className="glass-card flex flex-col items-center justify-center gap-2 p-8 text-center">
    <Inbox className="h-6 w-6 text-slate-400" />
    <p className="text-sm font-medium text-slate-200">{title}</p>
    {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
  </div>
);

export const StatusBadge: React.FC<{ tone: 'teal' | 'ice' | 'violet' | 'rose' | 'slate'; children: React.ReactNode }> = ({
  tone,
  children,
}) => {
  const styles: Record<string, string> = {
    teal: 'border-[#2DD4BF]/40 bg-[#2DD4BF]/12 text-[#2DD4BF]',
    ice: 'border-[#7DD3FC]/40 bg-[#7DD3FC]/12 text-[#7DD3FC]',
    violet: 'border-[#A78BFA]/40 bg-[#A78BFA]/12 text-[#A78BFA]',
    rose: 'border-[#FB7185]/45 bg-[#FB7185]/15 text-[#FB7185]',
    slate: 'border-white/15 bg-white/5 text-slate-300',
  };
  return <span className={`badge-pill ${styles[tone]}`}>{children}</span>;
};
