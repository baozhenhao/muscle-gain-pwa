import { BottomNav } from './components/BottomNav';
import { RestTimerBar } from './components/RestTimerBar';
import { AppProvider, useApp } from './store/AppContext';
import { DietView } from './views/DietView';
import { SettingsView } from './views/SettingsView';
import { TodayView } from './views/TodayView';
import { WeightView } from './views/WeightView';
import { WorkoutView } from './views/WorkoutView';

function Shell() {
  const { activeTab, setActiveTab, toast, restTimer } = useApp();

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
      <main
        className={`mx-auto max-w-md px-4 pt-safe ${
          restTimer.active ? 'pb-36' : 'pb-20'
        }`}
      >
        {activeTab === 'today' && <TodayView />}
        {activeTab === 'workout' && <WorkoutView />}
        {activeTab === 'diet' && <DietView />}
        {activeTab === 'weight' && <WeightView />}
        {activeTab === 'settings' && <SettingsView />}
      </main>

      <RestTimerBar />
      <BottomNav active={activeTab} onChange={setActiveTab} />

      {toast && (
        <div
          role="status"
          className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4"
        >
          <div className="rounded-2xl bg-[var(--text)] px-4 py-2.5 text-xs font-semibold text-[var(--surface)] shadow-xl animate-slide-up">
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
