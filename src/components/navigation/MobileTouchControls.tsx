import { ArrowUp, DoorOpen } from 'lucide-react';
import { useRef, useState } from 'react';
import { mobileInputState, playerTelemetry, useExplorerStore } from '../../stores/useExplorerStore';

/**
 * Responsive on-screen virtual joystick & action buttons for touch devices.
 */
export function MobileTouchControls() {
  const activeInteriorId = useExplorerStore((s) => s.activeInteriorId);
  const prefer2DFallback = useExplorerStore((s) => s.prefer2DFallback);
  const enterInterior = useExplorerStore((s) => s.enterInterior);
  const exitInterior = useExplorerStore((s) => s.exitInterior);

  const stickBaseRef = useRef<HTMLDivElement | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const lookTouchRef = useRef<{ x: number; y: number } | null>(null);

  if (prefer2DFallback) return null;

  const updateStick = (clientX: number, clientY: number) => {
    const el = stickBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    mobileInputState.moveX = dx / maxR;
    mobileInputState.moveY = -dy / maxR;
  };

  const resetStick = () => {
    setKnobOffset({ x: 0, y: 0 });
    mobileInputState.moveX = 0;
    mobileInputState.moveY = 0;
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-10 flex items-end justify-between px-4 md:hidden">
      {/* Left Virtual Movement Joystick */}
      <div
        ref={stickBaseRef}
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) updateStick(t.clientX, t.clientY);
        }}
        onTouchMove={(e) => {
          const t = e.touches[0];
          if (t) updateStick(t.clientX, t.clientY);
        }}
        onTouchEnd={resetStick}
        onTouchCancel={resetStick}
        className="pointer-events-auto relative flex h-24 w-24 touch-none items-center justify-center rounded-full border border-white/20 bg-slate-950/75"
        aria-label="Movement Joystick"
      >
        <div
          style={{ transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)` }}
          className="h-10 w-10 rounded-full bg-sky-400/85 shadow-lg"
        />
      </div>

      {/* Right Touch Look Pad & Jump / Interact */}
      <div className="pointer-events-auto flex items-center gap-3">
        <div
          onTouchStart={(e) => {
            const t = e.touches[0];
            if (t) lookTouchRef.current = { x: t.clientX, y: t.clientY };
          }}
          onTouchMove={(e) => {
            const t = e.touches[0];
            if (t && lookTouchRef.current) {
              mobileInputState.lookDeltaX += t.clientX - lookTouchRef.current.x;
              mobileInputState.lookDeltaY += t.clientY - lookTouchRef.current.y;
              lookTouchRef.current = { x: t.clientX, y: t.clientY };
            }
          }}
          onTouchEnd={() => {
            lookTouchRef.current = null;
          }}
          className="flex h-16 w-20 touch-none items-center justify-center rounded-xl border border-white/15 bg-slate-950/75 text-[11px] font-medium text-slate-300"
        >
          Look
        </div>

        <button
          type="button"
          onClick={() => {
            mobileInputState.jumpRequested = true;
          }}
          className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-slate-950/85 text-white active:bg-sky-500 active:text-slate-950"
          aria-label="Jump"
        >
          <ArrowUp className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => {
            if (activeInteriorId) {
              exitInterior();
            } else if (playerTelemetry.nearestInteractable?.kind === 'interior') {
              enterInterior(playerTelemetry.nearestInteractable.id);
            }
          }}
          className="flex h-12 w-12 items-center justify-center rounded-full border border-amber-400/40 bg-amber-500/20 text-amber-300 active:bg-amber-500 active:text-slate-950"
          aria-label="Interact"
        >
          <DoorOpen className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
