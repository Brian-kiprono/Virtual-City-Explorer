import { Component, Suspense, useEffect, type ErrorInfo, type ReactNode } from 'react';
import { CityFallbackDirectory } from './components/feedback/CityFallbackDirectory';
import { TopHeader } from './components/layout/TopHeader';
import { BottomControlDock } from './components/navigation/BottomControlDock';
import { MobileTouchControls } from './components/navigation/MobileTouchControls';
import { SettingsPanel } from './components/panels/SettingsPanel';
import { VirtualCityCanvas } from './engine/scenes/VirtualCityCanvas';
import { LocationInspectorPanel } from './features/building-explorer/LocationInspectorPanel';
import { CityDiscoveryPanel } from './features/city-discovery/CityDiscoveryPanel';
import { SearchAndMapPanel } from './features/search/SearchAndMapPanel';
import { AccountPanel } from './features/user-profile/AccountPanel';
import { useExplorerStore } from './stores/useExplorerStore';

interface ErrorBoundaryState {
  hasError: boolean;
}

class CanvasErrorBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('3D viewport boundary caught error:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export default function App() {
  const prefer2DFallback = useExplorerStore((s) => s.prefer2DFallback);
  const hydrateUserSession = useExplorerStore((s) => s.hydrateUserSession);
  const setActiveDrawer = useExplorerStore((s) => s.setActiveDrawer);

  useEffect(() => {
    void hydrateUserSession();
  }, [hydrateUserSession]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        setActiveDrawer(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setActiveDrawer]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#090d16] text-slate-100">
      {/* Main 3D Viewport or Accessible 2D GIS Directory Fallback */}
      <main className="h-full w-full">
        {prefer2DFallback ? (
          <CityFallbackDirectory />
        ) : (
          <CanvasErrorBoundary fallback={<CityFallbackDirectory />}>
            <Suspense
              fallback={
                <div className="flex h-full w-full items-center justify-center bg-[#090d16]">
                  <div className="text-center">
                    <div className="font-display text-lg font-semibold text-white">
                      Initializing Virtual City Explorer
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      Loading spatial terrain, architectural chunks, and PBR materials...
                    </p>
                  </div>
                </div>
              }
            >
              <VirtualCityCanvas />
            </Suspense>
          </CanvasErrorBoundary>
        )}
      </main>

      {/* Semantic HUD & Contextual Exploration Panels */}
      <div className="pointer-events-none fixed inset-0 z-20">
        <TopHeader />
        <CityDiscoveryPanel />
        <SearchAndMapPanel />
        <LocationInspectorPanel />
        <AccountPanel />
        <SettingsPanel />
        <MobileTouchControls />
        <BottomControlDock />
      </div>
    </div>
  );
}
