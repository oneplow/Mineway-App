import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { invoke } from '../lib/tauriCmd';
import { listen } from '@tauri-apps/api/event';
import {
  ChevronLeft, Terminal, FolderOpen, Settings as SettingsIcon,
  Cpu, HardDrive, Users, Gauge, Play, Square, RefreshCw, Send,
  ChevronDown, Shield, Save, RefreshCcw, Layers, AlertTriangle, XCircle, Trash2,
  Server, Globe
} from 'lucide-react';
import { open as openDialog } from '@tauri-apps/plugin-dialog';
import ConsoleView from './ConsoleView';
import FileManagerView from './FileManagerView';
import YAML from 'yaml';
import { useModal } from './ModalProvider';

function CustomSelect({ value, onChange, options }) {
  const [open, setOpen] = useState(false);
  const ref = useRef();

  useEffect(() => {
    const handleClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const selectedOption = options.find(o => String(o.value) === String(value)) || options[0];

  return (
    <div className={`relative w-full ${open ? 'z-50' : 'z-10'}`} ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[var(--text-primary)] outline-none focus:border-mw transition-all flex items-center justify-between font-bold"
      >
        <span>{selectedOption ? selectedOption.label : value}</span>
        <ChevronDown size={16} className={`text-[var(--text-secondary)] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute top-full left-0 w-full mt-2 bg-[var(--card-bg)] border border-[var(--border-subtle)] rounded-xl overflow-hidden z-[100] shadow-2xl animate-fade-up">
          {options.map(opt => (
            <button
              key={opt.value}
              type="button"
              className={`w-full text-left px-4 py-3 text-sm font-bold transition-colors ${String(value) === String(opt.value) ? 'bg-mw/10 text-mw' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 dark:hover:bg-white/5'}`}
              onClick={() => { onChange(opt.value); setOpen(false); }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const MANAGE_TABS = [
  { id: 'console', labelKey: 'console', icon: Terminal },
  { id: 'files', labelKey: 'files', icon: FolderOpen },
  { id: 'settings', labelKey: 'settingsTab', icon: SettingsIcon },
];

export default function ManageServerView({ server, onBack, onStart, onStop, onDelete, onRefresh, lang = 'th', getServerLogs, appendServerLog }) {
  const t = {
    th: {
      back: 'กลับไปแดชบอร์ด',
      stop: 'หยุดเซิร์ฟ',
      starting: 'กำลังเริ่ม...',
      start: 'เปิดเซิร์ฟ',
      settingsHead: 'ตั้งค่าเซิร์ฟเวอร์',
      general: 'การตั้งค่าหลัก',
      serverName: 'ชื่อเซิร์ฟเวอร์ (MOTD)',
      port: 'พอร์ต',
      gameMode: 'โหมดเกม',
      difficulty: 'ระดับความยาก',
      maxPlayers: 'ผู้เล่นสูงสุด',
      viewDist: 'ระยะมองเห็น',
      security: 'การตั้งค่าความปลอดภัย',
      onlineMode: 'โหมดออนไลน์',
      pvp: 'ระบบต่อสู้ (PvP)',
      spawnProt: 'ระยะป้องกันจุดเกิด (บล็อก)',
      whitelist: 'ระบบคัดกรอง (Whitelist)',
      resources: 'ทรัพยากรระบบ',
      ramSelect: 'กำหนดหน่วยความจำ (RAM)',
      save: 'บันทึกการตั้งค่า',
      reload: 'โหลดใหม่',
      online: 'ออนไลน์',
      offline: 'ออฟไลน์',
      console: 'คอนโซล',
      files: 'จัดการไฟล์',
      settingsTab: 'ตั้งค่า',
      localPath: 'ตำแหน่งจัดเก็บเซิร์ฟเวอร์',
      change: 'เปลี่ยนที่อยู่',
      forceStop: 'บังคับหยุด',
      kill: 'ปิดฉุกเฉิน',
      delete: 'ลบเซิร์ฟ'
    },
    en: {
      back: 'Back to Dashboard',
      stop: 'Stop Server',
      starting: 'Starting...',
      start: 'Start Server',
      settingsHead: 'Server Settings',
      general: 'General Settings',
      serverName: 'Server Name (MOTD)',
      port: 'Port',
      gameMode: 'Game Mode',
      difficulty: 'Difficulty',
      maxPlayers: 'Max Players',
      viewDist: 'View Distance',
      security: 'Security Settings',
      onlineMode: 'Online Mode',
      pvp: 'PvP Combat',
      spawnProt: 'Spawn Protection (Blocks)',
      whitelist: 'Whitelist',
      resources: 'System Resources',
      ramSelect: 'Memory (RAM) Allocation',
      save: 'Save Changes',
      reload: 'Reload',
      online: 'Online',
      offline: 'Offline',
      console: 'Console',
      files: 'File Manager',
      settingsTab: 'Settings',
      localPath: 'Local Server Path',
      change: 'Change',
      forceStop: 'Force Stop',
      kill: 'Kill Server',
      delete: 'Delete'
    }
  }[lang] || {};

  const { showAlert, showConfirm } = useModal();
  const [activeTab, setActiveTab] = useState('console');
  const [localServer, setLocalServer] = useState({
    port: 25565, gameMode: 'Survival', difficulty: 'Peaceful', viewDistance: 10, onlineMode: true, pvp: true, spawnProtection: 16, whitelist: false, javaPath: '', ...server
  });
  
  const [showJavaModal, setShowJavaModal] = useState(false);
  const [javaOptions, setJavaOptions] = useState([]);
  const [selectedJava, setSelectedJava] = useState('');
  const [liveMetrics, setLiveMetrics] = useState({ cpuPercent: 0, ramUsedMb: 0, players: 0, tps: 0 });

  // Real-time metrics polling
  useEffect(() => {
    if (server.status !== 'running') {
      setLiveMetrics({ cpuPercent: 0, ramUsedMb: 0, players: 0, tps: 0 });
      return;
    }
    const fetchMetrics = async () => {
      try {
        const m = await invoke('get_server_metrics', { id: server.id });
        setLiveMetrics(m);
      } catch (e) { /* ignore */ }
    };
    fetchMetrics();
    const interval = setInterval(fetchMetrics, 2000);
    return () => clearInterval(interval);
  }, [server.id, server.status]);

  // Load server.properties when component mounts
  useEffect(() => {
    (async () => {
      try {
        const props = await invoke('read_server_properties', { id: server.id });
        if (props && Object.keys(props).length > 0) {
          setLocalServer(prev => ({
            ...prev,
            name: props['motd'] || prev.name || server.name,
            port: parseInt(props['server-port']) || prev.port || 25565,
            gameMode: props['gamemode'] || prev.gameMode || 'Survival',
            difficulty: props['difficulty'] || prev.difficulty || 'Peaceful',
            maxPlayers: parseInt(props['max-players']) || prev.maxPlayers || 20,
            viewDistance: parseInt(props['view-distance']) || prev.viewDistance || 10,
            onlineMode: (props['online-mode'] || 'true').toLowerCase() === 'true',
            pvp: (props['pvp'] || 'true').toLowerCase() === 'true',
            spawnProtection: parseInt(props['spawn-protection']) || prev.spawnProtection || 16,
            whitelist: (props['white-list'] || 'false').toLowerCase() === 'true',
          }));
        }
      } catch (err) {
        // server.properties might not exist yet, that's ok
        console.warn('Could not read server.properties:', err);
      }
    })();
  }, [server.id]);

  const handleStart = async () => {
    try {
      await onStart(server.id);
    } catch (e) {
      const errorStr = (e?.message || e?.toString?.() || String(e)).toString();
      if (errorStr.includes("REQUIRE_JAVA")) {
         try {
           const javas = await invoke('find_system_javas');
           setJavaOptions(javas);
           if (javas.length > 0) setSelectedJava(javas[0].path);
           setShowJavaModal(true);
         } catch(err) {
           showAlert('Error', 'Failed to scan for Java: ' + err);
         }
      } else {
         showAlert('Start Error', errorStr);
      }
    }
  };

  const handleJavaConfirm = async () => {
    try {
      await invoke('update_server', { 
        id: server.id, 
        name: '', 
        ramMb: 0, 
        serverDir: '', 
        javaPath: selectedJava 
      });
      setShowJavaModal(false);
      onRefresh();
      // Retry start
      setTimeout(() => onStart(server.id), 500);
    } catch (e) {
      showAlert('Error', 'Failed to save Java settings: ' + e);
    }
  };

  const isRunning = server.status === 'running';
  const isStarting = server.status === 'starting' || server.status === 'downloading';
  const tpsColor = server.tps >= 19 ? 'text-emerald-400' : server.tps >= 15 ? 'text-amber-400' : 'text-red-400';
  const ramPct = server.ramMb > 0 ? Math.round((server.ramUsedMb / server.ramMb) * 100) : 0;

  return (
    <>
      {showJavaModal && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in p-4">
          <div className="bg-[var(--card-bg)] border border-[var(--border-subtle)] w-full max-w-md rounded-[24px] shadow-2xl animate-fade-up overflow-hidden">
            <div className="p-4 sm:p-6 border-b border-[var(--border-subtle)] bg-white/5">
              <h3 className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)]">Select Java Runtime</h3>
              <p className="text-[var(--text-secondary)] text-xs sm:text-sm mt-1">
                Your server requires Java to run. We detected the following versions installed on your system.
                <br/><span className="text-emerald-400 font-bold">Recommended: Match Java version with your Minecraft version.</span>
              </p>
            </div>
            <div className="p-3 sm:p-4 overflow-y-auto space-y-2 flex-1">
              {javaOptions.length > 0 ? (
                javaOptions.map((java, idx) => {
                  
                  // Simple matcher for recommendation
                  let recommendedPrefix = '1.8';
                  const verStr = server?.version || '';
                  if (verStr.startsWith('1.20.5') || verStr.startsWith('1.20.6') || verStr.startsWith('1.21')) {
                    recommendedPrefix = '21';
                  } else if (verStr.startsWith('1.18') || verStr.startsWith('1.19') || verStr.startsWith('1.20')) {
                    recommendedPrefix = '17';
                  } else if (verStr.startsWith('1.17')) {
                    recommendedPrefix = '16';
                  } else if (verStr.startsWith('1.16') || verStr.startsWith('1.15') || verStr.startsWith('1.14') || verStr.startsWith('1.13')) {
                    recommendedPrefix = '11';
                  }

                  const isRecommended = java.version.startsWith(recommendedPrefix) || java.version.startsWith(`1.${recommendedPrefix}`);
                  
                  return (
                    <div 
                      key={idx} 
                      onClick={() => setSelectedJava(java.path)}
                      className={`p-3 sm:p-4 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${selectedJava === java.path ? 'border-[#8b5cf6] bg-[#8b5cf6]/10' : 'border-[var(--border-subtle)] bg-[var(--item-bg)] hover:border-white/20'}`}
                    >
                      <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                        <div className={`w-4 h-4 rounded-full border-2 shrink-0 ${selectedJava === java.path ? 'border-[#8b5cf6] bg-[#8b5cf6]' : 'border-[var(--text-secondary)]'}`} />
                        <div className="min-w-0">
                          <div className="font-bold text-[var(--text-primary)] flex items-center gap-2 text-sm sm:text-base">
                             {java.version}
                             {isRecommended && <span className="bg-emerald-500/20 text-emerald-400 text-[10px] px-1.5 py-0.5 rounded-md uppercase tracking-wider font-extrabold shrink-0">Recommended</span>}
                          </div>
                          <div className="text-[10px] sm:text-xs text-[var(--text-secondary)] font-mono opacity-60 truncate max-w-[200px] sm:max-w-[300px] md:max-w-[400px]" title={java.path}>{java.path}</div>
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-6 text-[var(--text-secondary)] px-2">
                  <p className="text-sm sm:text-base font-bold">No Java installations detected.</p>
                  <a href="https://adoptium.net/" target="_blank" rel="noreferrer" className="text-blue-400 mt-2 block underline text-xs sm:text-sm">Download Java (Adoptium)</a>
                </div>
              )}
            </div>
            <div className="p-3 sm:p-4 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row justify-end gap-2 sm:gap-3 bg-black/20">
              <button 
                onClick={() => setShowJavaModal(false)}
                className="px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl font-bold text-[var(--text-primary)] hover:bg-white/10 transition-all border border-transparent text-sm sm:text-base"
              >
                Cancel
              </button>
              <button 
                onClick={handleJavaConfirm}
                disabled={!selectedJava}
                className="px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl font-bold bg-[#8b5cf6] hover:bg-[#7c3aed] text-white transition-all shadow-lg disabled:opacity-50 text-sm sm:text-base"
              >
                Use Selected Java
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
      <div className="w-full flex flex-col pb-10">
      {/* ── Top Action Header ── */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-3xl font-extrabold text-[var(--text-primary)] flex items-center gap-3">
            <Server size={28} className="text-[var(--text-secondary)]" />
            {server.name}
          </h2>
          <div className="text-[var(--text-secondary)] text-sm mt-1">
            Created {new Date(server.created_at).toLocaleDateString()} - 
            <span className="ml-1 opacity-60">Status: {server.status}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isRunning ? (
            <div className="flex gap-2">
              <button onClick={() => onStop(server.id)} className="px-5 py-2.5 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/20 rounded-xl text-sm font-bold flex items-center gap-2 transition-all">
                <Square size={16} fill="currentColor" /> Stop
              </button>
              <button
                onClick={() => {
                  showConfirm('Restart', 'Restart the server?', {
                    confirmStyle: 'primary',
                    onConfirm: async () => {
                      await invoke('stop_server', { id: server.id });
                      setTimeout(() => onStart(server.id), 2000);
                    }
                  });
                }}
                className="px-5 py-2.5 bg-white/5 hover:bg-white/10 text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-xl text-sm font-bold flex items-center gap-2 transition-all"
              >
                <RefreshCw size={16} /> Restart
              </button>
            </div>
          ) : (
            <button
              onClick={handleStart}
              disabled={isStarting} 
              className="px-5 py-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 rounded-xl text-sm font-bold flex items-center gap-2 transition-all"
            >
              {isStarting ? <RefreshCw size={16} className="animate-spin" /> : <Play size={16} fill="currentColor" />} {isStarting ? t.starting : t.start}
            </button>
          )}

          <div className="w-px h-6 bg-white/10 mx-2" />

          <button
            onClick={() => {
              showConfirm('Delete Server', 'Are you sure you want to delete this server?', {
                confirmStyle: 'danger',
                onConfirm: async () => { if (onDelete) await onDelete(server.id); }
              });
            }}
            className="px-4 py-2.5 bg-transparent hover:bg-red-500/10 text-[var(--text-secondary)] hover:text-red-500 rounded-xl text-sm font-bold flex items-center gap-2 transition-all"
          >
            <Trash2 size={16} /> Delete Server
          </button>
        </div>
      </div>

      {/* ── 4 Top Info Cards ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        
        {/* Status Card */}
        <div className="bento-cell bg-[var(--card-bg)] flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div>
              <div className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Server Status</div>
              <div className="text-xs text-[var(--text-secondary)] opacity-60 mt-0.5">Live monitoring</div>
            </div>
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--app-bg)] border border-[var(--border-subtle)] ${isRunning ? 'text-emerald-400' : 'text-gray-500'}`}>
              <Shield size={16} />
            </div>
          </div>
          <div className="mt-6 flex flex-col items-center justify-center">
            {isRunning ? (
              <>
                <div className="flex gap-1 items-end h-8 mb-4 opacity-80">
                  <span className="w-1.5 h-3 bg-emerald-500 rounded-sm animate-pulse" style={{ animationDelay: '0ms' }} />
                  <span className="w-1.5 h-5 bg-emerald-500 rounded-sm animate-pulse" style={{ animationDelay: '150ms' }} />
                  <span className="w-1.5 h-8 bg-emerald-500 rounded-sm animate-pulse" style={{ animationDelay: '300ms' }} />
                  <span className="w-1.5 h-4 bg-emerald-500 rounded-sm animate-pulse" style={{ animationDelay: '450ms' }} />
                  <span className="w-1.5 h-6 bg-emerald-500 rounded-sm animate-pulse" style={{ animationDelay: '600ms' }} />
                </div>
                <div className="text-emerald-400 font-extrabold text-lg tracking-wider">RUNNING</div>
                <div className="text-[10px] text-[var(--text-secondary)]">Server healthy and responding</div>
              </>
            ) : (
               <>
                <div className="h-8 mb-4 flex items-center opacity-40"><Square size={24} className="text-gray-500" /></div>
                <div className="text-gray-500 font-extrabold text-lg tracking-wider">OFFLINE</div>
                <div className="text-[10px] text-[var(--text-secondary)]">Server is currently stopped</div>
               </>
            )}
          </div>
        </div>

        {/* Connection Card */}
        <div className="bento-cell bg-[var(--card-bg)] flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <div>
              <div className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Connection</div>
              <div className="text-xs text-[var(--text-secondary)] opacity-60 mt-0.5">
                {server.apiKey ? 'Mineway Tunnel Address' : 'Local Network Only'}
              </div>
            </div>
            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--app-bg)] border border-[var(--border-subtle)] text-[#3b82f6]">
              <Globe size={16} />
            </div>
          </div>
          <div className="mt-6">
            <div 
              className="bg-[var(--app-bg)] border border-[var(--border-subtle)] rounded-xl py-3 px-4 flex items-center justify-between cursor-pointer hover:border-[#3b82f6]/50 transition-colors group"
              onClick={() => {
                const address = server.apiKey 
                  ? `${server.id.substring(0, 8)}.mcraft.io` 
                  : `localhost:${localServer.port || 25565}`;
                navigator.clipboard.writeText(address);
                showAlert('Copied', 'Server address copied to clipboard');
              }}
            >
              <div>
                 <div className="font-bold text-[var(--text-primary)] group-hover:text-[#3b82f6] transition-colors font-sans">
                   {server.apiKey 
                     ? `${server.id.substring(0, 8)}.mcraft.io` 
                     : `localhost:${localServer.port || 25565}`}
                 </div>
                 <div className="text-[10px] text-[var(--text-secondary)]">
                   {server.apiKey ? 'Click to copy tunnel address' : 'Click to copy local address'}
                 </div>
              </div>
              <Layers size={14} className="text-[var(--text-secondary)] group-hover:text-[#3b82f6] transition-colors" />
            </div>
            {!server.apiKey && isRunning && (
              <div className="mt-3 p-2 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                <div className="text-[10px] text-amber-400 font-medium">
                  Connect Mineway Tunnel for public access
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Server Info Card */}
        <div className="bento-cell bg-[var(--card-bg)] flex flex-col justify-between">
          <div className="flex justify-between items-start mb-4">
            <div>
              <div className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Server Info</div>
              <div className="text-xs text-[var(--text-secondary)] opacity-60 mt-0.5">Details & versions</div>
            </div>
            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--app-bg)] border border-[var(--border-subtle)] text-[#8b5cf6]">
              <SettingsIcon size={16} />
            </div>
          </div>
          <div className="space-y-2 mt-auto">
            <div className="flex justify-between items-center text-[11px]">
              <span className="text-[var(--text-secondary)] font-medium">Minecraft</span>
              <span className="text-[#8b5cf6] font-bold">{server.version}</span>
            </div>
            <div className="flex justify-between items-center text-[11px]">
              <span className="text-[var(--text-secondary)] font-medium">Java</span>
              <span className="text-[var(--text-primary)] font-bold max-w-[100px] truncate" title={server.java_path}>{server.java_path ? server.java_path.split('\\').pop() : 'Not Set'}</span>
            </div>
            <div className="flex justify-between items-center text-[11px]">
              <span className="text-[var(--text-secondary)] font-medium">Mod Loader</span>
              <span className="text-orange-400 font-bold bg-orange-400/10 px-2 rounded-md">{server.platform}</span>
            </div>
            <div className="flex justify-between items-center text-[11px]">
              <span className="text-[var(--text-secondary)] font-medium">Server ID</span>
              <span className="text-[var(--text-secondary)] font-mono">{server.id.substring(0, 8)}...</span>
            </div>
          </div>
        </div>

        {/* Performance Card */}
        <div className="bento-cell bg-[var(--card-bg)] flex flex-col justify-between">
          <div className="flex justify-between items-start mb-4">
            <div>
              <div className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Performance</div>
              <div className="text-xs text-[var(--text-secondary)] opacity-60 mt-0.5">Resources & metrics</div>
            </div>
            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--app-bg)] border border-[var(--border-subtle)] text-orange-500">
              <Cpu size={16} />
            </div>
          </div>
          <div className="space-y-3 mt-auto">
            <div>
               <div className="flex justify-between text-[10px] mb-1">
                 <span className="text-[var(--text-secondary)] font-bold">MEMORY</span>
                 <span className="text-orange-500 font-bold">{((liveMetrics.ram_used_mb ?? server.ramUsedMb ?? 0) / 1024).toFixed(2)} / {(server.ramMb / 1024).toFixed(1)} GB</span>
               </div>
               <div className="w-full h-1.5 bg-[var(--app-bg)] rounded-full overflow-hidden border border-[var(--border-subtle)]">
                 <div className="h-full bg-orange-500" style={{ width: `${Math.min(100, ((liveMetrics.ram_used_mb ?? server.ramUsedMb ?? 0) / server.ramMb) * 100)}%` }} />
               </div>
            </div>
            <div>
               <div className="flex justify-between text-[10px] mb-1">
                 <span className="text-[var(--text-secondary)] font-bold">CPU</span>
                 <span className="text-[#3b82f6] font-bold">{liveMetrics.cpu_percent ?? server.cpuPercent ?? 0}%</span>
               </div>
               <div className="w-full h-1.5 bg-[var(--app-bg)] rounded-full overflow-hidden border border-[var(--border-subtle)]">
                 <div className="h-full bg-[#3b82f6]" style={{ width: `${liveMetrics.cpu_percent ?? server.cpuPercent ?? 0}%` }} />
               </div>
            </div>
            <div className="flex justify-between text-[10px] pt-1">
               <span className="text-[var(--text-secondary)] font-bold">PLAYERS</span>
               <span className="text-[#10D97E] font-bold">{liveMetrics.players ?? server.players ?? 0} / {server.maxPlayers}</span>
            </div>
            <div className="flex justify-between text-[10px]">
               <span className="text-[var(--text-secondary)] font-bold">TPS</span>
               <span className={`font-bold ${tpsColor}`}>{(liveMetrics.tps ?? server.tps ?? 0).toFixed ? (liveMetrics.tps ?? server.tps ?? 0).toFixed(1) : (liveMetrics.tps ?? server.tps ?? 0)}</span>
            </div>
          </div>
        </div>

      </div>

      {/* ── Tabs Navigation ── */}
      <div className="flex bg-[var(--card-bg)] border border-[var(--border-subtle)] rounded-xl p-1 mb-6">
        {MANAGE_TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
              activeTab === tab.id ? 'bg-[var(--item-bg)] text-[var(--text-primary)] shadow-sm' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t[tab.labelKey] || tab.labelKey}
          </button>
        ))}
      </div>

      {/* ── Main Content Pane ── */}
      <div className="w-full bg-[var(--card-bg)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden relative shadow-lg min-h-[400px]">
          {activeTab === 'console' && (
            <div className="w-full relative h-[400px]">
              {/* Note: I reused ConsoleView here, but since ConsoleView is a floating modal right now, we need to embed it. 
                  We will just wrap it so it fills the parent, or copy its code. For now, let's embed ConsoleView normally.
                  Because ConsoleView gives itself `fixed inset-0`, we might need to modify ConsoleView to not be fixed, 
                  or just replicate it here. Actually, it's better to modify ConsoleView to accept a prop `isEmbedded`. */}
              <EmbeddedConsoleView 
                server={server} 
                getServerLogs={getServerLogs}
                appendServerLog={appendServerLog}
              />
            </div>
          )}
          {activeTab === 'files' && (
            <div className="flex-1 w-full relative text-[var(--text-primary)] p-4 sm:p-6 lg:p-8 overflow-hidden z-20">
              <FileManagerView server={server} />
            </div>
          )}
          {activeTab === 'settings' && (
            <div className="flex-1 p-8 overflow-y-auto w-full [&::-webkit-scrollbar]:w-2">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-2xl font-extrabold text-[var(--text-primary)]">{t.settingsHead}</h3>
              </div>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 w-full">

                {/* Main Settings Card */}
                <div className="glass-card rounded-[20px] p-6 border border-[var(--border-subtle)] space-y-5 h-fit relative z-30">
                  <div className="flex items-center gap-2 text-[var(--text-primary)] font-bold text-lg mb-4">
                    <SettingsIcon className="text-emerald-400" size={20} /> {t.general}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-1.5 md:col-span-2">
                      <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">{t.localPath}</label>
                      <div className="flex gap-3 w-full">
                        <input
                          type="text"
                          readOnly
                          value={localServer.path || `C:\\Users\\Admin\\Documents\\MinewayServers\\${server.id?.substring(0, 8)}`}
                          className="flex-1 bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[var(--text-primary)] outline-none font-mono text-sm opacity-80 transition-all hover:opacity-100"
                        />
                        <button
                          onClick={async () => {
                            try {
                              const selected = await openDialog({
                                directory: true,
                                multiple: false,
                                title: "เลือกแฟ้มเซิร์ฟเวอร์ Minecraft ของคุณ"
                              });
                              if (selected) {
                                setLocalServer(prev => ({ ...prev, path: selected }));
                              }
                            } catch (error) {
                              console.error(error);
                              alert("ฟังก์ชั่นเลือกโฟลเดอร์รันได้เฉพาะตอนทดสอบใน Tauri (โปรแกรม Desktop) นะครับ หากเปิดในเบราว์เซอร์ปกติจะไม่ทำงานครับ");
                            }
                          }}
                          className="px-6 py-3 bg-[var(--item-bg)] hover:bg-[var(--glass-bg)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-white/20 rounded-xl font-bold transition-all text-sm shrink-0 whitespace-nowrap shadow-sm hover:shadow-md"
                        >
                          <FolderOpen size={16} className="inline-block mr-2" />
                          {t.change}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5 md:col-span-2">
                      <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">{t.serverName}</label>
                      <input
                        type="text"
                        value={localServer.name}
                        onChange={e => setLocalServer(prev => ({ ...prev, name: e.target.value }))}
                        className="w-full bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[var(--text-primary)] outline-none focus:border-mw focus:shadow-[0_0_10px_rgba(16,217,126,0.15)] transition-all"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">{t.port}</label>
                      <input
                        type="number"
                        value={localServer.port}
                        onChange={e => setLocalServer(prev => ({ ...prev, port: parseInt(e.target.value) || 25565 }))}
                        className="w-full bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[var(--text-primary)] outline-none focus:border-mw transition-all font-mono"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">{t.gameMode}</label>
                      <CustomSelect
                        value={localServer.gameMode}
                        onChange={val => setLocalServer(prev => ({ ...prev, gameMode: val }))}
                        options={[
                          { value: 'Survival', label: 'Survival' },
                          { value: 'Creative', label: 'Creative' },
                          { value: 'Adventure', label: 'Adventure' },
                          { value: 'Spectator', label: 'Spectator' }
                        ]}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">{t.difficulty}</label>
                      <CustomSelect
                        value={localServer.difficulty}
                        onChange={val => setLocalServer(prev => ({ ...prev, difficulty: val }))}
                        options={[
                          { value: 'Peaceful', label: 'Peaceful' },
                          { value: 'Easy', label: 'Easy' },
                          { value: 'Normal', label: 'Normal' },
                          { value: 'Hard', label: 'Hard' }
                        ]}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">{t.maxPlayers}</label>
                      <input
                        type="number"
                        value={localServer.maxPlayers}
                        onChange={e => setLocalServer(prev => ({ ...prev, maxPlayers: Math.max(1, parseInt(e.target.value) || 1) }))}
                        className="w-full bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[var(--text-primary)] outline-none focus:border-mw transition-all font-mono"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">{t.viewDist}</label>
                      <input
                        type="number"
                        value={localServer.viewDistance}
                        onChange={e => setLocalServer(prev => ({ ...prev, viewDistance: Math.max(2, parseInt(e.target.value) || 10) }))}
                        className="w-full bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[var(--text-primary)] outline-none focus:border-mw transition-all font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  {/* Security Settings Card */}
                  <div className="glass-card rounded-[20px] p-6 border border-[var(--border-subtle)] space-y-5 h-fit relative z-20">
                    <div className="flex items-center gap-2 text-[var(--text-primary)] font-bold text-lg mb-4">
                      <Shield className="text-cyan-400" size={20} /> {t.security}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">{t.onlineMode}</label>
                        <CustomSelect
                          value={localServer.onlineMode ? 'true' : 'false'}
                          onChange={val => setLocalServer(prev => ({ ...prev, onlineMode: val === 'true' }))}
                          options={[
                            { value: 'true', label: 'เปิด (แนะนำ)' },
                            { value: 'false', label: 'ปิด (เถื่อนเข้าได้)' }
                          ]}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">{t.pvp}</label>
                        <CustomSelect
                          value={localServer.pvp ? 'true' : 'false'}
                          onChange={val => setLocalServer(prev => ({ ...prev, pvp: val === 'true' }))}
                          options={[
                            { value: 'true', label: 'เปิด' },
                            { value: 'false', label: 'ปิด' }
                          ]}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">{t.spawnProt}</label>
                        <input
                          type="number"
                          value={localServer.spawnProtection}
                          onChange={e => setLocalServer(prev => ({ ...prev, spawnProtection: Math.max(0, parseInt(e.target.value) || 0) }))}
                          className="w-full bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[var(--text-primary)] outline-none focus:border-mw transition-all font-mono"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-[var(--text-secondary)] uppercase">{t.whitelist}</label>
                        <CustomSelect
                          value={localServer.whitelist ? 'true' : 'false'}
                          onChange={val => setLocalServer(prev => ({ ...prev, whitelist: val === 'true' }))}
                          options={[
                            { value: 'true', label: 'เปิด' },
                            { value: 'false', label: 'ปิด' }
                          ]}
                        />
                      </div>
                    </div>
                  </div>



                  {/* Resource Allocation Map */}
                  <div className="glass-card rounded-[20px] p-6 border border-[var(--border-subtle)] space-y-5 h-fit relative z-10">
                    <div className="flex items-center gap-2 text-[var(--text-primary)] font-bold text-lg mb-4">
                      <HardDrive className="text-amber-400" size={20} /> {t.resources}
                    </div>
                    <div>
                      <label className="text-xs font-bold text-[var(--text-secondary)] uppercase mb-2 block">{t.ramSelect}</label>
                      <div className="bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-xl px-4 py-4 h-16 flex items-center">
                        <div className="flex items-center gap-3 w-full">
                          <span className="text-[var(--text-secondary)] font-bold text-xs">1G</span>
                          <input
                            type="range"
                            min="1024"
                            max="16384"
                            step="1024"
                            value={localServer.ramMb}
                            onChange={e => setLocalServer(prev => ({ ...prev, ramMb: parseInt(e.target.value) }))}
                            className="flex-1 h-2 bg-[var(--border-subtle)] rounded-lg appearance-none cursor-pointer accent-emerald-400"
                          />
                          <span className="text-[var(--text-secondary)] font-bold text-xs">16G</span>
                          <div className="ml-2 flex items-center justify-center bg-emerald-500/10 text-emerald-400 font-extrabold text-sm rounded-lg w-12 h-8 border border-emerald-500/20">
                            {localServer.ramMb / 1024}G
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <PluginConfigurator serverId={server.id} t={t[lang] || t.th} />
                </div>

              </div>

              {/* Form Actions */}
              <div className="flex items-center gap-4 mt-8">
                <button
                  onClick={async () => {
                    try {
                      await invoke('update_server', {
                        id: server.id,
                        name: localServer.name,
                        ramMb: localServer.ramMb,
                        serverDir: localServer.path || '',
                        javaPath: localServer.javaPath || ''
                      });
                      // Also write server.properties
                      const propsContent = [
                        `# Minecraft server properties`,
                        `motd=${localServer.name || server.name}`,
                        `server-port=${localServer.port || 25565}`,
                        `gamemode=${(localServer.gameMode || 'Survival').toLowerCase()}`,
                        `difficulty=${(localServer.difficulty || 'Peaceful').toLowerCase()}`,
                        `max-players=${localServer.maxPlayers || 20}`,
                        `view-distance=${localServer.viewDistance || 10}`,
                        `online-mode=${localServer.onlineMode !== false}`,
                        `pvp=${localServer.pvp !== false}`,
                        `spawn-protection=${localServer.spawnProtection || 16}`,
                        `white-list=${localServer.whitelist === true}`,
                        `enable-rcon=false`,
                      ].join('\n') + '\n';
                      await invoke('write_server_file', { 
                        id: server.id, 
                        filePath: 'server.properties', 
                        content: propsContent 
                      });
                      showAlert('Success', t.save + " Success!");
                    } catch (e) {
                      console.error(e);
                      showAlert('Error', "Error updating server configuration: " + e);
                    }
                  }}
                  className="flex items-center gap-2 px-6 py-4 bg-gradient-to-r from-[#00b4db] to-[#0083b0] hover:from-[#00c6ff] hover:to-[#0072ff] text-white rounded-xl text-sm font-extrabold transition-all shadow-[0_4px_15px_rgba(0,180,219,0.3)] hover:-translate-y-0.5"
                >
                  <Save size={18} /> {t.save}
                </button>
                <button
                  onClick={async () => {
                    try {
                      const props = await invoke('read_server_properties', { id: server.id });
                      if (props && Object.keys(props).length > 0) {
                        setLocalServer(prev => ({
                          ...prev,
                          name: props['motd'] || prev.name || server.name,
                          port: parseInt(props['server-port']) || prev.port || 25565,
                          gameMode: props['gamemode'] || prev.gameMode || 'Survival',
                          difficulty: props['difficulty'] || prev.difficulty || 'Peaceful',
                          maxPlayers: parseInt(props['max-players']) || prev.maxPlayers || 20,
                          viewDistance: parseInt(props['view-distance']) || prev.viewDistance || 10,
                          onlineMode: (props['online-mode'] || 'true').toLowerCase() === 'true',
                          pvp: (props['pvp'] || 'true').toLowerCase() === 'true',
                          spawnProtection: parseInt(props['spawn-protection']) || prev.spawnProtection || 16,
                          whitelist: (props['white-list'] || 'false').toLowerCase() === 'true',
                        }));
                      } else {
                        setLocalServer({ port: 25565, gameMode: 'Survival', difficulty: 'Peaceful', viewDistance: 10, onlineMode: true, pvp: true, spawnProtection: 16, whitelist: false, ...server });
                      }
                    } catch (err) {
                      setLocalServer({ port: 25565, gameMode: 'Survival', difficulty: 'Peaceful', viewDistance: 10, onlineMode: true, pvp: true, spawnProtection: 16, whitelist: false, ...server });
                    }
                  }}
                  className="flex items-center gap-2 px-6 py-4 bg-[var(--item-bg)] border border-[var(--border-subtle)] hover:bg-[var(--border-subtle)] text-[var(--text-primary)] rounded-xl text-sm font-extrabold transition-all hover:-translate-y-0.5"
                >
                  <RefreshCcw size={18} /> {t.reload}
                </button>
                <div className="flex-1" />
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

// Embedded version of your Console View that fills its parent.
function EmbeddedConsoleView({ server, getServerLogs, appendServerLog }) {
  const [command, setCommand] = React.useState('');
  const [commandHistory, setCommandHistory] = React.useState([]);
  const [historyIndex, setHistoryIndex] = React.useState(-1);
  const logsEndRef = React.useRef(null);
  const inputRef = React.useRef(null);
  const logs = getServerLogs(server.id);
  const appendServerLogRef = React.useRef(appendServerLog);
  appendServerLogRef.current = appendServerLog;
  
  // Load existing logs from global state on mount
  React.useEffect(() => {
    const existingLogs = getServerLogs(server.id);
    if (existingLogs.length > 0) {
      // Logs already loaded via getServerLogs, just need to ensure they're in state
      // The logs are rendered from `const logs = getServerLogs(server.id)` on each render
    }
  }, [server.id, getServerLogs]);

  React.useEffect(() => {
    let unlisten;
    (async () => {
      // Listen to real-time logs from Rust
      unlisten = await listen(`console-line-${server.id}`, (event) => {
        const line = event.payload;
        appendServerLogRef.current(server.id, { id: Date.now() + Math.random(), text: line });
      });
    })();

    return () => {
      if (unlisten) unlisten();
    };
  }, [server.id]);

  const logsContainerRef = React.useRef(null);

  // Track if user has manually scrolled up
  const userScrolledRef = React.useRef(false);
  
  const handleScroll = () => {
    const container = logsContainerRef.current;
    if (!container) return;
    const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 100;
    userScrolledRef.current = !isNearBottom;
  };

  React.useEffect(() => {
    const container = logsContainerRef.current;
    if (!container || !logsEndRef.current) return;
    // Only auto-scroll if user hasn't manually scrolled up
    if (!userScrolledRef.current) {
      container.scrollTop = container.scrollHeight;
    }
  }, [logs]);

  const sendCommand = async () => {
    if (!command.trim()) return;
    const cmd = command.trim();
    setCommand('');
    setCommandHistory(prev => [cmd, ...prev.slice(0, 49)]);
    setHistoryIndex(-1);
    try {
      await invoke('send_console_command', { id: server.id, command: cmd });
      // The real stdout (from the game) will emit an event back to us.
    } catch (err) {
      appendServerLog(server.id, { id: Date.now() + 1, text: `[ERROR] ${err}`, isError: true });
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') sendCommand();
    if (e.key === 'ArrowUp' && commandHistory.length > 0) {
      e.preventDefault();
      const newIndex = Math.min(historyIndex + 1, commandHistory.length - 1);
      setHistoryIndex(newIndex);
      setCommand(commandHistory[newIndex]);
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex <= 0) {
        setHistoryIndex(-1);
        setCommand('');
      } else {
        const newIndex = historyIndex - 1;
        setHistoryIndex(newIndex);
        setCommand(commandHistory[newIndex]);
      }
    }
  };

  const colorize = (text) => {
    if (text.startsWith('> ')) return 'text-cyan-600 dark:text-cyan-400 font-semibold';
    if (text.includes('[ERROR]') || text.includes('WARN')) return 'text-red-600 dark:text-red-400';
    if (text.includes('[Mineway]')) return 'text-mw-dark dark:text-emerald-400 font-bold';
    if (text.includes('Done')) return 'text-mw-dark dark:text-emerald-400 font-bold';
    if (text.includes('INFO')) return 'text-[var(--text-secondary)]';
    return 'text-[var(--text-secondary)]';
  };

  return (
    <div className="flex flex-col h-full w-full bg-[var(--item-bg)]">
      <div ref={logsContainerRef} onScroll={handleScroll} className="flex-1 overflow-y-auto p-4 font-mono text-[12px] leading-relaxed space-y-0.5 min-h-[320px]">
        {logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-16 opacity-60">
            <div className="text-3xl mb-4">⬡</div>
            <div className="text-[var(--text-secondary)] font-bold text-sm mb-1">Server Console</div>
            <div className="text-[var(--text-secondary)] text-xs max-w-[300px]">
              {server.status === 'running' 
                ? 'Waiting for output...' 
                : 'Server is currently offline. Start the server to see console output here.'}
            </div>
            <div className="text-[var(--text-secondary)] text-[10px] mt-4 opacity-50">
              Mineway Engine v1.0 • {server.platform} {server.version}
            </div>
          </div>
        ) : (
          logs.map((log) => (
            <div key={log.id} className={`${colorize(log.text)} break-all py-0.5 px-2 rounded hover:bg-black/5 dark:hover:bg-white/5 transition-colors`}>
              {log.text}
            </div>
          ))
        )}
        <div ref={logsEndRef} />
      </div>
      <div className="border-t border-[var(--border-subtle)] bg-[var(--card-bg)] p-3 flex items-center gap-3">
        <span className="text-mw font-mono text-sm font-bold select-none">&gt;</span>
        <input
          ref={inputRef}
          type="text"
          value={command}
          onChange={e => setCommand(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a command..."
          className="flex-1 bg-transparent border-none outline-none text-[var(--text-primary)] font-mono text-sm placeholder:text-[var(--text-secondary)]"
        />
        <button
          onClick={sendCommand}
          disabled={!command.trim()}
          className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 disabled:opacity-30 transition-all"
        >
          <Send size={16} />
        </button>
      </div>
    </div>
  );
}

function PluginConfigurator({ serverId, t }) {
  const [config, setConfig] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  const configPath = 'plugins/Mineway/config.yml';

  React.useEffect(() => {
    (async () => {
      try {
        const raw = await invoke('read_server_file', { id: serverId, filePath: configPath });
        const parsed = YAML.parseDocument(raw);
        setConfig(parsed);
      } catch (err) {
        console.log("No existing plugin config found or failed:", err);
      } finally {
        setLoading(false);
      }
    })();
  }, [serverId]);

  const toggleBoolean = (key) => {
    if (!config) return;
    const current = config.get(key);
    config.set(key, !current);
    setConfig(config.clone());
  };

  const saveConfig = async () => {
    if (!config) return;
    setSaving(true);
    try {
      await invoke('write_server_file', { id: serverId, filePath: configPath, content: config.toString() });
      showAlert('Success', "Plugin configuration saved successfully!");
    } catch (err) {
      showAlert('Error', "Failed to save plugin config");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="text-[var(--text-secondary)] text-sm my-4 text-center items-center flex justify-center"><RefreshCw className="animate-spin mr-2" size={16} /> Loading Plugin Data...</div>;

  if (!config) return (
    <div className="glass-card rounded-[20px] p-6 border border-[var(--border-subtle)] space-y-5 h-fit relative z-20">
      <div className="flex items-center gap-2 text-[var(--text-primary)] font-bold text-lg mb-2">
        <Layers className="text-purple-400" size={20} /> Mineway Plugin Config
      </div>
      <div className="text-sm text-[var(--text-secondary)]">config.yml not found. Please start the server at least once to generate it.</div>
    </div>
  );

  return (
    <div className="glass-card rounded-[20px] p-6 border border-[var(--border-subtle)] space-y-5 h-fit relative z-20 mt-6 md:mt-0 xl:col-span-2">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 text-[var(--text-primary)] font-bold text-lg">
          <Layers className="text-purple-400" size={20} /> Mineway Plugin
        </div>
        <button
          onClick={() => {
            showConfirm('Update Plugin', "คุณต้องการอัปเดตปลั๊กอิน Mineway เป็นเวอร์ชันล่าสุดหรือไม่?\nหากมีไฟล์เก่าอยู่จะถูกแทนที่ทันที", {
              confirmText: 'Download Update',
              onConfirm: async () => {
                try {
                  await invoke('download_plugin_update', { id: serverId, url: "https://example.com/mineway-latest.jar" });
                  showAlert('Complete', "อัปเดตปลั๊กอินเรียบร้อยแล้ว!");
                } catch (e) {
                  showAlert('Error', "เกิดข้อผิดพลาดในการอัปเดต: " + e);
                }
              }
            });
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-500/10 text-orange-400 border border-orange-500/20 rounded-lg text-xs font-bold hover:bg-orange-500/20 transition-all"
        >
          <RefreshCcw size={14} /> Update Available
        </button>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between bg-[var(--item-bg)] border border-[var(--border-subtle)] p-4 rounded-xl">
          <div>
            <div className="text-sm font-bold text-[var(--text-primary)]">BungeeCord Mode</div>
            <div className="text-xs text-[var(--text-secondary)]">Enable proxy communication mode</div>
          </div>
          <button
            onClick={() => toggleBoolean('bungeecord')}
            className={`w-12 h-6 rounded-full transition-colors relative flex items-center ${config.get('bungeecord') ? 'bg-emerald-400' : 'bg-[var(--border-subtle)]'}`}
          >
            <div className={`w-4 h-4 bg-white rounded-full transition-transform ${config.get('bungeecord') ? 'translate-x-7' : 'translate-x-1'}`} />
          </button>
        </div>

        <div className="flex items-center justify-between bg-[var(--item-bg)] border border-[var(--border-subtle)] p-4 rounded-xl">
          <div>
            <div className="text-sm font-bold text-[var(--text-primary)]">Strict Auth</div>
            <div className="text-xs text-[var(--text-secondary)]">Require API Key validation for players</div>
          </div>
          <button
            onClick={() => toggleBoolean('strict-auth')}
            className={`w-12 h-6 rounded-full transition-colors relative flex items-center ${config.get('strict-auth') ? 'bg-emerald-400' : 'bg-[var(--border-subtle)]'}`}
          >
            <div className={`w-4 h-4 bg-white rounded-full transition-transform ${config.get('strict-auth') ? 'translate-x-7' : 'translate-x-1'}`} />
          </button>
        </div>

        <button
          onClick={saveConfig}
          disabled={saving}
          className="w-full py-3 bg-purple-500/10 text-purple-400 border border-purple-500/20 rounded-xl font-bold flex justify-center items-center hover:bg-purple-500/20 transition-colors disabled:opacity-50 mt-4"
        >
          {saving ? <RefreshCw className="animate-spin" size={16} /> : <Save size={16} className="mr-2" />}
          {saving ? ' Saving...' : ' Save Plugin Settings'}
        </button>
      </div>
    </div>
  );
}
