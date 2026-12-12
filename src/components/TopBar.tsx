import { FolderOpen } from 'lucide-react';

export type ActiveTab = 'scanner' | 'model' | 'rules';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onPickFolder: () => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: 'scanner', label: 'Library Scanner' },
  { id: 'model', label: 'Model & Pipeline' },
  { id: 'rules', label: 'ID3 Rules' },
];

export function TopBar({ activeTab, onSelectTab, onPickFolder }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-6">
        <button
          type="button"
          onClick={() => onSelectTab('scanner')}
          className="text-left text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          LinguaTag
        </button>

        <nav className="flex items-center gap-7 overflow-x-auto" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-5 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700 ${
                  active
                    ? 'text-slate-900'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-700"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onPickFolder}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-blue-800 active:bg-blue-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <FolderOpen className="h-4 w-4 shrink-0" />
            <span>Select Folder</span>
          </button>
        </div>
      </div>
    </header>
  );
}
