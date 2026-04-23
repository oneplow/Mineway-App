import React, { useState } from 'react';
import {
  Server, Cpu, HardDrive, Users, Play, Square, Terminal,
  Trash2, MoreVertical, Gauge, Wifi, WifiOff, RefreshCw, ChevronRight, Settings
} from 'lucide-react';

export default function ServerCard({ server, onStart, onStop, onDelete, onManage, lang = 'th' }) {
  const t = {
    th: {
      localOnly: 'เชื่อมเครือข่ายภายใน',
      online: 'ออนไลน์',
      offline: 'ออฟไลน์',
      stop: 'ปิดเซิร์ฟเวอร์',
      starting: 'กำลังเริ่ม...',
      start: 'เริ่มเซิร์ฟเวอร์',
      manage: 'จัดการ',
      tunnel: 'เชื่อมต่อ Tunnel แล้ว'
    },
    en: {
      localOnly: 'Local Only',
      online: 'Online',
      offline: 'Offline',
      stop: 'Stop',
      starting: 'Starting...',
      start: 'Start Server',
      manage: 'Manage',
      tunnel: 'Tunnel Connected'
    }
  }[lang] || {};

  const isRunning = server.status === 'running';
  const isStarting = server.status === 'starting' || server.status === 'downloading';
  const [showMenu, setShowMenu] = useState(false);

  const tpsColor = server.tps >= 19 ? 'text-emerald-400' : server.tps >= 15 ? 'text-amber-400' : 'text-red-400';
  const ramPct = server.ramMb > 0 ? Math.round((server.ramUsedMb / server.ramMb) * 100) : 0;

  return (
    <div className={`relative glass-card rounded-2xl p-5 transition-all duration-500 hover:-translate-y-1 ${
      isRunning ? 'border-mw/30 shadow-[0_10px_30px_rgba(16,217,126,0.1)]' : 'hover:border-white/20 hover:shadow-2xl'
    }`}>
      
      {/* Top glowing bar if running */}
      {isRunning && (
        <div className="absolute top-0 left-10 right-10 h-[1px] bg-gradient-to-r from-transparent via-mw to-transparent shadow-[0_0_15px_rgba(16,217,126,1)]"></div>
      )}

      {/* Header */}
      <div className="flex justify-between items-start mb-4">
        <div className="flex flex-col min-w-0 flex-1 mr-2">
          <div className="flex items-center gap-2 min-w-0">
            <h3 className={`text-lg font-bold truncate max-w-[200px] ${isRunning ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}>
              {server.name}
            </h3>
            {/* Status Badge inline */}
            <div className={`px-2 py-0.5 rounded-full text-[8px] font-bold uppercase tracking-widest flex items-center gap-1 shrink-0 ${
              isRunning
                ? 'bg-mw/10 text-mw border border-mw/20'
                : isStarting
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                : 'bg-[var(--item-bg)] text-[var(--text-secondary)] border border-[var(--border-subtle)]'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${
                isRunning ? 'bg-mw animate-pulse shadow-[0_0_5px_rgba(16,217,126,0.8)]' : isStarting ? 'bg-amber-400 animate-pulse' : 'bg-gray-600'
              }`}></span>
              {isRunning ? t.online : isStarting ? t.starting : t.offline}
            </div>
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] font-medium mt-1 flex items-center gap-1.5 truncate">
            <span className="bg-[var(--item-bg)] px-1.5 py-0.5 rounded text-[10px] border border-[var(--border-subtle)]">{server.platform.charAt(0).toUpperCase() + server.platform.slice(1)} {server.version}</span>
            <span className="text-[var(--text-secondary)] opacity-70 font-mono text-[10px]">ID: {server.id.substring(0,6)}</span>
          </p>
        </div>

        {/* Kebab menu */}
        <div className="relative z-20 shrink-0">
          <button
            onClick={(e) => { e.stopPropagation(); setShowMenu(!showMenu); }}
            className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--item-bg)] transition-all border border-transparent hover:border-[var(--border-subtle)]"
          >
            <MoreVertical size={18} />
          </button>
          
          {showMenu && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowMenu(false)}></div>
              <div className="absolute right-0 top-full mt-2 bg-[var(--card-bg)] border border-[var(--border-subtle)] rounded-2xl shadow-2xl z-50 w-48 py-2 animate-fade-up">
                <div className="px-3 pb-2 mb-2 border-b border-[var(--border-subtle)]">
                   <p className="text-[10px] text-[var(--text-secondary)] uppercase font-bold tracking-widest">Options</p>
                </div>
                <button
                  onClick={() => { onManage(server); setShowMenu(false); }}
                  className="w-full text-left px-4 py-3 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--item-bg)] flex items-center justify-between group transition-colors"
                >
                  <span className="flex items-center gap-2"><Settings size={16} className="text-[var(--text-secondary)] group-hover:text-mw transition-colors" /> Manage Server</span>
                  <ChevronRight size={14} className="opacity-0 group-hover:opacity-100 transition-opacity text-[var(--text-secondary)]" />
                </button>
                <div className="h-px bg-[var(--border-subtle)] mx-3 my-1"></div>
                <button
                  onClick={() => { onDelete(server.id); setShowMenu(false); }}
                  className="w-full text-left px-4 py-3 text-sm font-medium text-red-500 hover:bg-red-500/10 flex items-center justify-between group transition-colors"
                >
                  <span className="flex items-center gap-2"><Trash2 size={16} className="text-red-400" /> Destroy Server</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Network Tag */}
      {isRunning && server.apiKey ? (
         <div className="flex items-center gap-1.5 px-3 py-2 bg-mw/5 border border-mw/15 rounded-lg mb-4 text-[11px] w-max">
            <div className="relative flex items-center justify-center">
               <Wifi size={12} className="text-mw relative z-10" />
               <div className="absolute inset-0 bg-mw blur-sm opacity-50 animate-pulse"></div>
            </div>
            <span className="text-mw font-bold tracking-wide">{t.tunnel}</span>
         </div>
      ) : isRunning ? (
         <div className="flex items-center gap-1.5 px-3 py-2 bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-lg mb-4 text-[11px] w-max">
            <WifiOff size={12} className="text-[var(--text-secondary)]" />
            <span className="text-[var(--text-secondary)] font-medium">{t.localOnly}</span>
         </div>
      ) : null}

      {/* Live stats (running only) */}
      {isRunning ? (
        <div className="grid grid-cols-4 gap-2 mb-4">
          <div className="bg-[var(--item-bg)] rounded-lg p-2.5 border border-[var(--border-subtle)]">
            <div className="text-[9px] text-[var(--text-secondary)] uppercase font-bold flex items-center gap-1 mb-1">
              <Cpu size={10} /> CPU
            </div>
            <div className="text-sm font-mono font-bold text-[var(--text-primary)]">{server.cpuPercent}<span className="text-[10px] text-[var(--text-secondary)]">%</span></div>
          </div>
          <div className="bg-[var(--item-bg)] rounded-lg p-2.5 border border-[var(--border-subtle)]">
            <div className="text-[9px] text-[var(--text-secondary)] uppercase font-bold flex items-center gap-1 mb-1">
              <HardDrive size={10} /> RAM
            </div>
            <div className="text-sm font-mono font-bold text-[var(--text-primary)]">{ramPct}<span className="text-[10px] text-[var(--text-secondary)]">%</span></div>
            <div className="w-full h-0.5 bg-white/10 rounded-full mt-1.5 overflow-hidden">
               <div className="h-full bg-mw" style={{ width: `${ramPct}%` }}></div>
            </div>
          </div>
          <div className="bg-[var(--item-bg)] rounded-lg p-2.5 border border-[var(--border-subtle)]">
            <div className="text-[9px] text-[var(--text-secondary)] uppercase font-bold flex items-center gap-1 mb-1">
              <Users size={10} /> Players
            </div>
            <div className="text-sm font-mono font-bold text-[var(--text-primary)]">{server.players}<span className="text-[10px] text-[var(--text-secondary)]">/{server.maxPlayers}</span></div>
          </div>
          <div className="bg-[var(--item-bg)] rounded-lg p-2.5 border border-[var(--border-subtle)]">
            <div className="text-[9px] text-[var(--text-secondary)] uppercase font-bold flex items-center gap-1 mb-1">
              <Gauge size={10} /> TPS
            </div>
            <div className={`text-sm font-mono font-bold ${tpsColor}`}>{server.tps}</div>
          </div>
        </div>
      ) : (
         <div className="flex items-center justify-center p-4 bg-[var(--item-bg)] border border-[var(--border-subtle)] border-dashed rounded-lg mb-4">
            <span className="text-xs text-[var(--text-secondary)] font-medium">Server is currently asleep</span>
         </div>
      )}

      {/* Action buttons */}
      <div className="flex gap-2">
        {isRunning ? (
          <>
            <button
              onClick={() => onStop(server.id)}
              className="flex-1 btn-danger !py-2.5 !text-xs"
            >
              <Square size={14} fill="currentColor" /> {t.stop === 'เริ่มใหม่' ? 'ปิดเซิร์ฟ' : t.stop}
            </button>
            <button
              onClick={() => onManage(server)}
              className="px-4 btn-ghost !py-2.5 !text-xs"
            >
              <Settings size={14} /> {t.manage}
            </button>
          </>
        ) : (
          <button
            onClick={() => onStart(server.id)}
            disabled={isStarting}
            className="w-full btn-primary !text-xs !py-3"
          >
            {isStarting ? (
              <><RefreshCw size={16} className="animate-spin" /> {t.starting}</>
            ) : (
              <><Play size={16} fill="currentColor" /> {t.start}</>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
