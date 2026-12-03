import {
  Camera,
  Car,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudFog,
  CloudRain,
  Footprints,
  Moon,
  Sun,
  Sunrise,
  Sunset,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { getCityById } from '../../data/cities';
import { fetchLiveCityWeather } from '../../services/api/osmService';
import { ambientAudio } from '../../services/audio/ambientAudio';
import { playerTelemetry, useExplorerStore } from '../../stores/useExplorerStore';
import type { CameraMode, TimeOfDay, WeatherCondition } from '../../types/city';
import { formatCoord, localToLatLng } from '../../utils/geo';

export function BottomControlDock() {
  const cityId = useExplorerStore((s) => s.cityId);
  const activeInteriorId = useExplorerStore((s) => s.activeInteriorId);
  const navigationMode = useExplorerStore((s) => s.navigationMode);
  const cameraMode = useExplorerStore((s) => s.cameraMode);
  const timeOfDay = useExplorerStore((s) => s.timeOfDay);
  const weather = useExplorerStore((s) => s.weather);
  const weatherLiveMeta = useExplorerStore((s) => s.weatherLiveMeta);
  const hudCollapsed = useExplorerStore((s) => s.hudCollapsed);
  const audioEnabled = useExplorerStore((s) => s.audioEnabled);

  const setNavigationMode = useExplorerStore((s) => s.setNavigationMode);
  const setCameraMode = useExplorerStore((s) => s.setCameraMode);
  const setTimeOfDay = useExplorerStore((s) => s.setTimeOfDay);
  const setWeather = useExplorerStore((s) => s.setWeather);
  const setHudCollapsed = useExplorerStore((s) => s.setHudCollapsed);
  const setAudioState = useExplorerStore((s) => s.setAudioState);
  const enterInterior = useExplorerStore((s) => s.enterInterior);

  const city = getCityById(cityId);

  // Lightweight 4Hz UI readout synced from mutable playerTelemetry
  const [readout, setReadout] = useState({
    coordText: formatCoord(city.origin),
    speedKmh: 0,
    fps: 60,
    nearPrompt: null as typeof playerTelemetry.nearestInteractable,
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      const coord = localToLatLng(playerTelemetry.x, playerTelemetry.z, city.origin);
      setReadout({
        coordText: formatCoord(coord),
        speedKmh: Math.round(playerTelemetry.speed * 3.6),
        fps: playerTelemetry.fps,
        nearPrompt: playerTelemetry.nearestInteractable,
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [city.origin]);

  // 'H' keyboard shortcut to toggle Zen / Cinema mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'KeyH') {
        setHudCollapsed(!useExplorerStore.getState().hudCollapsed);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setHudCollapsed]);

  const handleLiveWeatherSync = async () => {
    ambientAudio.playUiClick();
    const report = await fetchLiveCityWeather(city.origin);
    setWeather(report.condition, {
      tempC: report.temperatureC,
      windKmh: report.windSpeedKmh,
      isLive: report.source === 'open_meteo_live',
    });
  };

  const timeOptions: Array<{ id: TimeOfDay; label: string; icon: typeof Sun }> = [
    { id: 'morning', label: 'Morning', icon: Sunrise },
    { id: 'afternoon', label: 'Afternoon', icon: Sun },
    { id: 'sunset', label: 'Sunset', icon: Sunset },
    { id: 'night', label: 'Night', icon: Moon },
  ];

  const weatherOptions: Array<{ id: WeatherCondition; label: string; icon: typeof Sun }> = [
    { id: 'clear', label: 'Clear', icon: Sun },
    { id: 'cloudy', label: 'Cloudy', icon: Cloud },
    { id: 'rain', label: 'Rain', icon: CloudRain },
    { id: 'fog', label: 'Fog', icon: CloudFog },
  ];

  const cameraOptions: Array<{ id: CameraMode; label: string }> = [
    { id: 'third-person', label: 'Follow' },
    { id: 'first-person', label: '1st Person' },
    { id: 'free-fly', label: 'Free-Fly' },
    { id: 'top-down', label: 'Top-Down' },
    { id: 'cinematic', label: 'Cinematic' },
  ];

  return (
    <>
      {/* Subtle Top-Left Geo & Proximity Readout (Zero Card Clutter) */}
      <div className="pointer-events-none fixed left-4 top-[68px] z-20 hidden flex-col gap-1 text-xs text-slate-200 sm:flex">
        <div className="rounded-lg border border-white/10 bg-[#090d16]/85 px-3 py-1.5 shadow-md">
          <span className="font-semibold text-white">{city.name}</span>
          <span className="mx-2 text-slate-500" aria-hidden="true">·</span>
          <span className="font-mono text-slate-300 tabular-nums">{readout.coordText}</span>
          <span className="mx-2 text-slate-500" aria-hidden="true">·</span>
          <span className="font-mono text-sky-300 tabular-nums">{readout.speedKmh} km/h</span>
          <span className="mx-2 text-slate-500" aria-hidden="true">·</span>
          <span className="font-mono text-slate-400 tabular-nums">{readout.fps} FPS</span>
        </div>

        {weatherLiveMeta && (
          <div className="w-fit rounded-lg border border-white/10 bg-[#090d16]/80 px-3 py-1 text-[11px] text-slate-300">
            {weatherLiveMeta.isLive ? 'Live Open-Meteo' : 'Preset'} · {weatherLiveMeta.tempC}°C · Wind {weatherLiveMeta.windKmh} km/h
          </div>
        )}
      </div>

      {/* Contextual Proximity Prompt (Enter Interior) */}
      {!activeInteriorId && readout.nearPrompt && (
        <div className="pointer-events-auto fixed bottom-32 left-1/2 z-20 -translate-x-1/2">
          <button
            type="button"
            onClick={() => enterInterior(readout.nearPrompt!.id)}
            className="rounded-lg border border-amber-400/50 bg-[#090d16]/95 px-4 py-2 text-xs font-semibold text-amber-300 shadow-lg transition-transform hover:scale-105"
          >
            Press E or Click · {readout.nearPrompt.label}
          </button>
        </div>
      )}

      {/* Unified Collapsible Bottom Control Dock */}
      <div
        className={`pointer-events-auto fixed bottom-4 left-1/2 z-20 w-[min(960px,95vw)] -translate-x-1/2 transition-transform duration-200 ${
          hudCollapsed ? 'translate-y-[calc(100%-30px)]' : 'translate-y-0'
        }`}
      >
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setHudCollapsed(!hudCollapsed)}
            className="inline-flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/10 bg-[#090d16]/90 px-3 py-1 text-[11px] font-medium text-slate-300 hover:text-white"
          >
            {hudCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Show Controls (H)
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                Hide Controls (H)
              </>
            )}
          </button>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#090d16]/92 p-2.5 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {/* Walk / Drive Mode */}
            {!activeInteriorId && (
              <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
                <button
                  type="button"
                  onClick={() => {
                    ambientAudio.playUiClick();
                    setNavigationMode('walk');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    navigationMode === 'walk'
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Footprints className="h-3.5 w-3.5" />
                  Walk
                </button>
                <button
                  type="button"
                  onClick={() => {
                    ambientAudio.playUiClick();
                    setNavigationMode('drive');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    navigationMode === 'drive'
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Car className="h-3.5 w-3.5" />
                  Drive
                </button>
              </div>
            )}

            {/* Camera Modes */}
            {!activeInteriorId && (
              <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-900 p-1">
                <Camera className="mx-1.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                {cameraOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      ambientAudio.playUiClick();
                      setCameraMode(opt.id);
                    }}
                    className={`rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      cameraMode === opt.id
                        ? 'bg-slate-700 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {/* Time of Day */}
            {!activeInteriorId && (
              <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
                {timeOptions.map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.label}
                      onClick={() => {
                        ambientAudio.playUiClick();
                        setTimeOfDay(opt.id);
                      }}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        timeOfDay === opt.id
                          ? 'bg-amber-500 text-slate-950 font-semibold'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span className="hidden lg:inline">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Weather & Live Sync */}
            {!activeInteriorId && (
              <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
                {weatherOptions.map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.label}
                      onClick={() => {
                        ambientAudio.playUiClick();
                        setWeather(opt.id, null);
                      }}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        weather === opt.id
                          ? 'bg-slate-700 text-sky-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => void handleLiveWeatherSync()}
                  className="rounded-md px-2 py-1 text-[11px] font-medium text-sky-400 hover:bg-slate-800 whitespace-nowrap"
                  title="Fetch live weather from Open-Meteo"
                >
                  Live
                </button>
              </div>
            )}

            {/* Environmental Audio Toggle */}
            <button
              type="button"
              onClick={() => {
                const enabled = ambientAudio.toggle();
                setAudioState(enabled, ambientAudio.getVolume());
              }}
              aria-label={audioEnabled ? 'Mute ambient sound' : 'Enable ambient sound'}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                audioEnabled
                  ? 'border-sky-400/40 bg-sky-500/15 text-sky-300'
                  : 'border-white/10 bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              {audioEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{audioEnabled ? 'Audio On' : 'Audio'}</span>
            </button>
          </div>

          <div className="mt-2 hidden items-center justify-between border-t border-white/5 pt-1.5 text-[11px] text-slate-400 sm:flex">
            <span>
              Controls: WASD / Arrows to move · Drag mouse to look · Space to jump/brake · E to enter building · Scroll to zoom
            </span>
            <span className="truncate pl-4">{city.dataAttribution}</span>
          </div>
        </div>
      </div>
    </>
  );
}
