import React from 'react';
import { Volume2, VolumeX, Pause, Home, Dog, Sparkles } from 'lucide-react';
import { LevelDefinition, PlayerInventory } from '../types/game';
import { sounds } from '../services/soundEffects';

interface GameHUDProps {
  level: LevelDefinition;
  inventory: PlayerInventory;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onPause: () => void;
  onExitToTitle: () => void;
  onDogBark: () => void;
  targetCount: number;
  currentCount: number;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  level,
  inventory,
  soundEnabled,
  onToggleSound,
  onPause,
  onExitToTitle,
  onDogBark,
  targetCount,
  currentCount,
}) => {
  return (
    <div className="w-full max-w-5xl mx-auto px-1.5 sm:px-3 py-1 sm:py-2 flex flex-col gap-1.5 sm:gap-2 select-none shrink-0">
      {/* Top Bar Zone */}
      <div className="flex items-center justify-between gap-1.5 sm:gap-3 bg-slate-900/90 backdrop-blur-md px-2.5 sm:px-4 py-2 rounded-xl border border-slate-700/80 shadow-lg text-xs">
        {/* Left: Level badge & title */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="bg-gradient-to-r from-rose-600 to-amber-600 text-white font-black px-2 sm:px-2.5 py-1 rounded-md tracking-wider flex items-center gap-1 shadow-sm shrink-0 text-[11px] sm:text-xs">
            <span>ÚROVEŇ</span>
            <span className="font-mono text-xs sm:text-sm">{level.id}/10</span>
          </div>

          <div className="hidden sm:block min-w-0">
            <div className="font-bold text-white text-sm truncate max-w-[220px]">{level.title.split(':')[1]?.trim() || level.title}</div>
            <div className="text-[11px] text-slate-400 font-mono truncate">{level.theme}</div>
          </div>
        </div>

        {/* Center: Money & Lahváče */}
        <div className="flex items-center gap-2 sm:gap-4 bg-slate-950/70 px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg border border-slate-800 shrink-0">
          <div className="flex items-center gap-1 sm:gap-1.5" title="Vratné lahváče (3 Kč / 15 Kč)">
            <span className="text-sm sm:text-base">🍺</span>
            <span className="font-mono font-bold text-amber-300 text-xs sm:text-sm tabular-nums">{inventory.bottlesCollected}</span>
            <span className="text-slate-400 text-[10px] hidden md:inline">ks</span>
          </div>

          <div className="w-[1px] h-3.5 sm:h-4 bg-slate-800" />

          <div className="flex items-center gap-1 sm:gap-1.5" title="Peníze v peněžence">
            <span className="text-emerald-400 font-bold text-[11px] sm:text-xs">Kč</span>
            <span className="font-mono font-black text-emerald-300 text-xs sm:text-sm tabular-nums">{inventory.moneyKz}</span>
          </div>

          <div className="w-[1px] h-3.5 sm:h-4 bg-slate-800 hidden xs:block sm:block" />

          {/* Dog Button in HUD */}
          <button
            onClick={() => {
              onDogBark();
            }}
            className="hidden sm:flex items-center gap-1.5 text-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
            title="Klikni pro zaštěkání a vyčmuchání okolí (B)"
          >
            <Dog className="w-4 h-4" />
            <span className="font-bold hidden md:inline">Betynka</span>
          </button>
        </div>

        {/* Right utility buttons */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            onClick={() => {
              sounds.playClick();
              onToggleSound();
            }}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors border border-slate-700/60 cursor-pointer"
            title={soundEnabled ? 'Ztlumit zvuk' : 'Zapnout zvuk'}
            aria-label={soundEnabled ? 'Ztlumit zvuk' : 'Zapnout zvuk'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
          </button>

          <button
            onClick={() => {
              sounds.playClick();
              onPause();
            }}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors border border-slate-700/60 cursor-pointer"
            title="Pozastavit hru"
            aria-label="Pozastavit hru"
          >
            <Pause className="w-4 h-4 text-sky-400" />
          </button>

          <button
            onClick={() => {
              sounds.playClick();
              onExitToTitle();
            }}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors border border-slate-700/60 cursor-pointer"
            title="Zpět do menu"
            aria-label="Zpět do menu"
          >
            <Home className="w-4 h-4 text-slate-400" />
          </button>
        </div>
      </div>

      {/* Goal & Progress Banner */}
      <div className="flex items-start sm:items-center justify-between gap-2 sm:gap-3 bg-slate-900/80 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-lg border border-slate-800 text-[11px] sm:text-xs text-slate-300">
        <div className="flex items-start sm:items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
          <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
          <span className="font-medium text-slate-400 shrink-0">Cíl:</span>
          <span className="font-semibold text-white line-clamp-2 sm:line-clamp-none sm:truncate leading-snug">{level.goalDescription}</span>
        </div>

        {targetCount > 0 && (
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 font-mono">
            <div className="w-16 sm:w-24 bg-slate-800 rounded-full h-2 overflow-hidden border border-slate-700">
              <div
                className="bg-gradient-to-r from-amber-400 to-emerald-400 h-full transition-all duration-300"
                style={{ width: `${Math.min(100, (currentCount / targetCount) * 100)}%` }}
              />
            </div>
            <span className="text-amber-300 font-bold tabular-nums">
              {currentCount}/{targetCount}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
