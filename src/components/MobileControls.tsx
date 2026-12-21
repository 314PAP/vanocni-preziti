import React, { useRef, useEffect, useState, useCallback } from 'react';
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Dog, Hand } from 'lucide-react';
import { computeStickVector } from '../game/rules';

interface MobileControlsProps {
  onMoveChange: (move: { dx: number; dy: number } | null) => void;
  onAction: () => void;
  onDogBark: () => void;
  hasInteractTarget?: boolean;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  onMoveChange,
  onAction,
  onDogBark,
  hasInteractTarget = false,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [activeDir, setActiveDir] = useState<{ dx: number; dy: number } | null>(null);

  const releaseStick = useCallback(() => {
    activePointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    setActiveDir(null);
    onMoveChange(null);
  }, [onMoveChange]);

  const updateStickFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const pad = padRef.current;
      if (!pad) return;
      const rect = pad.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const maxRadius = Math.max(24, rect.width / 2 - 18);
      const res = computeStickVector(clientX - centerX, clientY - centerY, maxRadius, 6);
      setKnobOffset({ x: res.knobX, y: res.knobY });
      setActiveDir(res.move);
      onMoveChange(res.move);
    },
    [onMoveChange]
  );

  const handlePadPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    activePointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if synthetic pointer cannot be captured
    }
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handlePadPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handlePadPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    releaseStick();
  };

  // Reset stick on window blur or visibility loss
  useEffect(() => {
    window.addEventListener('blur', releaseStick);
    return () => window.removeEventListener('blur', releaseStick);
  }, [releaseStick]);

  const upActive = (activeDir?.dy ?? 0) < -0.35;
  const downActive = (activeDir?.dy ?? 0) > 0.35;
  const leftActive = (activeDir?.dx ?? 0) < -0.35;
  const rightActive = (activeDir?.dx ?? 0) > 0.35;

  return (
    <div className="w-full max-w-5xl mx-auto px-3 sm:px-4 pt-1 sm:pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-3 sm:gap-4 select-none touch-none shrink-0 [@media(max-height:500px)]:py-1">
      {/* Left: Smooth 360° Touch Virtual Pad (tap any direction or slide thumb smoothly) */}
      <div
        ref={padRef}
        role="group"
        aria-label="Dotykový ovladač pohybu"
        onPointerDown={handlePadPointerDown}
        onPointerMove={handlePadPointerMove}
        onPointerUp={handlePadPointerUp}
        onPointerCancel={handlePadPointerUp}
        className="relative w-28 h-28 sm:w-32 sm:h-32 [@media(max-height:500px)]:w-24 [@media(max-height:500px)]:h-24 flex items-center justify-center rounded-full bg-slate-900/60 backdrop-blur-md border border-slate-700/70 shadow-inner cursor-grab active:cursor-grabbing touch-none"
      >
        {/* Up */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-1 left-1/2 -translate-x-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-xl border shadow-md flex items-center justify-center transition-colors ${
            upActive
              ? 'bg-amber-500 text-slate-950 border-white'
              : 'bg-slate-800/90 text-slate-200 border-slate-600/80'
          }`}
        >
          <ArrowUp className="w-5 h-5" />
        </div>

        {/* Down */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-xl border shadow-md flex items-center justify-center transition-colors ${
            downActive
              ? 'bg-amber-500 text-slate-950 border-white'
              : 'bg-slate-800/90 text-slate-200 border-slate-600/80'
          }`}
        >
          <ArrowDown className="w-5 h-5" />
        </div>

        {/* Left */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute left-1 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-xl border shadow-md flex items-center justify-center transition-colors ${
            leftActive
              ? 'bg-amber-500 text-slate-950 border-white'
              : 'bg-slate-800/90 text-slate-200 border-slate-600/80'
          }`}
        >
          <ArrowLeft className="w-5 h-5" />
        </div>

        {/* Right */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-xl border shadow-md flex items-center justify-center transition-colors ${
            rightActive
              ? 'bg-amber-500 text-slate-950 border-white'
              : 'bg-slate-800/90 text-slate-200 border-slate-600/80'
          }`}
        >
          <ArrowRight className="w-5 h-5" />
        </div>

        {/* Movable Center Thumb Puck */}
        <div
          aria-hidden="true"
          style={{ transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)` }}
          className={`pointer-events-none rounded-full transition-transform duration-75 shadow-sm ${
            activeDir
              ? 'w-7 h-7 bg-amber-400/90 border-2 border-white shadow-amber-400/50'
              : 'w-4 h-4 bg-slate-950 border border-amber-400/50'
          }`}
        />
      </div>

      {/* Right: Big Action and Bark Buttons */}
      <div className="flex items-center gap-2.5 sm:gap-3">
        {/* Dog Bark / Sniff Button */}
        <button
          type="button"
          onClick={onDogBark}
          className="flex flex-col items-center justify-center w-16 h-16 [@media(max-height:500px)]:w-14 [@media(max-height:500px)]:h-14 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-700 hover:from-sky-400 hover:to-blue-600 active:scale-95 text-white shadow-lg shadow-sky-900/40 transition-all border border-sky-300/60 cursor-pointer touch-manipulation"
          aria-label="Štěkot a čenichání jezevčíka"
        >
          <Dog className="w-6 h-6 mb-0.5" />
          <span className="text-[10px] font-black uppercase tracking-wider">Haf!</span>
        </button>

        {/* Main Action Button */}
        <button
          type="button"
          onClick={onAction}
          className={`flex flex-col items-center justify-center w-20 h-20 [@media(max-height:500px)]:w-16 [@media(max-height:500px)]:h-16 rounded-2xl bg-gradient-to-br from-amber-400 via-rose-500 to-rose-700 hover:from-amber-300 hover:to-rose-600 active:scale-95 text-white shadow-xl shadow-rose-900/50 transition-all border-2 cursor-pointer touch-manipulation ${
            hasInteractTarget
              ? 'border-white ring-4 ring-amber-300/60 scale-105'
              : 'border-amber-200/70'
          }`}
          aria-label="Provést akci nebo sebrat předmět"
        >
          <Hand className="w-7 h-7 mb-0.5" />
          <span className="text-xs font-black uppercase tracking-wider">AKCE</span>
        </button>
      </div>
    </div>
  );
};
