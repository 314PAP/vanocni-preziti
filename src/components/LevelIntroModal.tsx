import React from 'react';
import { Play, Sparkles, AlertCircle } from 'lucide-react';
import { LevelDefinition } from '../types/game';
import { sounds } from '../services/soundEffects';

interface LevelIntroModalProps {
  level: LevelDefinition;
  onStartLevel: () => void;
}

export const LevelIntroModal: React.FC<LevelIntroModalProps> = ({ level, onStartLevel }) => {
  const handleProceed = () => {
    sounds.playClick();
    onStartLevel();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 select-none">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl max-w-lg w-full max-h-[92dvh] overflow-y-auto shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        {/* Header with image preview if available */}
        {level.flavorImage && (
          <div className="relative h-36 sm:h-44 w-full overflow-hidden bg-slate-950 shrink-0">
            <img
              src={level.flavorImage}
              alt={level.title}
              className="w-full h-full object-cover filter brightness-90"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between">
              <span className="px-3 py-1 bg-rose-600/90 text-white font-mono text-xs font-bold rounded-full border border-white/30 backdrop-blur-sm">
                Úroveň {level.id} z 10
              </span>
              <span className="px-3 py-1 bg-slate-950/80 text-amber-300 font-mono text-xs font-semibold rounded-full border border-amber-400/30">
                {level.theme}
              </span>
            </div>
          </div>
        )}

        {/* Content body */}
        <div className="p-6">
          <h2 className="text-xl sm:text-2xl font-black text-white mb-1 tracking-tight">
            {level.title}
          </h2>
          <p className="text-amber-400 text-xs font-semibold mb-4">
            {level.subtitle}
          </p>

          <p className="text-slate-300 text-xs sm:text-sm leading-relaxed mb-4">
            {level.description}
          </p>

          {/* Goal Highlight Box */}
          <div className="p-3.5 bg-slate-950 rounded-xl border border-amber-500/30 mb-5 flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-[11px] font-mono text-amber-400 font-bold uppercase tracking-wider">Hlavní úkol mise:</div>
              <div className="text-sm font-semibold text-white mt-0.5">{level.goalDescription}</div>
              <div className="text-[11px] text-slate-400 mt-1">Nezapomeň sbírat lahváče po zemi (3 Kč / 15 Kč)!</div>
            </div>
          </div>

          {/* Start CTA */}
          <button
            data-start="true"
            onClick={handleProceed}
            className="w-full py-3.5 px-6 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-base rounded-xl shadow-lg transition-all transform active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Zahájit Úroveň {level.id}</span>
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded bg-black/25 text-[11px] font-mono border border-white/25 ml-1">
              MEZERNÍK
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
