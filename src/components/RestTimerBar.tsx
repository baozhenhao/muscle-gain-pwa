import { Pause, Play, Plus, Timer, X } from 'lucide-react';
import { useApp } from '../store/AppContext';

export function RestTimerBar() {
  const { restTimer, toggleRestTimer, adjustRestTimer, stopRestTimer } = useApp();
  if (!restTimer.active) return null;

  const mins = Math.floor(restTimer.remainingSec / 60);
  const secs = restTimer.remainingSec % 60;
  const pct = restTimer.totalSec > 0 ? Math.max(0, (restTimer.remainingSec / restTimer.totalSec) * 100) : 0;

  return (
    <div className="fixed inset-x-0 bottom-[68px] z-30 mx-auto max-w-md px-3 pb-1 animate-slide-up">
      <div className="overflow-hidden rounded-2xl border border-[var(--primary)]/25 bg-[var(--surface)] shadow-lg">
        <div className="h-1 bg-[var(--surface-muted)]">
          <div
            className="h-full bg-[var(--primary)] transition-all duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="flex items-center justify-between px-3.5 py-2.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
              <Timer className="h-4 w-4" />
            </span>
            <div>
              <div className="text-[11px] font-medium text-[var(--text-muted)]">{restTimer.label}</div>
              <div className="text-lg font-bold leading-tight tabular-nums">
                {mins}:{String(secs).padStart(2, '0')}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => adjustRestTimer(15)}
              className="flex h-8 items-center gap-0.5 rounded-xl bg-[var(--surface-muted)] px-2.5 text-xs font-semibold text-[var(--text)] active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
              15s
            </button>
            <button
              type="button"
              onClick={toggleRestTimer}
              aria-label={restTimer.running ? '暂停' : '继续'}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--primary)] text-white active:scale-95"
            >
              {restTimer.running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={stopRestTimer}
              aria-label="跳过计时"
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--text-muted)] active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
