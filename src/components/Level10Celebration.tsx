import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { Sparkles, Trophy, Gift, RotateCcw, Share2, Award, Heart, CheckCircle } from 'lucide-react';
import { LEVEL_10_GIFTS, ChristmasGiftReward } from '../game/rules';
import { PlayerInventory } from '../types/game';
import { sounds } from '../services/soundEffects';

interface Level10CelebrationProps {
  inventory: PlayerInventory;
  onRestartAll: () => void;
  onExitToMenu: () => void;
}

export const Level10Celebration: React.FC<Level10CelebrationProps> = ({
  inventory,
  onRestartAll,
  onExitToMenu,
}) => {
  const [openedGiftIds, setOpenedGiftIds] = useState<Set<string>>(new Set());
  const [selectedGift, setSelectedGift] = useState<ChristmasGiftReward | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Trigger continuous festive confetti on mount
  useEffect(() => {
    sounds.playLevelSuccess();
    sounds.playHolidayJingle();

    // Discrete festive bursts that settle cleanly
    confetti({
      particleCount: 60,
      angle: 60,
      spread: 55,
      origin: { x: 0.1, y: 0.4 },
      colors: ['#ef4444', '#10b981', '#f59e0b', '#38bdf8', '#ffffff'],
    });

    const timer = setTimeout(() => {
      confetti({
        particleCount: 60,
        angle: 120,
        spread: 55,
        origin: { x: 0.9, y: 0.4 },
        colors: ['#ef4444', '#10b981', '#f59e0b', '#38bdf8', '#ffffff'],
      });
    }, 400);

    return () => clearTimeout(timer);
  }, []);

  const handleUnwrapGift = (gift: ChristmasGiftReward) => {
    if (!openedGiftIds.has(gift.id)) {
      sounds.playBottlePickup();
      sounds.playCash();
      confetti({
        particleCount: 40,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#f59e0b', '#ef4444', '#10b981'],
      });
      setOpenedGiftIds((prev) => new Set([...prev, gift.id]));
    } else {
      sounds.playClick();
    }
    setSelectedGift(gift);
  };

  const handleOpenAllGifts = () => {
    sounds.playLevelSuccess();
    confetti({
      particleCount: 100,
      spread: 100,
      origin: { y: 0.5 },
    });
    setOpenedGiftIds(new Set(LEVEL_10_GIFTS.map((g) => g.id)));
  };

  const handleCopyShare = async () => {
    sounds.playClick();
    const shareText = `🏆 Zvládl jsem všech 10 úrovní Vánočního Přežití! Zachránil jsem Betynku, zastavil se u Jany a Lukáše, v Lékárně U Hradeb i u mechanika Mirka a sehnal pro Kajdu whisky v Globusu. Hra od DEV:PIPAP!`;
    const shareUrl = 'https://314pap.github.io/vanocni-preziti/';

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Vánoční Přežití: Cesta k 10. levelu | DEV:PIPAP',
          text: shareText,
          url: shareUrl,
        });
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2500);
        return;
      } catch {
        // User cancelled share sheet or in-app browser blocked it — fall through to clipboard
      }
    }

    try {
      await navigator.clipboard?.writeText(`${shareText} ${shareUrl}`);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Clipboard unavailable in restricted webviews
    }
  };

  return (
    <div className="relative min-h-screen w-full bg-slate-950 text-white flex flex-col items-center p-4 sm:p-6 overflow-x-clip selection:bg-rose-500 selection:text-white">
      {/* Background Ambience */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <img
          src="./src/assets/images/christmas_gifts_finale_1797853278975.jpg"
          alt="Vánoční dárky"
          className="w-full h-full object-cover opacity-25 filter brightness-75 scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/85 to-slate-950/60" />
      </div>

      {/* Main Container */}
      <div className="relative z-10 w-full max-w-4xl mx-auto flex flex-col items-center text-center">
        {/* Level 10 Golden Badge */}
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/20 border-2 border-amber-400 text-amber-300 text-xs sm:text-sm font-black mb-3 shadow-[0_0_20px_rgba(245,158,11,0.4)]">
          <Trophy className="w-4 h-4 text-amber-300" />
          <span>10. ÚROVEŇ DOKONČENA · VÍTĚZ VÁNOČNÍ ODYSEY</span>
          <Sparkles className="w-4 h-4 text-amber-300" />
        </div>

        <h1 className="text-3xl sm:text-5xl md:text-6xl font-black tracking-tight text-white mb-2">
          VELKÉ VÁNOCE & MEGA DÁRKY! 🎄
        </h1>

        <p className="text-sm sm:text-base text-slate-300 max-w-2xl font-light mb-6">
          Kalamita odklizena, Betynka vrní spokojeností nad miskou masa, pan Novák jezdí, Jana a Lukáš nabalili dobroty, Lékárna U Hradeb vydala konopí k inhalaci, požár uhašen, potopa opadla a Kajda už cinká speciální sklenicí z Globusu pod stromečkem!
        </p>

        {/* Big Interactive Gift Avalanche Section */}
        <div className="w-full bg-slate-900/90 border border-slate-700/80 rounded-2xl p-5 sm:p-6 shadow-2xl mb-8 backdrop-blur-md">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-5 border-b border-slate-800 pb-4">
            <div className="text-left">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Gift className="w-5 h-5 text-rose-400" />
                <span>Rozbal své vánoční dárky</span>
              </h2>
              <p className="text-xs text-slate-400">
                Otevřeno {openedGiftIds.size} z {LEVEL_10_GIFTS.length} dárků · Klepni na krabici pro rozbalení!
              </p>
            </div>

            <button
              onClick={handleOpenAllGifts}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-xs rounded-xl border border-amber-500/30 transition-colors shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Rozbalit vše najednou</span>
            </button>
          </div>

          {/* Grid of 8 Christmas Gifts */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            {LEVEL_10_GIFTS.map((gift) => {
              const isOpened = openedGiftIds.has(gift.id);
              return (
                <button
                  key={gift.id}
                  onClick={() => handleUnwrapGift(gift)}
                  className={`relative p-4 rounded-xl border transition-all text-center flex flex-col items-center justify-center gap-2 group cursor-pointer ${
                    isOpened
                      ? 'bg-gradient-to-b from-slate-800/90 to-slate-900/90 border-amber-400/60 shadow-lg shadow-amber-500/10'
                      : 'bg-gradient-to-b from-rose-900/40 to-slate-900/80 border-rose-500/40 hover:border-amber-400 hover:scale-105 active:scale-95'
                  }`}
                >
                  {/* Gift Icon / Reveal */}
                  <div className="text-4xl sm:text-5xl transition-transform group-hover:scale-110">
                    {isOpened ? gift.icon : '🎁'}
                  </div>

                  <div className="w-full">
                    <div className="text-[11px] font-mono text-amber-400 font-bold uppercase truncate">
                      {isOpened ? gift.category : 'Nerozbaleno'}
                    </div>
                    <div className="text-xs font-bold text-white line-clamp-2 mt-0.5 leading-snug">
                      {isOpened ? gift.name : 'Vánoční Překvapení'}
                    </div>
                  </div>

                  {isOpened && (
                    <div className="absolute top-2 right-2">
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Gift Lore Modal Popup */}
        {selectedGift && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
            <div className="bg-slate-900 border-2 border-amber-400/80 rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 text-center shadow-2xl animate-in zoom-in-95 duration-200">
              <div className="text-6xl mb-3">{selectedGift.icon}</div>
              <div className="text-xs font-mono uppercase tracking-widest text-amber-400 font-bold mb-1">
                {selectedGift.category}
              </div>
              <h3 className="text-xl font-black text-white mb-2">{selectedGift.name}</h3>
              <p className="text-xs text-slate-300 mb-4 bg-slate-950 p-3 rounded-lg border border-slate-800">
                {selectedGift.description}
              </p>
              <p className="text-xs text-amber-200 italic mb-6">"{selectedGift.czechLore}"</p>
              <button
                onClick={() => setSelectedGift(null)}
                className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm rounded-xl transition-colors cursor-pointer"
              >
                Paráda, zavřít
              </button>
            </div>
          </div>
        )}

        {/* Official Certificate of Completion with DEV:PIPAP Signature */}
        <div className="w-full max-w-2xl bg-gradient-to-b from-amber-950/40 to-slate-950/90 border-2 border-amber-400/80 rounded-2xl p-6 sm:p-8 shadow-2xl mb-8 relative overflow-hidden">
          {/* Decorative Corner Ornaments */}
          <div className="absolute top-3 left-3 text-amber-400 text-lg">✦</div>
          <div className="absolute top-3 right-3 text-amber-400 text-lg">✦</div>
          <div className="absolute bottom-3 left-3 text-amber-400 text-lg">✦</div>
          <div className="absolute bottom-3 right-3 text-amber-400 text-lg">✦</div>

          <div className="flex items-center justify-center gap-2 text-amber-400 text-xs font-mono uppercase tracking-widest font-black mb-1">
            <Award className="w-5 h-5 text-amber-400" />
            <span>Oficiální Vánoční Osvědčení</span>
            <Award className="w-5 h-5 text-amber-400" />
          </div>

          <h3 className="text-2xl sm:text-3xl font-extrabold text-amber-200 tracking-tight mb-2">
            CERTIFIKÁT VÁNOČNÍHO ŠAMPIONA
          </h3>

          <p className="text-xs sm:text-sm text-slate-300 max-w-lg mx-auto mb-6 leading-relaxed">
            Tímto se potvrzuje, že hrdý hráč úspěšně pokořil všech <strong>10 úrovní</strong>, zachránil hnědou jezevčici Betynku, pomohl panu Novákovi s baterií, převzal balíček od Jany a Lukáše, vyzvedl konopí k inhalaci v Lékárně U Hradeb, odvrátil výbuch auta s mechanikem Mirkem, zastavil potopu, nasbíral <strong>{inventory.bottlesCollected} lahváčů</strong> v hodnotě <strong>{inventory.moneyKz} Kč</strong> a ukořistil pro Kajdu legendární Whisky se sklenicí v Globusu!
          </p>

          {/* Dev Signature Block */}
          <div className="flex flex-col sm:flex-row items-center justify-between border-t border-amber-500/30 pt-4 gap-4">
            <div className="text-left text-xs">
              <div className="text-slate-400">Datum splnění:</div>
              <div className="font-mono text-white font-bold">24. PROSINCE · ŠTĚDRÝ DEN</div>
            </div>

            {/* Glowing Signature Stamp */}
            <a
              href="https://www.facebook.com/pipap.tvorba?locale=cs_CZ"
              target="_blank"
              rel="noopener noreferrer"
              title="Navštívit DEV:PIPAP na Facebooku"
              onClick={() => sounds.playBottlePickup()}
              className="relative group cursor-pointer inline-block"
            >
              <div className="absolute -inset-1 rounded-xl bg-gradient-to-r from-amber-400 via-rose-500 to-emerald-400 opacity-80 blur-sm group-hover:opacity-100 transition-opacity" />
              <div className="relative px-5 py-2.5 bg-slate-900 border border-amber-300 rounded-lg flex items-center gap-3 shadow-xl">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <div className="text-left">
                  <div className="text-[9px] uppercase font-mono tracking-widest text-slate-400">Podpis autora:</div>
                  <div className="text-base font-black font-mono tracking-wider bg-gradient-to-r from-amber-300 via-rose-300 to-emerald-300 bg-clip-text text-transparent">
                    DEV:PIPAP
                  </div>
                </div>
              </div>
            </a>
          </div>
        </div>

        {/* Action Buttons Strip */}
        <div className="flex flex-wrap items-center justify-center gap-3 mb-6 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <button
            onClick={handleCopyShare}
            className="py-3 px-5 bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs rounded-xl transition-all shadow-md flex items-center gap-2 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>{copiedLink ? 'Zkopírováno do schránky! ✓' : 'Sdílet vítězství'}</span>
          </button>

          <button
            onClick={onRestartAll}
            className="py-3 px-5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 transition-all shadow-md flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-amber-400" />
            <span>Hrát celou hru znovu</span>
          </button>

          <button
            onClick={onExitToMenu}
            className="py-3 px-5 bg-rose-700 hover:bg-rose-600 text-white font-bold text-xs rounded-xl transition-all shadow-md flex items-center gap-2 cursor-pointer"
          >
            <Heart className="w-4 h-4 text-rose-300 fill-current" />
            <span>Hlavní Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};
