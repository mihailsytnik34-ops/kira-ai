import React from 'react';
import { Home, HardDrive, Sparkles, LayoutGrid, ShieldCheck } from 'lucide-react';

export function MobileBottomNav({ activeView, onSelectView, onOpenKiraAI }) {
  const tabs = [
    { id: 'home', label: 'Главная', icon: Home },
    { id: 'files', label: 'Файлы', icon: HardDrive },
    { id: 'kira', label: 'Kira AI', icon: Sparkles, accent: true },
    { id: 'organizer', label: 'Жизнь', icon: LayoutGrid },
    { id: 'vault', label: 'Сейф', icon: ShieldCheck }
  ];

  return (
    <nav className="md:hidden shrink-0 bg-white/95 dark:bg-yd-darkSidebar/95 backdrop-blur border-t border-zinc-200/80 dark:border-orange-500/20 px-2 pt-1.5 pb-safe z-30">
      <div className="grid grid-cols-5 items-center">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = !tab.accent && activeView === tab.id;
          if (tab.accent) {
            return (
              <button key={tab.id} onClick={onOpenKiraAI} className="flex flex-col items-center justify-center -mt-4">
                <span className="w-12 h-12 rounded-2xl bg-yd-yellow text-zinc-950 shadow-lg shadow-orange-500/30 flex items-center justify-center active:scale-95 transition">
                  <Icon className="w-5 h-5" />
                </span>
                <span className="text-[10px] font-bold text-yd-yellow mt-0.5">{tab.label}</span>
              </button>
            );
          }
          return (
            <button
              key={tab.id}
              onClick={() => onSelectView(tab.id)}
              className={`flex flex-col items-center justify-center py-1 rounded-xl transition ${
                isActive ? 'text-yd-yellow font-bold' : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? 'scale-105' : ''}`} />
              <span className="text-[10px] mt-0.5 truncate max-w-full">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
