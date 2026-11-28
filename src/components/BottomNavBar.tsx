import React from 'react';
import { Clock, LineChart, TrendingUp, Trophy, Zap } from 'lucide-react';
import { BottomNavTab } from '../types/arbitrage';

interface BottomNavBarProps {
  activeTab: BottomNavTab | null;
  onSelectTab: (tab: BottomNavTab) => void;
}

const NAV_ITEMS: Array<{
  id: BottomNavTab;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'total_profit', label: 'TOTAL PROFIT', Icon: TrendingUp },
  { id: 'todays_profit', label: "TODAY'S PROFIT", Icon: Clock },
  { id: 'opportunities', label: 'ARBITRAGE OPPORTUNITY', Icon: Zap },
  { id: 'portfolio', label: 'PORTFOLIO', Icon: LineChart },
  { id: 'leaderboard', label: 'LEADERBOARD', Icon: Trophy },
];

export const BottomNavBar: React.FC<BottomNavBarProps> = ({ activeTab, onSelectTab }) => {
  return (
    <nav
      aria-label="Primary dashboard navigation"
      className="fixed bottom-0 inset-x-0 z-40 border-t border-[#1A3358] bg-[#071426]/95 backdrop-blur-md shadow-[0_-4px_24px_rgba(0,0,0,0.45)]"
    >
      <div className="mx-auto max-w-[1440px] grid grid-cols-5 items-stretch h-[58px] sm:h-16 px-1 sm:px-4">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          const Icon = item.Icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] px-0.5 sm:px-2 transition-colors cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1677FF] ${
                isActive
                  ? 'text-[#FFFFFF] bg-[#1677FF]/15'
                  : 'text-[#AAB6C5] hover:text-[#FFFFFF] hover:bg-[#0C1D36]'
              }`}
            >
              <span
                aria-hidden="true"
                className={`absolute top-0 inset-x-2 sm:inset-x-5 h-[3px] rounded-full transition-opacity ${
                  isActive ? 'bg-[#1677FF] opacity-100' : 'opacity-0'
                }`}
              />
              <Icon
                className={`h-4 w-4 sm:h-5 sm:w-5 shrink-0 ${
                  isActive ? 'text-[#1677FF]' : 'text-[#AAB6C5]'
                }`}
              />
              <span className="w-full text-center font-semibold uppercase tracking-tight leading-[1.08] text-[8px] sm:text-[11px] truncate sm:whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
