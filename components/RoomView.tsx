import React from 'react';
import { GameState, HazardType } from '../types';
import { Wind, Ghost, AlertTriangle, Droplets, Biohazard, Zap, Box } from 'lucide-react';

interface RoomViewProps {
  gameState: GameState;
}

const RoomView: React.FC<RoomViewProps> = ({ gameState }) => {
  const { player, rooms } = gameState;
  const currentRoom = rooms[player.currentRoom];

  // Sense hazards
  const sensors = {
      bats: false,
      pit: false,
      wumpus: false,
      gas: false,
      sludge: false,
      swarm: false
  };

  currentRoom.connections.forEach(connId => {
    const r = rooms[connId];
    if (r.hazard === HazardType.BAT) sensors.bats = true;
    if (r.hazard === HazardType.PIT) sensors.pit = true;
    if (r.hazard === HazardType.WUMPUS) sensors.wumpus = true;
    if (r.hazard === HazardType.GAS) sensors.gas = true;
    if (r.hazard === HazardType.SLUDGE) sensors.sludge = true;
    if (r.hazard === HazardType.SWARM) sensors.swarm = true;
  });

  return (
    <div className="relative w-full h-72 bg-black border-2 border-slate-800 rounded-lg overflow-hidden flex flex-col items-center justify-center p-4 shadow-[inset_0_0_50px_rgba(0,0,0,0.8)]">
      
      {/* Dynamic Background based on current hazard status or status effects */}
      {player.statusEffects.includes("GAS") && <div className="absolute inset-0 bg-green-500/10 animate-pulse pointer-events-none" />}
      {player.statusEffects.includes("JAMMED") && <div className="absolute inset-0 bg-white/5 pointer-events-none backdrop-brightness-150" style={{backgroundImage: 'url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPgo8cmVjdCB3aWR0aD0iNCIgaGVpZ2h0PSI0IiBmaWxsPSIjZmZmIiBmaWxsLW9wYWNpdHk9IjAuMDUiLz4KPC9zdmc+")'}} />}

      {/* Grid Lines */}
      <div className="absolute inset-0 opacity-20 pointer-events-none" 
           style={{ 
               backgroundImage: `linear-gradient(#00f3ff 1px, transparent 1px), linear-gradient(90deg, #00f3ff 1px, transparent 1px)`, 
               backgroundSize: '40px 40px',
               transform: 'perspective(500px) rotateX(60deg) translateY(-100px) scale(2)'
           }}>
      </div>
      
      {/* Central HUD Element */}
      <div className="z-10 flex flex-col items-center">
          <div className="text-6xl font-black text-slate-800/80 font-mono tracking-tighter">
            SEC-{player.currentRoom.toString().padStart(2, '0')}
          </div>
      </div>

      {/* Loot Indicator - Briefly shown when loot was collected in this turn */}
      {gameState.logs[0]?.message.includes('supply cache') && (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center text-neon-green animate-bounce">
              <Box size={48} />
              <span className="font-bold tracking-widest bg-black/50 px-2">SUPPLIES ACQUIRED</span>
          </div>
      )}

      {/* Sensor Strip */}
      <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black via-black/80 to-transparent flex justify-center gap-6">
            <Sensor active={sensors.wumpus} icon={<AlertTriangle size={24} />} color="text-neon-red" glow="shadow-[0_0_15px_#ff003c]" label="BIO" />
            <Sensor active={sensors.pit} icon={<Wind size={24} />} color="text-neon-blue" glow="shadow-[0_0_15px_#00f3ff]" label="WIND" />
            <Sensor active={sensors.bats} icon={<Ghost size={24} />} color="text-purple-400" glow="shadow-[0_0_15px_purple]" label="SONAR" />
            <Sensor active={sensors.gas} icon={<Biohazard size={24} />} color="text-green-500" glow="shadow-[0_0_15px_#00ff00]" label="TOXIN" />
            <Sensor active={sensors.sludge} icon={<Droplets size={24} />} color="text-yellow-500" glow="shadow-[0_0_15px_yellow]" label="SLUDGE" />
            <Sensor active={sensors.swarm} icon={<Zap size={24} />} color="text-white" glow="shadow-[0_0_15px_white]" label="EMF" />
      </div>

      {/* Status Effect Overlays (Top Right) */}
      <div className="absolute top-4 right-4 flex flex-col gap-2 items-end">
          {player.statusEffects.map(effect => (
              <div key={effect} className="px-2 py-1 bg-red-500/20 border border-red-500 text-red-500 text-xs font-bold animate-pulse">
                  WARNING: {effect}
              </div>
          ))}
      </div>

    </div>
  );
};

const Sensor: React.FC<{ active: boolean; icon: React.ReactNode; label: string; color: string; glow: string }> = ({ active, icon, label, color, glow }) => (
    <div className={`flex flex-col items-center transition-all duration-300 ${active ? 'opacity-100 scale-110' : 'opacity-20 scale-100 grayscale'}`}>
        <div className={`p-2 rounded-full border border-current ${color} ${active ? glow : ''} ${active ? 'animate-bounce' : ''}`}>
            {icon}
        </div>
        <span className="text-[8px] font-mono mt-1 text-slate-500">{label}</span>
    </div>
);

export default RoomView;