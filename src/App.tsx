/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameState, LevelDefinition, PlayerInventory, GameSaveData } from './types/game';
import { GAME_LEVELS } from './game/levelsData';
import { loadGameSave, saveGameProgress, createInitialInventory } from './game/rules';
import { sounds } from './services/soundEffects';
import { TitleScreen } from './components/TitleScreen';
import { GameHUD } from './components/GameHUD';
import { CanvasGame } from './components/CanvasGame';
import { MobileControls } from './components/MobileControls';
import { LevelIntroModal } from './components/LevelIntroModal';
import { LevelCompleteModal } from './components/LevelCompleteModal';
import { Level10Celebration } from './components/Level10Celebration';
import { Play, RotateCcw, Home } from 'lucide-react';

export default function App() {
  const [gameState, setGameState] = useState<GameState>('title');
  const [currentLevelId, setCurrentLevelId] = useState<number>(1);
  const [inventory, setInventory] = useState<PlayerInventory>(createInitialInventory);
  const [saveData, setSaveData] = useState<GameSaveData>(loadGameSave);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // Mobile virtual controls state
  const [virtualMove, setVirtualMove] = useState<{ dx: number; dy: number } | null>(null);
  const [actionTriggered, setActionTriggered] = useState<boolean>(false);
  const [barkTriggered, setBarkTriggered] = useState<boolean>(false);
  const modalOpenedAtRef = useRef<number>(0);

  // Live level log/toast & real-time progress
  const [activityLogs, setActivityLogs] = useState<string[]>([]);
  const [levelProgress, setLevelProgress] = useState<number>(0);
  const [levelAttemptKey, setLevelAttemptKey] = useState<number>(0);
  const [hasInteractTarget, setHasInteractTarget] = useState<boolean>(false);

  // Current level definition
  const currentLevel = GAME_LEVELS.find((l) => l.id === currentLevelId) || GAME_LEVELS[0];

  // Sync state machine to document.body.dataset.state for ultra-mode compliance
  useEffect(() => {
    let bodyState = 'title';
    if (gameState === 'playing' || gameState === 'level_intro') {
      bodyState = 'playing';
    } else if (gameState === 'paused') {
      bodyState = 'paused';
    } else if (gameState === 'level_complete' || gameState === 'level_10_celebration') {
      bodyState = 'gameover';
    }
    if (gameState === 'level_intro' || gameState === 'level_complete') {
      modalOpenedAtRef.current = performance.now();
    }
    document.body.dataset.state = bodyState;
  }, [gameState]);

  // Check ?autostart=1 and ?level=X on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const lvl = parseInt(params.get('level') || '', 10);
    if (lvl >= 1 && lvl <= 10) {
      setCurrentLevelId(lvl);
    }
    if (params.get('autostart') === '1') {
      if (lvl === 10) {
        setGameState('level_10_celebration');
      } else {
        setGameState('playing');
      }
    }
  }, []);

  // Update inventory helper
  const handleUpdateInventory = useCallback((patch: Partial<PlayerInventory>) => {
    setInventory((prev) => {
      const next = { ...prev, ...patch };
      // Save stats
      saveGameProgress({
        totalBottlesReturned: next.bottlesCollected,
        totalMoneyKz: next.moneyKz,
      });
      return next;
    });
  }, []);

  // Start specific level
  const handleStartGame = useCallback((levelId: number = 1) => {
    setCurrentLevelId(levelId);
    setLevelProgress(0);
    setActivityLogs([]);
    setLevelAttemptKey((k) => k + 1);
    if (levelId === 10) {
      setGameState('level_10_celebration');
    } else {
      setGameState('level_intro');
    }
  }, []);

  // Start playing from intro
  const handleStartLevelPlaying = useCallback(() => {
    setLevelProgress(0);
    setGameState('playing');
  }, []);

  // Level Success trigger
  const handleLevelSuccess = useCallback(() => {
    const nextLevel = currentLevelId + 1;
    const updatedUnlocked = Math.max(saveData.highestUnlockedLevel, Math.min(10, nextLevel));

    setSaveData((prev) => ({
      ...prev,
      highestUnlockedLevel: updatedUnlocked,
    }));

    saveGameProgress({
      highestUnlockedLevel: updatedUnlocked,
    });

    if (currentLevelId === 10) {
      setGameState('level_10_celebration');
    } else {
      setGameState('level_complete');
    }
  }, [currentLevelId, saveData.highestUnlockedLevel]);

  // Advance to next level
  const handleNextLevel = useCallback(() => {
    const nextId = currentLevelId + 1;
    setLevelProgress(0);
    setActivityLogs([]);
    if (nextId > 10) {
      setGameState('level_10_celebration');
      return;
    }
    setCurrentLevelId(nextId);
    setLevelAttemptKey((k) => k + 1);
    if (nextId === 10) {
      setGameState('level_10_celebration');
    } else {
      setGameState('level_intro');
    }
  }, [currentLevelId]);

  // Sound toggle
  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      sounds.setEnabled(next);
      saveGameProgress({ soundEnabled: next });
      return next;
    });
  }, []);

  const handleDogBark = useCallback(() => {
    setBarkTriggered(true);
  }, []);

  const handleAddLog = useCallback((msg: string) => {
    setActivityLogs((prev) => [msg, ...prev.slice(0, 4)]);
  }, []);

  // Restart all from Level 1
  const handleRestartAll = useCallback(() => {
    setInventory(createInitialInventory());
    setCurrentLevelId(1);
    setLevelProgress(0);
    setActivityLogs([]);
    setLevelAttemptKey((k) => k + 1);
    setGameState('level_intro');
  }, []);

  // Pause toggle
  const handlePause = useCallback(() => {
    setGameState((prev) => (prev === 'playing' ? 'paused' : prev === 'paused' ? 'playing' : prev));
  }, []);

  // Global keyboard shortcuts (Escape/P pause, Space/Enter to advance modals)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
        if (gameState === 'playing' || gameState === 'paused') {
          handlePause();
        }
        return;
      }

      if (!e.repeat && (e.code === 'Space' || e.key === 'Enter')) {
        const elapsedSinceOpen = performance.now() - modalOpenedAtRef.current;
        if (elapsedSinceOpen < 250) return;

        if (gameState === 'level_intro') {
          e.preventDefault();
          sounds.playClick();
          handleStartLevelPlaying();
        } else if (gameState === 'level_complete') {
          e.preventDefault();
          sounds.playClick();
          handleNextLevel();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, handlePause, handleStartLevelPlaying, handleNextLevel]);

  return (
    <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex flex-col items-center justify-start overflow-x-clip font-sans select-none">
      {/* Title State */}
      {gameState === 'title' && (
        <TitleScreen
          saveData={saveData}
          onStartGame={handleStartGame}
          onToggleSound={handleToggleSound}
          soundEnabled={soundEnabled}
        />
      )}

      {/* Level Intro Modal State */}
      {gameState === 'level_intro' && (
        <LevelIntroModal
          level={currentLevel}
          onStartLevel={handleStartLevelPlaying}
        />
      )}

      {/* Active Game Playing State */}
      {(gameState === 'playing' || gameState === 'paused') && (
        <div className="relative w-full h-[100dvh] max-h-[100dvh] sm:h-auto sm:max-h-none sm:min-h-screen sm:flex-1 flex flex-col justify-between py-1.5 sm:py-3 px-2 sm:px-4 overflow-hidden">
          {/* Atmospheric Backdrop matching Title Screen visual richness */}
          <div className="pointer-events-none absolute inset-0 z-0">
            <img
              src={currentLevel.flavorImage}
              alt=""
              className="w-full h-full object-cover opacity-20 filter brightness-75 blur-[2px] scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-slate-950/90 via-slate-950/75 to-slate-950/95" />
          </div>

          <div className="relative z-10 w-full flex-1 min-h-0 flex flex-col justify-between max-w-5xl mx-auto">
          {/* Top HUD */}
          <GameHUD
            level={currentLevel}
            inventory={inventory}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
            onPause={handlePause}
            onExitToTitle={() => setGameState('title')}
            onDogBark={handleDogBark}
            targetCount={currentLevel.targetCount}
            currentCount={levelProgress}
          />

          {/* Main 2D Simulation Canvas */}
          <div className="w-full my-1 sm:my-2 flex-1 min-h-0 flex items-center justify-center">
            <CanvasGame
              key={`${currentLevel.id}-${levelAttemptKey}`}
              level={currentLevel}
              inventory={inventory}
              onUpdateInventory={handleUpdateInventory}
              onProgressChange={setLevelProgress}
              onLevelSuccess={handleLevelSuccess}
              onAddLog={handleAddLog}
              onDogBark={handleDogBark}
              onNearestChange={setHasInteractTarget}
              virtualMove={virtualMove}
              actionTriggered={actionTriggered}
              onActionConsumed={() => setActionTriggered(false)}
              barkTriggered={barkTriggered}
              onBarkConsumed={() => setBarkTriggered(false)}
            />
          </div>

          {/* Activity Log Bar */}
          {activityLogs.length > 0 && (
            <div className="w-full max-w-full sm:max-w-md mx-auto px-3 sm:px-4 py-1 bg-slate-900/90 backdrop-blur-md rounded-lg border border-amber-500/30 text-[11px] text-amber-300 font-mono text-center truncate shadow-md">
              ℹ️ {activityLogs[0]}
            </div>
          )}

          {/* Mobile On-Screen Controls */}
          <MobileControls
            onMoveChange={setVirtualMove}
            onAction={() => setActionTriggered(true)}
            onDogBark={handleDogBark}
            hasInteractTarget={hasInteractTarget}
          />
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {gameState === 'paused' && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-sm w-full p-6 text-center shadow-2xl">
            <h2 className="text-xl font-bold text-white mb-2">Hra Pozastavena</h2>
            <p className="text-xs text-slate-400 mb-6">{currentLevel.title}</p>
            <div className="flex flex-col gap-2.5">
              <button
                onClick={() => setGameState('playing')}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Pokračovat</span>
              </button>
              <button
                onClick={() => {
                  setLevelProgress(0);
                  setActivityLogs([]);
                  setLevelAttemptKey((k) => k + 1);
                  setGameState('playing');
                }}
                className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restartovat úroveň</span>
              </button>
              <button
                onClick={() => setGameState('title')}
                className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Zpět do menu</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Level Complete Modal */}
      {gameState === 'level_complete' && (
        <LevelCompleteModal
          level={currentLevel}
          inventory={inventory}
          onNextLevel={handleNextLevel}
        />
      )}

      {/* Grand Level 10 Celebration */}
      {gameState === 'level_10_celebration' && (
        <Level10Celebration
          inventory={inventory}
          onRestartAll={handleRestartAll}
          onExitToMenu={() => setGameState('title')}
        />
      )}
    </div>
  );
}
