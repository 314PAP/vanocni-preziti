import React, { useState } from 'react';
import { Volume2, VolumeX, Sparkles, Play, Award, HelpCircle, Trophy } from 'lucide-react';
import { GameSaveData } from '../types/game';
import { GAME_LEVELS } from '../game/levelsData';
import { sounds } from '../services/soundEffects';

interface TitleScreenProps {
  saveData: GameSaveData;
  onStartGame: (levelId?: number) => void;
  onToggleSound: () => void;
  soundEnabled: boolean;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  saveData,
  onStartGame,
  onToggleSound,
  soundEnabled,
}) => {
  const [showLevelSelect, setShowLevelSelect] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const handleStart = (levelId: number = 1) => {
    sounds.playHolidayJingle();
    onStartGame(levelId);
  };

  return (
    <div className="relative min-h-screen w-full flex flex-col items-center justify-between bg-slate-950 text-slate-100 overflow-x-clip selection:bg-rose-500 selection:text-white">
      {/* Background Hero Image with atmospheric vignette */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <img
          src="./src/assets/images/christmas_city_title_1797853277096.jpg"
          alt="Vánoční město"
          className="w-full h-full object-cover opacity-35 filter brightness-75 scale-105 transition-transform duration-1000"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/70 to-slate-950/40" />
      </div>

      {/* Top Bar with DEV:PIPAP Signature and Sound Toggle */}
      <header className="relative z-10 w-full max-w-5xl mx-auto px-3 sm:px-4 py-3 sm:py-4 flex items-center justify-between gap-2 sm:gap-4">
        {/* Animated Signature DEV:PIPAP linking to Facebook */}
        <a
          href="https://www.facebook.com/pipap.tvorba?locale=cs_CZ"
          target="_blank"
          rel="noopener noreferrer"
          title="Navštívit DEV:PIPAP na Facebooku"
          onClick={() => sounds.playBottlePickup()}
          className="relative group cursor-pointer inline-block shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-xl"
        >
          <div className="absolute -inset-1 rounded-xl bg-gradient-to-r from-amber-500 via-rose-500 to-emerald-500 opacity-75 blur-sm group-hover:opacity-100 group-hover:blur-md transition duration-500 animate-pulse" />
          <div className="relative px-2.5 sm:px-4 py-1.5 sm:py-2 bg-slate-900/90 ring-1 ring-white/20 rounded-lg flex items-center gap-1.5 sm:gap-2.5 shadow-xl whitespace-nowrap">
            <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 animate-spin shrink-0" style={{ animationDuration: '6s' }} />
            <span className="font-mono text-[10px] sm:text-xs uppercase tracking-wider sm:tracking-widest text-slate-400 whitespace-nowrap">Created by</span>
            <span className="font-black text-xs sm:text-sm tracking-wider bg-gradient-to-r from-amber-300 via-rose-300 to-emerald-300 bg-clip-text text-transparent font-mono drop-shadow-[0_2px_10px_rgba(251,191,36,0.5)] whitespace-nowrap">
              DEV:PIPAP
            </span>
          </div>
        </a>

        {/* Right utility buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              sounds.playClick();
              setShowHelp(true);
            }}
            className="p-2.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 transition-colors border border-slate-700/50 flex items-center gap-1.5 text-xs font-medium"
            title="Jak hrát a pravidla"
          >
            <HelpCircle className="w-4 h-4 text-sky-400" />
            <span className="hidden sm:inline">Pravidla</span>
          </button>

          <button
            onClick={() => {
              sounds.playClick();
              setShowLevelSelect(true);
            }}
            className="p-2.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 transition-colors border border-slate-700/50 flex items-center gap-1.5 text-xs font-medium"
            title="Výběr úrovně"
          >
            <Trophy className="w-4 h-4 text-amber-400" />
            <span className="hidden sm:inline">Úrovně ({saveData.highestUnlockedLevel}/10)</span>
          </button>

          <button
            onClick={() => {
              onToggleSound();
              sounds.playClick();
            }}
            className="p-2.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 transition-colors border border-slate-700/50"
            title={soundEnabled ? 'Ztlumit zvuk' : 'Zapnout zvuk'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
          </button>
        </div>
      </header>

      {/* Main Center Title Showcase */}
      <main className="relative z-10 w-full max-w-4xl mx-auto px-4 py-8 flex flex-col items-center text-center">
        {/* Festive Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-medium mb-4 backdrop-blur-sm">
          <span>🎄</span>
          <span>Česká Vánoční Odysea · 10 Úrovní Přežití</span>
          <span>❄️</span>
        </div>

        {/* Hero Title */}
        <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-white mb-4 leading-none">
          VÁNOČNÍ <span className="bg-gradient-to-r from-rose-400 via-amber-300 to-emerald-400 bg-clip-text text-transparent">PŘEŽITÍ</span>
        </h1>
        <p className="text-lg sm:text-xl text-slate-300 max-w-2xl font-light mb-8">
          Zachraňuj jezevčici Betynku, stav se za Janou a Lukášem na potravinové pomoci, vyzvedni dědovi konopí k inhalaci v Lékárně U Hradeb, uhas auto s Mirkem a ulov v Globusu whisky se speciální sklenicí pro Kajdu pod stromeček!
        </p>

        {/* Mascot & Play Card */}
        <div className="w-full max-w-md bg-slate-900/85 backdrop-blur-md border border-slate-700/80 rounded-2xl p-6 shadow-2xl flex flex-col items-center mb-8 relative group">
          {/* Dachshund Avatar Preview */}
          <div className="relative w-28 h-28 mb-4">
            <div className="absolute inset-0 rounded-full bg-amber-500/20 blur-md" />
            <img
              src="./src/assets/images/brown_dachshund_hero_1797853277176.jpg"
              alt="Hnědá jezevčice Betynka"
              className="relative w-full h-full object-cover rounded-full border-2 border-amber-400/80 shadow-md"
            />
            <span className="absolute -bottom-1 -right-1 bg-rose-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full border border-white">
              Betynka 🐾
            </span>
          </div>

          <p className="text-xs text-slate-400 mb-6 italic">
            "Kdo dojde do 10. levelu, vyřeší všechny krize a dostane horu dárků!"
          </p>

          {/* Primary Action Button */}
          <button
            data-start="true"
            onClick={() => handleStart(saveData.highestUnlockedLevel > 1 ? saveData.highestUnlockedLevel : 1)}
            className="w-full py-4 px-6 bg-gradient-to-r from-rose-600 via-rose-500 to-amber-500 hover:from-rose-500 hover:to-amber-400 text-white font-bold text-lg rounded-xl shadow-lg shadow-rose-600/30 transition-all transform active:scale-95 flex items-center justify-center gap-3 group cursor-pointer"
          >
            <Play className="w-6 h-6 fill-current text-white transition-transform group-hover:scale-110" />
            <span>{saveData.highestUnlockedLevel > 1 ? `Pokračovat (Úroveň ${saveData.highestUnlockedLevel})` : 'Spustit Hru'}</span>
          </button>

          {saveData.highestUnlockedLevel > 1 && (
            <button
              onClick={() => handleStart(1)}
              className="mt-3 text-xs text-slate-400 hover:text-slate-200 underline transition-colors"
            >
              Začít znovu od 1. úrovně
            </button>
          )}
        </div>

        {/* Feature Icons Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl w-full text-left text-xs">
          <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 flex items-center gap-2.5">
            <span className="text-xl">🐕</span>
            <div>
              <div className="font-semibold text-slate-200">Jezevčík Betynka</div>
              <div className="text-slate-400 text-[11px]">Čenichá lahváče a poklady</div>
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 flex items-center gap-2.5">
            <span className="text-xl">🍺</span>
            <div>
              <div className="font-semibold text-slate-200">Sběr lahváčů</div>
              <div className="text-slate-400 text-[11px]">+3 Kč a +15 Kč zlaté</div>
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 flex items-center gap-2.5">
            <span className="text-xl">👨‍🔧</span>
            <div>
              <div className="font-semibold text-slate-200">Mechanik Mirek</div>
              <div className="text-slate-400 text-[11px]">Záchrana hořícího auta</div>
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 flex items-center gap-2.5">
            <span className="text-xl">🥃</span>
            <div>
              <div className="font-semibold text-slate-200">Whisky pro Kajdu</div>
              <div className="text-slate-400 text-[11px]">Nerozbitá sklenice pod stromeček</div>
            </div>
          </div>
        </div>
      </main>

      {/* Level Select Modal */}
      {showLevelSelect && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full max-h-[92dvh] flex flex-col p-4 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4 border-b border-slate-800 pb-3">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" />
                <span>Výběr z 10 Úrovní</span>
              </h2>
              <button
                onClick={() => setShowLevelSelect(false)}
                className="text-slate-400 hover:text-white text-sm font-mono px-2 py-1 rounded"
              >
                ✕ Zavřít
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[60vh] overflow-y-auto pr-1">
              {GAME_LEVELS.map((lvl) => {
                const isUnlocked = lvl.id <= saveData.highestUnlockedLevel;
                return (
                  <button
                    key={lvl.id}
                    disabled={!isUnlocked}
                    onClick={() => {
                      setShowLevelSelect(false);
                      handleStart(lvl.id);
                    }}
                    className={`p-3 rounded-xl text-left border transition-all flex flex-col justify-between ${
                      isUnlocked
                        ? 'bg-slate-800 hover:bg-slate-700/90 border-slate-600 hover:border-amber-400 text-white cursor-pointer'
                        : 'bg-slate-950/60 border-slate-800/60 text-slate-600 cursor-not-allowed opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-1">
                      <span className="font-bold text-xs text-amber-400">{lvl.id}. Úroveň</span>
                      {isUnlocked ? (
                        <span className="text-[10px] text-emerald-400 font-medium">Otevřeno</span>
                      ) : (
                        <span className="text-[10px] text-slate-500">Zamčeno 🔒</span>
                      )}
                    </div>
                    <div className="text-xs font-semibold truncate text-slate-200">{lvl.title.split(':')[1]?.trim() || lvl.title}</div>
                    <div className="text-[11px] text-slate-400 truncate mt-1">{lvl.theme}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Help / Rules Modal */}
      {showHelp && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-lg w-full max-h-[92dvh] flex flex-col p-4 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4 border-b border-slate-800 pb-3">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-sky-400" />
                <span>Ovládání & Pravidla Hry</span>
              </h2>
              <button
                onClick={() => setShowHelp(false)}
                className="text-slate-400 hover:text-white text-sm font-mono px-2 py-1 rounded"
              >
                ✕ Zavřít
              </button>
            </div>

            <div className="space-y-4 text-xs text-slate-300 leading-relaxed max-h-[60vh] overflow-y-auto pr-1">
              <div>
                <h3 className="font-bold text-amber-400 mb-1 text-sm">🎮 Jak se hra hraje:</h3>
                <p>
                  Procházíš 10 promyšlenými úrovněmi se špetkou logiky: najdi lopatu a zachraň Betynku, vezmi od pana Nováka klíč od kůlny, zajdi za Janou a Lukášem pro potravinovou pomoc, vyřiď e-recept na léčebné konopí k inhalaci u profi lékárnic v Lékárně U Hradeb, uhas hořící auto s mechanikem Mirkem, zastav potopu hasákem, odevzdej lahváče do automatu a sežeň v Globusu pro Kajdu nepoškozenou whisky se sklenicí pod stromeček!
                </p>
              </div>

              <div>
                <h3 className="font-bold text-sky-400 mb-1 text-sm">⌨️ Ovládání na počítači:</h3>
                <ul className="list-disc list-inside space-y-1 text-slate-300">
                  <li><strong>Šipky nebo W, A, S, D:</strong> Pohyb postavy</li>
                  <li><strong>Mezerník nebo E:</strong> Interakce (sběr lahváčů, odhazování, oprava)</li>
                  <li><strong>B nebo H:</strong> Štěkot a čenichání jezevčice Betynky (odhalí skryté předměty)</li>
                  <li><strong>Kliknutí myší / tap:</strong> Pohyb přímo na zvolené místo na obrazovce</li>
                </ul>
              </div>

              <div>
                <h3 className="font-bold text-emerald-400 mb-1 text-sm">📱 Ovládání na mobilu:</h3>
                <p>
                  Hra obsahuje pohodlný dotykový ovladač a velká tlačítka "AKCE" a "HAF!". Stačí také klepnout kamkoliv na herní plochu a postava tam dojde.
                </p>
              </div>

              <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-200">
                <strong>🔒 Bezpečná hra bez sledování:</strong> Hra běží 100% lokálně v prohlížeči (i v prohlížeči Facebooku), neobsahuje žádné reklamy, nesbírá osobní údaje a postup ukládá pouze do paměti tvého zařízení.
              </div>

              <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-200">
                <strong>Vítězství v 10. levelu:</strong> Po dokončení 9 úrovní tě čeká slavnostní 10. level s hromadou dárků, konfetami a certifikátem od <strong>DEV:PIPAP</strong>!
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
