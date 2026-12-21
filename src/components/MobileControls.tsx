import React, { useRef, useEffect } from 'react';
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Dog, Hand } from 'lucide-react';
import { sounds } from '../services/soundEffects';

interface MobileControlsProps {
  onMoveChange: (move: { dx: number; dy: number } | null) => void;
  onAction: () => void;
  onDogBark: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  onMoveChange,
  onAction,
  onDogBark,
}) => {
  const activeDirections = useRef<{ up: boolean; down: boolean; left: boolean; right: boolean }>({
    up: false,
    down: false,
    left: false,
    right: false,
  });

  const updateVector = () => {
    let dx = 0;
    let dy = 0;
    if (activeDirections.current.up) dy -= 1;
    if (activeDirections.current.down) dy += 1;
    if (activeDirections.current.left) dx -= 1;
    if (activeDirections.current.right) dx += 1;

    if (dx === 0 && dy === 0) {
      onMoveChange(null);
    } else {
      const mag = Math.sqrt(dx * dx + dy * dy);
      onMoveChange({ dx: dx / mag, dy: dy / mag });
    }
  };

  const handleTouchStart = (dir: 'up' | 'down' | 'left' | 'right') => (e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault();
    activeDirections.current[dir] = true;
    updateVector();
  };

  const handleTouchEnd = (dir: 'up' | 'down' | 'left' | 'right') => (e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault();
    activeDirections.current[dir] = false;
    updateVector();
  };

  // Reset when window blurs
  useEffect(() => {
    const handleReset = () => {
      activeDirections.current = { up: false, down: false, left: false, right: false };
      onMoveChange(null);
    };
    window.addEventListener('touchend', handleReset);
    return () => window.removeEventListener('touchend', handleReset);
  }, [onMoveChange]);

  return (
    <div className="w-full max-w-5xl mx-auto px-4 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-4 select-none touch-none shrink-0">
      {/* Left: Directional D-Pad */}
      <div className="relative w-28 h-28 sm:w-32 sm:h-32 flex items-center justify-center rounded-full bg-slate-900/50 backdrop-blur-md border border-slate-700/60 shadow-inner">
        {/* Up */}
        <button
          onTouchStart={handleTouchStart('up')}
          onTouchEnd={handleTouchEnd('up')}
          onMouseDown={handleTouchStart('up')}
          onMouseUp={handleTouchEnd('up')}
          className="absolute top-1 left-1/2 -translate-x-1/2 w-9 h-9 sm:w-10 sm:h-10 bg-slate-800/90 hover:bg-slate-700 active:bg-amber-500 text-slate-200 active:text-slate-950 rounded-xl border border-slate-600/80 active:border-white shadow-md flex items-center justify-center transition-colors cursor-pointer"
          aria-label="Pohyb nahoru"
        >
          <ArrowUp className="w-5 h-5" />
        </button>

        {/* Down */}
        <button
          onTouchStart={handleTouchStart('down')}
          onTouchEnd={handleTouchEnd('down')}
          onMouseDown={handleTouchStart('down')}
          onMouseUp={handleTouchEnd('down')}
          className="absolute bottom-1 left-1/2 -translate-x-1/2 w-9 h-9 sm:w-10 sm:h-10 bg-slate-800/90 hover:bg-slate-700 active:bg-amber-500 text-slate-200 active:text-slate-950 rounded-xl border border-slate-600/80 active:border-white shadow-md flex items-center justify-center transition-colors cursor-pointer"
          aria-label="Pohyb dolů"
        >
          <ArrowDown className="w-5 h-5" />
        </button>

        {/* Left */}
        <button
          onTouchStart={handleTouchStart('left')}
          onTouchEnd={handleTouchEnd('left')}
          onMouseDown={handleTouchStart('left')}
          onMouseUp={handleTouchEnd('left')}
          className="absolute left-1 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 bg-slate-800/90 hover:bg-slate-700 active:bg-amber-500 text-slate-200 active:text-slate-950 rounded-xl border border-slate-600/80 active:border-white shadow-md flex items-center justify-center transition-colors cursor-pointer"
          aria-label="Pohyb vlevo"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        {/* Right */}
        <button
          onTouchStart={handleTouchStart('right')}
          onTouchEnd={handleTouchEnd('right')}
          onMouseDown={handleTouchStart('right')}
          onMouseUp={handleTouchEnd('right')}
          className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 bg-slate-800/90 hover:bg-slate-700 active:bg-amber-500 text-slate-200 active:text-slate-950 rounded-xl border border-slate-600/80 active:border-white shadow-md flex items-center justify-center transition-colors cursor-pointer"
          aria-label="Pohyb vpravo"
        >
          <ArrowRight className="w-5 h-5" />
        </button>

        {/* Center dot */}
        <div className="w-4 h-4 rounded-full bg-slate-950 border border-amber-400/50 shadow-sm" />
      </div>

      {/* Right: Big Action and Bark Buttons */}
      <div className="flex items-center gap-3">
        {/* Dog Bark / Sniff Button */}
        <button
          onClick={() => {
            onDogBark();
          }}
          className="flex flex-col items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-700 hover:from-sky-400 hover:to-blue-600 active:scale-95 text-white shadow-lg shadow-sky-900/40 transition-all border border-sky-300/60 cursor-pointer"
          aria-label="Štěkot a čenichání jezevčíka"
        >
          <Dog className="w-6 h-6 mb-0.5" />
          <span className="text-[10px] font-black uppercase tracking-wider">Haf!</span>
        </button>

        {/* Main Action Button */}
        <button
          onClick={() => {
            onAction();
          }}
          className="flex flex-col items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-amber-400 via-rose-500 to-rose-700 hover:from-amber-300 hover:to-rose-600 active:scale-95 text-white shadow-xl shadow-rose-900/50 transition-all border-2 border-amber-200/70 cursor-pointer"
          aria-label="Provést akci nebo sebrat předmět"
        >
          <Hand className="w-7 h-7 mb-0.5" />
          <span className="text-xs font-black uppercase tracking-wider">AKCE</span>
        </button>
      </div>
    </div>
  );
};
