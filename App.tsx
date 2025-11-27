
import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import { GameEngine } from './services/gameEngine';
import { audioService } from './services/audioService';
import { Difficulty, GameStatus, GameMode, ItemType } from './types';
import CaveScanner from './components/CaveScanner';
import RoomView from './components/RoomView';
import Controls from './components/Controls';
import GameLog from './components/GameLog';
import CombatView from './components/CombatView';
import { Terminal, Shield, Target, Heart, Cpu, Volume2, VolumeX } from 'lucide-react';

const engine = new GameEngine();

export default function App() {
  const [gameState, setGameState] = useState(engine.getState());
  const [difficulty, setDifficulty] = useState<Difficulty>(Difficulty.NORMAL);
  const [muted, setMuted] = useState(false);
  // Session key forces a complete remount of game components on restart
  // This ensures no internal state (like Canvas loops or D3 nodes) persists between runs
  const [gameKey, setGameKey] = useState(0);

  // Helper to force react re-render on object mutation
  const updateState = () => setGameState({ ...engine.getState() });

  useEffect(() => {
      // Init audio context on first click
      const initAudio = () => {
          audioService.init();
          audioService.startAmbience();
      };
      window.addEventListener('click', initAudio, { once: true });
      return () => {
          window.removeEventListener('click', initAudio);
          audioService.stopAmbience();
      }
  }, []);

  const handleStart = (diff: Difficulty) => {
    setDifficulty(diff);
    // Properly reset game state for a new run
    const newState = engine.createInitialState(diff, GameMode.CLASSIC);
    engine.setState(newState);
    setGameState({ ...newState });
    setGameKey(prev => prev + 1); // Force hard remount of components
    audioService.playMove();
  };

  const handleMove = (id: number) => {
    engine.movePlayer(id);
    updateState();
  };

  const handleShoot = (id: number) => {
    engine.shootArrow(id);
    updateState();
  };

  const handleCombatComplete = (result: { won: boolean, hp: number, arrowsUsed: number }) => {
      engine.applyCombatResult(result.won, result.hp, result.arrowsUsed);
      updateState();
  }

  const handleUseItem = (item: ItemType) => {
      engine.useItem(item);
      updateState();
  }

  const toggleMute = () => {
      audioService.toggleMute();
      setMuted(!muted);
  }

  useEffect(() => {
    if (gameState.status === GameStatus.VICTORY) {
      confetti({ particleCount: 200, spread: 100, colors: ['#00f3ff', '#0aff0a'] });
    }
  }, [gameState.status]);

  // MENU RENDER
  if (gameState.status === GameStatus.MENU) {
    return (
      <div className="min-h-screen bg-cyber-black text-white flex flex-col items-center justify-center p-4 relative overflow-hidden font-sans">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-900 via-cyber-black to-black opacity-80 pointer-events-none"></div>
        
        {/* Animated Scan Lines */}
        <div className="absolute inset-0 bg-[url('https://media.giphy.com/media/26tn33ai01UfXX0k0/giphy.gif')] opacity-5 pointer-events-none mix-blend-screen"></div>

        <div className="z-10 max-w-2xl w-full text-center">
            <h1 className="text-7xl font-black mb-2 tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-neon-blue to-white drop-shadow-[0_0_25px_rgba(0,243,255,0.4)]">
                PROTOCOL<br/><span className="text-stroke-1 text-neon-blue">WUMPUS</span>
            </h1>
            <p className="text-neon-blue/60 tracking-[0.5em] font-mono text-sm mb-12 animate-pulse">SYSTEM ONLINE // AWAITING INPUT</p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                    { d: Difficulty.EASY, label: "CADET", sub: "Passive • 20 Secs", color: "hover:border-neon-green hover:shadow-[0_0_20px_#0aff0a]" },
                    { d: Difficulty.NORMAL, label: "RANGER", sub: "Active • 25 Secs", color: "hover:border-neon-blue hover:shadow-[0_0_20px_#00f3ff]" },
                    { d: Difficulty.HARD, label: "VETERAN", sub: "Hostile • 30 Secs", color: "hover:border-neon-red hover:shadow-[0_0_20px_#ff003c]" },
                ].map((opt) => (
                    <button 
                        key={opt.d}
                        onClick={() => handleStart(opt.d)}
                        className={`
                            relative py-8 px-4 border border-slate-800 bg-slate-900/50 backdrop-blur-sm
                            flex flex-col items-center justify-center gap-2 group transition-all duration-300
                            ${opt.color} hover:-translate-y-1
                        `}
                    >
                        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-black/50 pointer-events-none"></div>
                        <span className="font-bold text-xl tracking-wider group-hover:text-white text-slate-300">{opt.label}</span>
                        <span className="font-mono text-[10px] text-slate-500 uppercase">{opt.sub}</span>
                    </button>
                ))}
            </div>
        </div>
      </div>
    );
  }

  // GAME RENDER (COCKPIT LAYOUT)
  return (
    <div className="h-screen w-full bg-cyber-black text-slate-200 overflow-hidden flex flex-col font-sans">
      
      {/* 1. TOP BAR */}
      <header className="h-12 bg-slate-900/80 border-b border-slate-800 flex items-center justify-between px-6 shrink-0 z-20 backdrop-blur">
          <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-neon-blue">
                  <Terminal size={18} />
                  <span className="font-bold tracking-widest text-sm">MISSION CONTROL</span>
              </div>
              <div className="h-4 w-px bg-slate-700 mx-2"></div>
              <span className="text-xs font-mono text-slate-500">TURN <span className="text-white text-lg font-bold ml-1">{gameState.turn}</span></span>
          </div>
          
          <div className="flex items-center gap-4">
              <button onClick={toggleMute} className="text-slate-500 hover:text-white transition-colors">
                  {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
              <button 
                onClick={() => setGameState(prev => ({...prev, status: GameStatus.MENU}))}
                className="px-3 py-1 bg-red-900/20 text-red-500 border border-red-900/50 text-xs font-bold hover:bg-red-500 hover:text-white transition-colors"
              >
                  ABORT
              </button>
          </div>
      </header>

      {/* 2. MAIN COCKPIT */}
      {/* Key prop ensures full remount on new game */}
      <div key={gameKey} className="flex-1 flex p-4 gap-4 overflow-hidden relative">
          
          {/* LEFT PANEL: PLAYER STATS */}
          <div className="w-64 flex flex-col gap-4 shrink-0 hidden md:flex">
              {/* Health Block */}
              <div className="bg-black border border-slate-800 p-4 rounded-lg relative overflow-hidden group">
                  <div className="absolute top-0 left-0 w-1 h-full bg-neon-green/50"></div>
                  <div className="flex items-center gap-3 mb-2 text-neon-green">
                      <Heart size={20} className="animate-pulse" />
                      <span className="font-bold tracking-widest text-sm">VITALS</span>
                  </div>
                  <div className="text-4xl font-mono font-bold text-white mb-1">{gameState.player.health}%</div>
                  <div className="w-full bg-slate-900 h-1 rounded overflow-hidden">
                      <div className="h-full bg-neon-green transition-all duration-500" style={{width: `${gameState.player.health}%`}}></div>
                  </div>
              </div>

              {/* Armor Block */}
              <div className="bg-black border border-slate-800 p-4 rounded-lg relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-1 h-full bg-blue-500/50"></div>
                  <div className="flex items-center gap-3 mb-2 text-blue-400">
                      <Shield size={20} />
                      <span className="font-bold tracking-widest text-sm">ARMOR</span>
                  </div>
                  <div className="text-4xl font-mono font-bold text-white mb-1">{gameState.player.armor}%</div>
                  <div className="w-full bg-slate-900 h-1 rounded overflow-hidden">
                      <div className="h-full bg-blue-500 transition-all duration-500" style={{width: `${gameState.player.armor}%`}}></div>
                  </div>
                  <p className="text-[10px] text-slate-500 font-mono mt-1">Absorbs 50% Impact</p>
              </div>

              {/* Ammo Block */}
              <div className="bg-black border border-slate-800 p-4 rounded-lg relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-1 h-full bg-neon-red/50"></div>
                  <div className="flex items-center gap-3 mb-2 text-neon-red">
                      <Target size={20} />
                      <span className="font-bold tracking-widest text-sm">AMMO</span>
                  </div>
                  <div className="text-4xl font-mono font-bold text-white mb-1">{gameState.player.arrows}</div>
                  <p className="text-[10px] text-slate-500 font-mono uppercase">Plasma Bolts</p>
              </div>

               {/* System Status */}
               <div className="flex-1 bg-black border border-slate-800 p-4 rounded-lg flex flex-col">
                  <div className="flex items-center gap-2 text-slate-400 mb-4 border-b border-slate-800 pb-2">
                      <Cpu size={16} />
                      <span className="text-xs font-bold">SYSTEM DIAGNOSTICS</span>
                  </div>
                  <div className="space-y-2">
                      {gameState.player.statusEffects.length === 0 && <span className="text-xs text-neon-green font-mono">ALL SYSTEMS NOMINAL</span>}
                      {gameState.player.statusEffects.map(s => (
                          <div key={s} className="text-xs text-neon-red font-mono animate-pulse">WARNING: {s}</div>
                      ))}
                  </div>
               </div>
          </div>

          {/* CENTER PANEL: VIEWPORT & CONTROLS */}
          <div className="flex-1 flex flex-col gap-4 max-w-2xl mx-auto w-full">
              {/* Conditional Viewport: Normal or Combat */}
              {gameState.status === GameStatus.COMBAT ? (
                  <CombatView gameState={gameState} onCombatComplete={handleCombatComplete} />
              ) : (
                  <RoomView gameState={gameState} />
              )}
              
              <Controls 
                  gameState={gameState} 
                  onMove={handleMove} 
                  onShoot={handleShoot}
                  onUseItem={handleUseItem}
                  onReset={() => handleStart(difficulty)}
              />

              {/* Mobile Stats (Only visible on small screens) */}
              <div className="flex md:hidden justify-between bg-black border border-slate-800 p-2 rounded text-xs font-mono">
                  <span className="text-neon-green">HP: {gameState.player.health}</span>
                  <span className="text-blue-400">ARM: {gameState.player.armor}</span>
                  <span className="text-neon-red">AMMO: {gameState.player.arrows}</span>
              </div>
          </div>

          {/* RIGHT PANEL: MAP & LOG */}
          <div className="w-[450px] flex flex-col gap-4 shrink-0 hidden lg:flex">
              <div className="flex-1 bg-black rounded-lg border border-slate-800 flex flex-col overflow-hidden">
                  <CaveScanner gameState={gameState} onNodeClick={handleMove} />
              </div>
              <div className="h-1/3">
                  <GameLog logs={gameState.logs} />
              </div>
          </div>

      </div>

      {/* OVERLAY: GAME OVER / WIN */}
      {(gameState.status === GameStatus.VICTORY || gameState.status === GameStatus.GAME_OVER) && (
        <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-slate-900 border-2 border-slate-700 p-8 rounded-2xl max-w-lg w-full text-center shadow-[0_0_50px_rgba(0,0,0,0.8)] relative overflow-hidden animate-in fade-in zoom-in duration-300">
                 <div className={`absolute inset-0 opacity-10 ${gameState.status === GameStatus.VICTORY ? 'bg-neon-green' : 'bg-neon-red'}`}></div>
                 
                 <h2 className={`text-4xl font-black mb-4 ${gameState.status === GameStatus.VICTORY ? 'text-neon-green' : 'text-neon-red'}`}>
                     {gameState.status === GameStatus.VICTORY ? 'TARGET NEUTRALIZED' : 'SIGNAL LOST'}
                 </h2>
                 <p className="font-mono text-slate-300 mb-8 border-t border-b border-white/10 py-4">
                     {gameState.logs[0]?.message}
                 </p>
                 <button 
                    onClick={(e) => { 
                        e.stopPropagation(); 
                        handleStart(difficulty); 
                    }}
                    className="px-8 py-3 bg-white text-black font-bold uppercase tracking-widest hover:scale-105 transition-transform shadow-[0_0_20px_rgba(255,255,255,0.3)]"
                 >
                     Re-Deploy
                 </button>
            </div>
        </div>
      )}
    </div>
  );
}
