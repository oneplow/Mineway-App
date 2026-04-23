import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { Layers, Users, Activity, HardDrive, Hand, Database, Wifi, Network, Cpu } from 'lucide-react';
import { invoke } from '../lib/tauriCmd';

/* ─────────────────── Dashboard View ─────────────────── */
export default function DashboardView({ servers, lang = 'th' }) {
  const t = {
    th: {
      welcome: 'ยินดีต้อนรับ',
      subtitle: 'จัดการเซิร์ฟเวอร์ของคุณได้อย่างง่ายดาย',
    },
    en: {
      welcome: 'Welcome back',
      subtitle: 'Manage your entire infrastructure with ease.',
    }
  }[lang];

  const [metrics, setMetrics] = useState({});
  const [storageGB, setStorageGB] = useState(0);
  const [networkMbps, setNetworkMbps] = useState(0);

  // Periodically fetch real metrics for running servers
  useEffect(() => {
    const fetchMetrics = async () => {
      const runningServers = servers.filter(s => s.status === 'running');
      const newMetrics = {};
      for (const srv of runningServers) {
        try {
          const m = await invoke('get_server_metrics', { id: srv.id });
          newMetrics[srv.id] = m;
        } catch (err) {
          // Ignore errors for individual servers
        }
      }
      setMetrics(newMetrics);
    };

    fetchMetrics();
    const interval = setInterval(fetchMetrics, 3000);
    return () => clearInterval(interval);
  }, [servers]);

  // Periodically fetch system-wide storage and network
  useEffect(() => {
    const fetchSystemStats = async () => {
      try {
        const storage = await invoke('get_total_storage');
        setStorageGB(storage || 0);
      } catch (e) {
        // ignore
      }
      try {
        const net = await invoke('get_system_network_rate');
        setNetworkMbps(net || 0);
      } catch (e) {
        // ignore
      }
    };

    fetchSystemStats();
    const interval = setInterval(fetchSystemStats, 3000);
    return () => clearInterval(interval);
  }, []);

  const stats = useMemo(() => {
    const running = servers.filter(s => s.status === 'running');
    const totalPlayers = running.reduce((sum, s) => {
      const m = metrics[s.id];
      return sum + (m?.players ?? s.players ?? 0);
    }, 0);
    const tunnelCount = running.filter(s => s.apiKey).length;
    
    // Aggregate RAM across all servers
    const totalAllocatedRam = servers.reduce((sum, s) => sum + (Number(s.ram_mb || s.ramMb) || 0), 0);
    const totalUsedRam = running.reduce((sum, s) => {
      const m = metrics[s.id];
      return sum + (Number(m?.ram_used_mb ?? s.ram_used_mb ?? s.ramUsedMb) || 0);
    }, 0);
    
    // Average TPS across running servers
    const avgTps = running.length > 0 ? (running.reduce((sum, s) => {
      const m = metrics[s.id];
      return sum + (Number(m?.tps ?? s.tps) || 0);
    }, 0) / running.length).toFixed(1) : '0.0';
    
    // Aggregate CPU 
    const totalCpu = running.reduce((sum, s) => {
      const m = metrics[s.id];
      return sum + (Number(m?.cpu_percent ?? s.cpu_percent ?? s.cpuPercent) || 0);
    }, 0).toFixed(1);

    return { 
      running: running.length, 
      totalPlayers, 
      tunnelCount,
      totalAllocatedRam: (totalAllocatedRam / 1024).toFixed(1),
      totalUsedRam: (totalUsedRam / 1024).toFixed(1),
      avgTps,
      totalCpu,
      cpuClock: 'System' 
    };
  }, [servers, metrics]);

  const Sparkline = ({ color = '#10D97E', data = [10, 20, 15, 30, 25, 45, 40] }) => {
    const max = Math.max(...data, 1);
    const min = Math.min(...data, 0);
    const range = max - min;
    const width = 100;
    const height = 30;
    const points = data.map((d, i) => {
      const x = (i / (data.length - 1)) * width;
      const y = height - ((d - min) / (range || 1)) * height;
      return `${x},${y}`;
    }).join(' L ');

    return (
      <div className="absolute bottom-0 left-0 right-0 h-16 opacity-30 pointer-events-none overflow-hidden rounded-b-2xl">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full" preserveAspectRatio="none">
          <path
            d={`M 0,${height} L ${points} L ${width},${height} Z`}
            fill={`url(#gradient-${color.replace('#','')})`}
          />
          <path
            d={`M ${points}`}
            fill="none"
            stroke={color}
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
          <defs>
            <linearGradient id={`gradient-${color.replace('#','')}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.8" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>
      </div>
    );
  };

  return (
    <div className="p-6 lg:p-10 w-full animate-fade-up">

      {/* ── Hero Title ── */}
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-[var(--text-primary)] mb-2 flex items-center gap-3">
            <Hand size={28} className="animate-wave text-yellow-500" />
            {t.welcome}
          </h1>
          <p className="text-[var(--text-secondary)]">{t.subtitle}</p>
        </div>
      </div>

      {/* ── System Specs Grid ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
        
        {/* TOTAL SERVERS */}
        <div className="bento-cell relative bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-2xl p-5 flex flex-col justify-between overflow-hidden">
          <div className="relative z-10 flex justify-between items-start mb-6">
            <span className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider">Total Servers</span>
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <Layers size={16} className="text-blue-500" />
            </div>
          </div>
          <div className="relative z-10">
            <div className="text-2xl font-bold text-[var(--text-primary)] mb-1">{servers.length}</div>
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <div className="w-1.5 h-1.5 rounded-full bg-[#10D97E]" />
              {stats.running} active
            </div>
          </div>
          <Sparkline color="#3b82f6" data={[5, 6, 5, 8, 7, 10, servers.length || 1]} />
        </div>

        {/* ACTIVE PLAYERS */}
        <div className="bento-cell relative bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-2xl p-5 flex flex-col justify-between overflow-hidden">
          <div className="relative z-10 flex justify-between items-start mb-6">
            <span className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider">Active Players</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <Users size={16} className="text-emerald-500" />
            </div>
          </div>
          <div className="relative z-10">
            <div className="text-2xl font-bold text-[var(--text-primary)] mb-1">{stats.totalPlayers}</div>
            <div className="text-xs text-[var(--text-secondary)]">
              players online
            </div>
          </div>
          <Sparkline color="#10D97E" data={[2, 10, 5, 15, 12, 18, stats.totalPlayers + 10]} />
        </div>

        {/* MEMORY USAGE */}
        <div className="bento-cell relative bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-2xl p-5 flex flex-col justify-between overflow-hidden">
          <div className="relative z-10 flex justify-between items-start mb-6">
            <span className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider">Memory Usage</span>
            <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center">
              <HardDrive size={16} className="text-purple-500" />
            </div>
          </div>
          <div className="relative z-10">
            <div className="flex items-baseline gap-1 mb-2">
              <span className="text-2xl font-bold text-[var(--text-primary)]">{stats.totalUsedRam}</span>
              <span className="text-sm text-[var(--text-secondary)]">/ {stats.totalAllocatedRam} GB</span>
            </div>
            
            <div className="w-full h-1.5 bg-white/10 rounded-full mb-1">
              <div 
                className="h-full bg-white rounded-full" 
                style={{ width: `${Math.min(100, Math.max(0, (stats.totalUsedRam / (stats.totalAllocatedRam || 1)) * 100))}0%` }} 
              />
            </div>
            <div className="text-[10px] text-[var(--text-secondary)]">Used / Allocated</div>
          </div>
          <Sparkline color="#a855f7" data={[10, 15, 10, 20, 18, 25, Number(stats.totalUsedRam) + 10]} />
        </div>

        {/* SERVER TPS */}
        <div className="bento-cell relative bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-2xl p-5 flex flex-col justify-between overflow-hidden">
          <div className="relative z-10 flex justify-between items-start mb-6">
            <span className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider">Server TPS</span>
            <div className="w-8 h-8 rounded-lg bg-orange-500/10 flex items-center justify-center">
              <Activity size={16} className="text-orange-500" />
            </div>
          </div>
          <div className="relative z-10">
            <div className="flex items-baseline gap-1 mb-1">
              <span className="text-2xl font-bold text-[#10D97E]">{stats.avgTps}</span>
              <span className="text-sm text-[var(--text-secondary)]">Avg. TPS</span>
            </div>
            <div className="text-xs text-[var(--text-secondary)]">
              tick stability optimal
            </div>
          </div>
          <Sparkline color="#f97316" data={[20, 20, 19, 20, 19, 20, Number(stats.avgTps)]} />
        </div>

        {/* STORAGE USAGE */}
        <div className="bento-cell relative bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-2xl p-5 flex flex-col justify-between overflow-hidden">
          <div className="relative z-10 flex justify-between items-start mb-6">
            <span className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider">Storage Usage</span>
            <div className="w-8 h-8 rounded-lg bg-pink-500/10 flex items-center justify-center">
              <Database size={16} className="text-pink-500" />
            </div>
          </div>
          <div className="relative z-10">
            <div className="text-2xl font-bold text-[var(--text-primary)] mb-1">{storageGB.toFixed(2)} <span className="text-sm font-normal text-[var(--text-secondary)]">GB</span></div>
            <div className="text-xs text-[var(--text-secondary)]">
              across all servers
            </div>
          </div>
          <Sparkline color="#ec4899" data={[5, 10, 15, 20, 25, 30, Math.max(1, storageGB) || 5]} />
        </div>

        {/* NETWORK TRAFFIC */}
        <div className="bento-cell relative bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-2xl p-5 flex flex-col justify-between overflow-hidden">
          <div className="relative z-10 flex justify-between items-start mb-6">
            <span className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider">Network Rate</span>
            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 flex items-center justify-center">
              <Wifi size={16} className="text-cyan-500" />
            </div>
          </div>
          <div className="relative z-10">
            <div className="text-2xl font-bold text-[var(--text-primary)] mb-1">{networkMbps.toFixed(2)} <span className="text-sm font-normal text-[var(--text-secondary)]">MB/s</span></div>
            <div className="text-xs text-[var(--text-secondary)] text-[#10D97E]">
              ↑ System-wide network
            </div>
          </div>
          <Sparkline color="#06b6d4" data={[2, 3, 2, 5, 4, 7, Math.max(0, networkMbps)]} />
        </div>

        {/* CONNECTED TUNNELS */}
        <div className="bento-cell relative bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-2xl p-5 flex flex-col justify-between overflow-hidden">
          <div className="relative z-10 flex justify-between items-start mb-6">
            <span className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider">Tunnels</span>
            <div className="w-8 h-8 rounded-lg bg-[#8b5cf6]/10 flex items-center justify-center">
              <Network size={16} className="text-[#8b5cf6]" />
            </div>
          </div>
          <div className="relative z-10">
            <div className="text-2xl font-bold text-[var(--text-primary)] mb-1">{stats.tunnelCount || 0}</div>
            <div className="text-xs text-[var(--text-secondary)]">
              active subdomains
            </div>
          </div>
          <Sparkline color="#8b5cf6" data={[0, 1, 0, 1, 2, 1, stats.tunnelCount + 1]} />
        </div>

        {/* CPU USAGE & CLOCK */}
        <div className="bento-cell relative bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-2xl p-5 flex flex-col justify-between overflow-hidden">
          <div className="relative z-10 flex justify-between items-start mb-6">
            <span className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider">CPU Usage</span>
            <div className="w-8 h-8 rounded-lg bg-yellow-500/10 flex items-center justify-center">
              <Cpu size={16} className="text-yellow-500" />
            </div>
          </div>
          <div className="relative z-10">
            <div className="flex items-baseline gap-1 mb-1">
              <span className="text-2xl font-bold text-[var(--text-primary)]">{stats.totalCpu}</span>
              <span className="text-sm text-[var(--text-secondary)]">% Usage</span>
            </div>
            <div className="text-xs text-[var(--text-secondary)] flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#10D97E] shadow-[0_0_8px_#10D97E]"></span>
              <span className="font-mono tracking-wider">{stats.cpuClock}</span> CPU Clock
            </div>
          </div>
          <Sparkline color="#eab308" data={[2, 10, 8, 12, 15, 5, Number(stats.totalCpu) || 5]} />
        </div>

      </div>
    </div>
  );
}
