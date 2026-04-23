import React, { useState } from 'react';
import { Play, Square, Settings, Trash2, FolderOpen, RefreshCw, Server, Layers, Sparkles, PlusCircle, ArrowUpRight } from 'lucide-react';
import { useModal } from './ModalProvider';

const formatDate = (date) => {
  const d = new Date(date);
  const pad = (n) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

export default function ServersView({
  servers,
  onStart,
  onStop,
  onDelete,
  onManage,
  onCreateNew,
  lang = 'th'
}) {
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6;
  const totalPages = Math.ceil(servers.length / itemsPerPage) || 1;

  const currentServers = servers.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const { showConfirm, showAlert } = useModal();

  const t = {
    th: {
      navServers: 'เซิร์ฟเวอร์',
      noServerTitle: 'ยังไม่มีเซิร์ฟเวอร์',
      noServerDesc: 'สร้างเซิร์ฟเวอร์ Minecraft พร้อมเชื่อมต่อ Tunnel ใน 3 ขั้นตอน ข้อมูลจะถูกบันทึกในเครื่องอย่างปลอดภัย',
      createServerCTA: 'เริ่มสร้างเซิร์ฟเวอร์',
      subtitle: 'จัดการและตรวจสอบสถานะเซิร์ฟเวอร์ทั้งหมดของคุณ',
      createNew: 'สร้างเซิร์ฟเวอร์',
      confirmStart: 'คุณต้องการเปิดเซิร์ฟเวอร์นี้ใช่ไหม?',
      confirmStop: 'คุณต้องการปิดเซิร์ฟเวอร์นี้ใช่ไหม?',
      confirmDelete: 'คุณต้องการลบเซิร์ฟเวอร์นี้ใช่ไหม? การดำเนินการนี้ไม่สามารถย้อนกลับได้',
    },
    en: {
      navServers: 'Servers',
      noServerTitle: 'No Servers Yet',
      noServerDesc: 'Create a Minecraft server and connect to Tunnel in 3 steps. Data is safely stored locally.',
      createServerCTA: 'Create Server',
      subtitle: 'Manage and monitor all your game servers.',
      createNew: 'Create Server',
      confirmStart: 'Are you sure you want to start this server?',
      confirmStop: 'Are you sure you want to stop this server?',
      confirmDelete: 'Are you sure you want to delete this server? This action cannot be undone.',
    }
  }[lang];

  const handleStartClick = (serverId) => {
    showConfirm('Start Server', t.confirmStart, {
      confirmStyle: 'primary',
      onConfirm: async () => {
        try {
          await onStart(serverId);
        } catch (err) {
          const errorMsg = err.toString();
          if (errorMsg.includes('REQUIRE_JAVA')) {
            showAlert('Java Required', 'This server requires Java to run. Please configure Java in the server settings.');
          } else {
            showAlert('Start Error', errorMsg);
          }
        }
      }
    });
  };

  const handleStopClick = (serverId) => {
    showConfirm('Stop Server', t.confirmStop, {
      confirmStyle: 'danger',
      onConfirm: () => onStop(serverId)
    });
  };

  const handleDeleteClick = (serverId) => {
    showConfirm('Delete Server', t.confirmDelete, {
      confirmStyle: 'danger',
      onConfirm: () => onDelete(serverId)
    });
  };

  // Empty state is handled inside the main return now
  return (
    <div className="p-6 lg:p-10 w-full animate-fade-up flex flex-col h-full">
      {/* ── Hero Title ── */}
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-[var(--text-primary)] mb-2 flex items-center gap-3">
            <Server size={28} className="text-[#10D97E]" />
            {t.navServers}
          </h1>
          <p className="text-[var(--text-secondary)]">{t.subtitle}</p>
        </div>
        {servers.length > 0 && (
          <button
            onClick={onCreateNew}
            className="bg-[#10D97E] hover:bg-[#0eba6d] text-white font-bold py-2.5 px-5 rounded-xl shadow-[0_0_15px_rgba(16,217,126,0.2)] transition-all flex items-center gap-2 hover:scale-105 text-sm"
          >
            <PlusCircle size={16} /> {t.createNew}
          </button>
        )}
      </div>

      {servers.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-20 w-full animate-fade-down">
          <div className="w-24 h-24 mb-6 rounded-3xl bg-[var(--item-bg)] border border-[var(--border-subtle)] flex items-center justify-center relative shadow-2xl">
            <Layers size={40} className="text-[var(--text-secondary)] opacity-50" />
            <div className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-[#10D97E] flex items-center justify-center border-4 border-[var(--bg-main)]">
              <Sparkles size={14} className="text-white" />
            </div>
          </div>
          <h2 className="text-3xl font-black text-[var(--text-primary)] mb-3">{t.noServerTitle}</h2>
          <p className="text-[var(--text-secondary)] text-center max-w-md mx-auto mb-8 leading-relaxed">
            {t.noServerDesc}
          </p>
          <button
            onClick={onCreateNew}
            className="bg-[#10D97E] hover:bg-[#0eba6d] text-white font-bold py-3 px-8 rounded-full shadow-[0_0_20px_rgba(16,217,126,0.3)] transition-all flex items-center gap-2 hover:scale-105"
          >
            <PlusCircle size={18} /> {t.createServerCTA} <ArrowUpRight size={18} className="opacity-70" />
          </button>
        </div>
      ) : (
        <>
          {/* ── Top Header Controls ── */}
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
            <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-hide">
              {['All', 'Running', 'Stopped'].map(tag => (
                <button
                  key={tag}
                  className="px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all bg-[var(--card-bg)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]"
                >
                  {tag}
                </button>
              ))}
            </div>

            {/* Pagination Controls — Marketplace style */}
            <div className="flex items-center gap-2">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-[var(--text-secondary)] bg-[var(--item-bg)] border border-[var(--border-subtle)] hover:border-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30 transition-all font-bold"
              >
                {'<'}
              </button>

              <div className="flex items-center">
                <span className="text-sm font-bold text-[var(--text-primary)] px-2">{currentPage}</span>
                <span className="text-sm text-[var(--text-secondary)] px-1">/</span>
                <span className="text-sm text-[var(--text-secondary)] px-2">{totalPages}</span>
              </div>

              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-[var(--text-secondary)] bg-[var(--item-bg)] border border-[var(--border-subtle)] hover:border-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30 transition-all font-bold"
              >
                {'>'}
              </button>
            </div>
          </div>

          {/* ── Server Card Grid ── */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {currentServers.map(server => {
              const isRunning = server.status === 'running';

              return (
                <div key={server.id} className="bg-[var(--card-bg)] border border-[var(--border-subtle)] rounded-2xl p-5 hover:border-[var(--text-secondary)]/20 transition-colors flex flex-col">
                  {/* Title & Badges */}
                  <div className="mb-4">
                    <h3 className="text-lg font-bold text-[var(--text-primary)] mb-3">{server.name}</h3>
                    <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                      {isRunning ? (
                        <span className="flex items-center gap-1.5 text-[#10D97E] bg-[#10D97E]/10 border border-[#10D97E]/20 px-2 py-1 rounded-md">
                          <div className="w-1.5 h-1.5 rounded-full bg-[#10D97E]" /> Running
                        </span>
                      ) : (
                        <span className="flex items-center gap-1.5 text-blue-400 bg-blue-500/10 border border-blue-500/20 px-2 py-1 rounded-md">
                          <div className="w-1.5 h-1.5 rounded-full bg-blue-400" /> Stopped
                        </span>
                      )}
                      <span className="text-blue-400 bg-blue-400/10 border border-blue-400/20 px-2 py-1 rounded-md">
                        {server.platform} {server.version}
                      </span>
                      <span className="text-[var(--text-secondary)] bg-[var(--item-bg)] border border-[var(--border-subtle)] px-2 py-1 rounded-md">
                        Minecraft
                      </span>
                    </div>
                  </div>

                  {/* Stats */}
                  <div className="text-xs text-[var(--text-secondary)] font-medium space-y-1.5 mb-6 flex-1">
                    <div className="flex gap-2">
                      <span className="opacity-70 w-16">Startup:</span>
                      <span className="text-[var(--text-primary)] font-mono">{formatDate(parseInt(server.id) || Date.now())}</span>
                    </div>
                    {isRunning ? (
                      <div className="flex gap-2">
                        <span className="opacity-70 w-16">Online:</span>
                        <span className="text-[var(--text-primary)] font-mono">{server.players || 0} / {server.max_players || 20}</span>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <span className="opacity-70 w-16">Updated:</span>
                        <span className="text-[var(--text-primary)] font-mono">{formatDate(Date.now())}</span>
                      </div>
                    )}
                    {server.serverDir && (
                      <div className="flex gap-2 mt-2">
                        <span className="opacity-70 w-16">Path:</span>
                        <span className="text-[var(--text-primary)] font-mono truncate">{server.serverDir}</span>
                      </div>
                    )}
                  </div>

                  {/* Actions Footer */}
                  <div className="flex items-center gap-2 pt-4 border-t border-[var(--border-subtle)]">
                    <button
                      onClick={(e) => { e.stopPropagation(); isRunning ? handleStopClick(server.id) : handleStartClick(server.id); }}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center border transition-all ${isRunning
                          ? 'border-red-500/30 text-red-400 hover:bg-red-500/10'
                          : 'border-[#10D97E]/30 text-[#10D97E] hover:bg-[#10D97E]/10'
                        }`}
                      title={isRunning ? "Stop Server" : "Start Server"}
                    >
                      {isRunning ? <Square size={14} className="fill-current" /> : <Play size={14} className="fill-current ml-0.5" />}
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); onManage(server); }}
                      className="w-8 h-8 rounded-lg flex items-center justify-center border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--item-bg)] transition-all"
                      title="Terminal"
                    >
                      <RefreshCw size={14} />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); onManage(server); }}
                      className="w-8 h-8 rounded-lg flex items-center justify-center border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--item-bg)] transition-all"
                      title="Manage / File Explorer"
                    >
                      <FolderOpen size={14} />
                    </button>

                    <div className="flex-1" />

                    <button
                      onClick={(e) => { e.stopPropagation(); handleDeleteClick(server.id); }}
                      className="w-8 h-8 rounded-lg flex items-center justify-center border border-red-500/20 text-red-500/70 hover:bg-red-500/10 hover:text-red-400 transition-all"
                      title="Delete Server"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>)}
    </div>
  );
}
