import { CalendarCheck2, Dumbbell, LineChart, Settings2, Utensils } from 'lucide-react';
import { TabId } from '../types/schema';

const ITEMS: Array<{ id: TabId; label: string; icon: typeof CalendarCheck2 }> = [
  { id: 'today', label: '今日', icon: CalendarCheck2 },
  { id: 'workout', label: '训练', icon: Dumbbell },
  { id: 'diet', label: '饮食', icon: Utensils },
  { id: 'weight', label: '体重', icon: LineChart },
  { id: 'settings', label: '我的', icon: Settings2 },
];

export function BottomNav({ active, onChange }: { active: TabId; onChange: (t: TabId) => void }) {
  return (
    <nav
      aria-label="主导航"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md pb-safe"
    >
      <div className="mx-auto grid max-w-md grid-cols-5">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 pt-2 pb-1 text-[11px] font-medium transition-colors ${
                isActive
                  ? 'text-[var(--primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <span
                className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                  isActive ? 'bg-[var(--primary-soft)]' : ''
                }`}
              >
                <Icon className="h-[19px] w-[19px]" strokeWidth={isActive ? 2.4 : 1.9} />
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
