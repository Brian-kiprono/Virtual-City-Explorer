import { Menu, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { ambientAudio } from '../../services/audio/ambientAudio';
import { useExplorerStore, type DrawerPanel } from '../../stores/useExplorerStore';

export function TopHeader() {
  const activeDrawer = useExplorerStore((s) => s.activeDrawer);
  const activeInteriorId = useExplorerStore((s) => s.activeInteriorId);
  const setActiveDrawer = useExplorerStore((s) => s.setActiveDrawer);
  const exitInterior = useExplorerStore((s) => s.exitInterior);
  const triggerResetView = useExplorerStore((s) => s.triggerResetView);
  const user = useExplorerStore((s) => s.user);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const toggleDrawer = (panel: DrawerPanel) => {
    ambientAudio.playUiClick();
    setActiveDrawer(activeDrawer === panel ? null : panel);
    setMobileMenuOpen(false);
  };

  const navItems: Array<{ id: DrawerPanel; label: string }> = [
    { id: 'cities', label: 'Cities' },
    { id: 'search', label: 'Search' },
    { id: 'map', label: 'Map' },
    { id: 'settings', label: 'Settings' },
    { id: 'account', label: user ? user.displayName : 'Account' },
  ];

  return (
    <header className="pointer-events-auto fixed inset-x-0 top-0 z-30 border-b border-white/10 bg-[#090d16]/90 px-4 py-3 sm:px-6">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveDrawer(null);
          }}
          className="font-display text-base font-semibold tracking-tight text-white whitespace-nowrap shrink-0 sm:text-lg"
        >
          Virtual City Explorer
        </a>

        {/* Zone 2: 5 Concise Navigation Links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-6 md:flex"
        >
          {navItems.map((item) => {
            const isActive = activeDrawer === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleDrawer(item.id)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  isActive ? 'text-sky-400' : 'text-slate-300 hover:text-white'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute inset-x-0 -bottom-[13px] h-[2px] bg-sky-400" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action + Mobile Menu Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          {activeInteriorId ? (
            <button
              type="button"
              onClick={() => {
                ambientAudio.playUiClick();
                exitInterior();
              }}
              className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
            >
              Exit Interior
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                ambientAudio.playUiClick();
                triggerResetView();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset View
            </button>
          )}

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-slate-200 hover:bg-white/10 md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Nav */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile Navigation"
          className="mt-3 grid grid-cols-3 gap-2 border-t border-white/10 pt-3 md:hidden"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => toggleDrawer(item.id)}
              className={`min-h-[42px] rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                activeDrawer === item.id
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-slate-900 text-slate-200 hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      )}
    </header>
  );
}
