import React from 'react';
import { Trophy, ArrowRight, Sparkles, CheckCircle2 } from 'lucide-react';
import { LevelDefinition, PlayerInventory } from '../types/game';
import { sounds } from '../services/soundEffects';

interface LevelCompleteModalProps {
  level: LevelDefinition;
  inventory: PlayerInventory;
  onNextLevel: () => void;
}

export const LevelCompleteModal: React.FC<LevelCompleteModalProps> = ({
  level,
  inventory,
  onNextLevel,
}) => {
  const isFinalBefore10 = level.id === 9;

  const handleNext = () => {
    sounds.playClick();
    onNextLevel();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 select-none">
      <div className="bg-slate-900 border-2 border-emerald-500/60 rounded-2xl max-w-lg w-full max-h-[92dvh] overflow-y-auto p-5 sm:p-6 shadow-2xl text-center animate-in fade-in zoom-in-95 duration-200">
        {/* Animated Trophy badge */}
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 mb-3 shadow-[0_0_20px_rgba(16,185,129,0.3)] animate-bounce">
          <Trophy className="w-8 h-8" />
        </div>

        <div className="text-xs font-mono uppercase tracking-widest text-emerald-400 font-bold mb-1">
          Úkol splněn!
        </div>
        <h2 className="text-2xl sm:text-3xl font-black text-white mb-2 tracking-tight">
          {level.title.split(':')[1]?.trim() || level.title}
        </h2>

        <p className="text-slate-300 text-xs sm:text-sm leading-relaxed mb-6 bg-slate-950/70 p-4 rounded-xl border border-slate-800">
          {level.victoryMessage}
        </p>

        {/* Stats Summary Strip */}
        <div className="grid grid-cols-2 gap-3 mb-6 text-left">
          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
            <div className="text-[11px] text-slate-400 font-medium">Sbírka lahváčů celkem:</div>
            <div className="text-lg font-mono font-bold text-amber-300 flex items-center gap-1.5 mt-0.5">
              <span>🍺</span>
              <span>{inventory.bottlesCollected} ks</span>
            </div>
          </div>
          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
            <div className="text-[11px] text-slate-400 font-medium">Vánoční hotovost:</div>
            <div className="text-lg font-mono font-bold text-emerald-300 flex items-center gap-1 mt-0.5">
              <span>{inventory.moneyKz} Kč</span>
            </div>
          </div>
        </div>

        {/* Next Level CTA */}
        <button
          data-start="true"
          onClick={handleNext}
          className="w-full py-4 px-6 bg-gradient-to-r from-emerald-600 via-teal-600 to-amber-500 hover:from-emerald-500 hover:to-amber-400 text-white font-black text-base rounded-xl shadow-lg shadow-emerald-600/30 transition-all transform active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>{isFinalBefore10 ? 'VSTOUPIT DO 10. LEVELU & VELKÉ VÁNOCE!' : `Postoupit do Úrovně ${level.id + 1}`}</span>
          <ArrowRight className="w-5 h-5 shrink-0" />
          <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded bg-black/25 text-[11px] font-mono border border-white/25 ml-1 shrink-0">
            MEZERNÍK
          </span>
        </button>
      </div>
    </div>
  );
};
