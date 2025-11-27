import React, { useState } from 'react';
import { GameState, ItemType } from '../types';
import { Move, Crosshair, RefreshCw, Hexagon, Backpack, Zap, Eye, Radio, Activity } from 'lucide-react';
import { ITEM_DESCRIPTIONS } from '../constants';

interface ControlsProps {
  gameState: GameState;
  onMove: (id: number) => void;
  onShoot: (id: number) => void;
  onUseItem: (item: ItemType) => void;
  onReset: () => void;
}

const Controls: React.FC<ControlsProps> = ({ gameState, onMove, onShoot, onUseItem, onReset }) => {
  const [mode, setMode] = useState<'MOVE' | 'SHOOT'>('MOVE');
  const currentRoom = gameState.rooms[gameState.player.currentRoom];
  const { connections } = currentRoom;

  if (gameState.status !== 'PLAYING') {
      return (
          <div className="w-full flex justify-center mt-8">
              <button 
                onClick={onReset}
                className="flex items-center gap-2 px-12 py-4 bg-neon-blue text-black font-bold text-xl rounded hover:bg-white transition-colors shadow-[0_0_30px_rgba(0,243,255,0.4)] tracking-widest uppercase clip-path-polygon"
              >
                  <RefreshCw size={24} />
                  Re-Initialize
              </button>
          </div>
      )
  }

  const items = [
      { type: ItemType.SCANNER, icon: <Eye size={16} />, label: "SCAN" },
      { type: ItemType.DRONE, icon: <Radio size={16} />, label: "DRONE" },
      { type: ItemType.EMP, icon: <Zap size={16} />, label: "EMP" },
      { type: ItemType.MEDKIT, icon: <Activity size={16} />, label: "MEDKIT" },
  ];

  return (
    <div className="w-full flex flex-col gap-4 mt-2">
      
      {/* Item Bar */}
      <div className="flex gap-2 p-2 bg-slate-900/50 border border-slate-800 rounded-lg overflow-x-auto">
          {items.map(item => {
              const count = gameState.player.inventory[item.type];
              return (
                  <div key={item.type} className="flex-1 group relative">
                    <button
                        disabled={count === 0}
                        onClick={() => onUseItem(item.type)}
                        className={`
                            w-full flex flex-col items-center justify-center py-2 px-1 rounded border transition-all min-w-[60px] h-full
                            ${count > 0 
                                ? 'bg-slate-800 border-slate-600 hover:border-neon-blue hover:bg-slate-700 text-slate-200' 
                                : 'bg-black border-slate-900 text-slate-700 cursor-not-allowed'
                            }
                        `}
                    >
                        <div className={count > 0 ? "text-neon-blue" : "text-slate-700"}>{item.icon}</div>
                        <span className="text-[10px] font-mono mt-1 font-bold">{item.label}</span>
                        <span className="text-[10px] text-slate-500">x{count}</span>
                    </button>
                    {/* Tooltip */}
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 bg-slate-900 border border-slate-600 p-2 text-xs text-slate-200 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 shadow-xl">
                        {ITEM_DESCRIPTIONS[item.type]}
                    </div>
                  </div>
              );
          })}
      </div>

      {/* Mode Switcher */}
      <div className="flex bg-slate-900 p-1 rounded-lg border border-slate-700">
        <button
          onClick={() => setMode('MOVE')}
          className={`flex-1 flex items-center justify-center gap-2 py-3 rounded font-mono font-bold transition-all ${
            mode === 'MOVE' 
            ? 'bg-neon-blue text-black shadow-[0_0_10px_rgba(0,243,255,0.5)]' 
            : 'text-slate-400 hover:text-white'
          }`}
        >
          <Move size={18} /> NAVIGATE
        </button>
        <button
          onClick={() => setMode('SHOOT')}
          className={`flex-1 flex items-center justify-center gap-2 py-3 rounded font-mono font-bold transition-all ${
            mode === 'SHOOT' 
            ? 'bg-neon-red text-black shadow-[0_0_10px_rgba(255,0,60,0.5)]' 
            : 'text-slate-400 hover:text-white'
          }`}
        >
          <Crosshair size={18} /> ENGAGE ({gameState.player.arrows})
        </button>
      </div>

      {/* Action Hex Grid */}
      <div className="grid grid-cols-3 gap-3">
        {connections.map((roomId) => (
          <button
            key={roomId}
            onClick={() => mode === 'MOVE' ? onMove(roomId) : onShoot(roomId)}
            className={`
                group relative h-24 border rounded-lg overflow-hidden flex flex-col items-center justify-center gap-1 transition-all active:scale-95
                ${mode === 'MOVE' 
                    ? 'border-neon-blue/40 hover:border-neon-blue hover:bg-neon-blue/10' 
                    : 'border-neon-red/40 hover:border-neon-red hover:bg-neon-red/10'
                }
            `}
          >
            <div className="absolute top-1 left-2 text-[10px] font-mono opacity-50 text-slate-400">SEC</div>
            <Hexagon size={32} strokeWidth={1.5} className={mode === 'MOVE' ? 'text-neon-blue' : 'text-neon-red'} />
            <span className="font-mono font-bold text-2xl z-10 text-white tracking-widest">
                {roomId}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default Controls;