import type { ActiveTab } from '../types/h2lens';
import { ShieldCheck } from 'lucide-react';

interface TopBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  onAuditChain: () => void;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'pipeline', label: 'Pipeline' },
  { id: 'diff', label: 'Diff' },
  { id: 'pascal', label: 'Pascal' },
  { id: 'telemetria', label: 'Telemetria' },
];

export function TopBar({ activeTab, onTabChange, onAuditChain }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#1F2937] bg-[#080B10]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-12 max-w-[1600px] items-center justify-between gap-4 px-4 sm:h-14 sm:gap-8 sm:px-6">
        <button
          type="button"
          onClick={() => onTabChange('pipeline')}
          className="whitespace-nowrap shrink-0 text-base font-semibold tracking-tight text-[#F1F5F9] transition-colors hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/60"
        >
          H2Lens
        </button>

        <nav
          aria-label="Navegação principal"
          className="hidden items-center gap-6 sm:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative h-14 whitespace-nowrap shrink-0 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/60 ${
                  isActive
                    ? 'text-[#F8FAFC]'
                    : 'text-[#8B98AB] hover:text-[#D5DFEC]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-cyan-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onAuditChain}
          className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-cyan-500/50 bg-cyan-500/15 px-3 text-xs font-medium text-cyan-200 transition-colors hover:bg-cyan-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 sm:h-9 sm:gap-2 sm:px-4"
        >
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="sm:hidden">Auditar</span>
          <span className="hidden sm:inline">Auditar Cadeia</span>
        </button>
      </div>

      {/* Abas visíveis em linha dedicada no mobile (< 640px) mantendo altura compacta */}
      <nav
        aria-label="Navegação principal móvel"
        className="grid grid-cols-4 border-t border-[#1F2937] sm:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative h-10 whitespace-nowrap text-center text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/60 ${
                isActive
                  ? 'text-[#F8FAFC]'
                  : 'text-[#8B98AB] hover:text-[#D5DFEC]'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-cyan-400"
                />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
