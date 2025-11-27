
import React, { useEffect, useRef } from 'react';
import { LogEntry } from '../types';

interface GameLogProps {
  logs: LogEntry[];
}

const GameLog: React.FC<GameLogProps> = ({ logs }) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Auto-scroll to bottom when new logs arrive
    if (bottomRef.current) {
        bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs]);

  return (
    <div className="h-48 md:h-full overflow-hidden flex flex-col bg-black/60 border border-slate-800 rounded-lg p-2 font-mono text-sm relative">
      <div className="absolute top-0 left-0 right-0 bg-slate-900/90 text-slate-400 text-xs px-2 py-1 uppercase tracking-wider border-b border-slate-800 z-10">
        Mission Log
      </div>
      <div className="flex-1 overflow-y-auto mt-6 space-y-2 pr-2 custom-scrollbar flex flex-col-reverse">
        {/* Helper div to track bottom */}
        <div ref={bottomRef} />
        {logs.map((log) => (
          <div key={log.id} className={`border-l-2 pl-2 py-1 animate-in slide-in-from-left-2 fade-in duration-300 shrink-0 ${
            log.type === 'danger' ? 'border-neon-red text-neon-red bg-neon-red/5' :
            log.type === 'warning' ? 'border-neon-yellow text-neon-yellow bg-neon-yellow/5' :
            log.type === 'success' ? 'border-neon-green text-neon-green bg-neon-green/5' :
            'border-neon-blue text-slate-300'
          }`}>
            <span className="opacity-50 text-[10px] mr-2">[{new Date(log.timestamp).toLocaleTimeString([], {hour12: false, hour: "2-digit", minute:"2-digit", second:"2-digit"})}]</span>
            <span>{log.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default GameLog;
