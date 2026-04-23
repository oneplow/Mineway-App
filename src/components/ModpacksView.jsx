import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, Download, Star, Filter, PackageOpen, X, Server, FolderOpen, AlertTriangle, CheckCircle } from 'lucide-react';
import { invoke } from '../lib/tauriCmd';

import { Loader2 } from 'lucide-react';

const formatDownloads = (num) => {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
  return num.toString();
};

export default function ModpacksView({ servers = [], lang = 'en' }) {
  const t = {
    th: {
      title: 'ส่วนเสริม & ปลั๊กอิน',
      desc: 'ค้นหาและติดตั้งม็อดแพ็ค ปลั๊กอิน และม็อดลงในเซิร์ฟเวอร์ของคุณได้ทันที'
    },
    en: {
      title: 'Marketplace',
      desc: 'Discover and install modpacks, plugins, and mods directly to your servers.'
    }
  }[lang];

  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');

  // Install modal state
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [selectedPack, setSelectedPack] = useState(null);
  const [selectedServer, setSelectedServer] = useState(null);
  const [installStatus, setInstallStatus] = useState(null); // null | 'checking' | 'success' | 'error'
  const [installError, setInstallError] = useState('');

  const [packs, setPacks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const limit = 24;

  const categories = ['All', 'Modpacks', 'Plugins', 'Mods'];

  // Reset to page 1 on search or category change
  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, activeCategory]);

  // Fetch from Modrinth API
  React.useEffect(() => {
    let debounceTimer;
    const fetchData = async () => {
      setLoading(true);
      try {
        let facetArray = [];
        if (activeCategory === 'Modpacks') facetArray.push('project_type:modpack');
        else if (activeCategory === 'Plugins') facetArray.push('project_type:plugin');
        else if (activeCategory === 'Mods') facetArray.push('project_type:mod');
        else facetArray = ['project_type:mod', 'project_type:modpack', 'project_type:plugin'];

        const offset = (currentPage - 1) * limit;
        const facets = `[["${facetArray.join('","')}"]]`;
        const url = `https://api.modrinth.com/v2/search?query=${encodeURIComponent(searchTerm)}&facets=${encodeURIComponent(facets)}&limit=${limit}&offset=${offset}`;

        const res = await fetch(url);
        const data = await res.json();

        setTotalPages(Math.max(1, Math.ceil(data.total_hits / limit)));
        setPacks(data.hits.map(hit => ({
          id: hit.project_id,
          name: hit.title,
          author: hit.author,
          desc: hit.description,
          img: hit.icon_url || 'https://i.imgur.com/3Z6z2z3.png',
          downloads: formatDownloads(hit.downloads),
          versions: hit.versions ? `${hit.versions[hit.versions.length - 1]} - ${hit.versions[0]}` : 'Various',
          tags: (hit.display_categories || []).slice(0, 3),
          type: hit.project_type
        })));
      } catch (err) {
        console.error("Failed to fetch Modrinth API", err);
      } finally {
        setLoading(false);
      }
    };

    debounceTimer = setTimeout(() => {
      fetchData();
    }, 400); // 400ms debounce

    return () => clearTimeout(debounceTimer);
  }, [searchTerm, activeCategory, currentPage]);

  const openInstallModal = (pack) => {
    setSelectedPack(pack);
    setSelectedServer(null);
    setInstallStatus(null);
    setInstallError('');
    setShowInstallModal(true);
  };

  const handleInstall = async () => {
    if (!selectedServer || !selectedPack) return;

    setInstallStatus('checking');
    setInstallError('');

    // Determine addon type for the backend
    const addonType = selectedPack.type === 'plugin' ? 'plugin' : 'mod';
    const serverId = selectedServer.id;

    try {
      const filename = await invoke('download_addon', {
        id: serverId,
        projectId: selectedPack.id,
        addonType: addonType
      });
      setInstallStatus('success');
    } catch (err) {
      setInstallStatus('error');
      const errorMsg = err.toString();
      // Clean up error message for display
      if (errorMsg.includes('Cannot install mods on a')) {
        setInstallError(errorMsg.replace(/^Error:\s*/, ''));
      } else if (errorMsg.includes('Cannot install plugins on a')) {
        setInstallError(errorMsg.replace(/^Error:\s*/, ''));
      } else {
        setInstallError(errorMsg.replace(/^Error:\s*/, ''));
      }
    }
  };

  return (
    <div className="p-6 lg:p-10 w-full animate-fade-up">

      <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-[var(--text-primary)] mb-2 flex items-center gap-3">
            <PackageOpen size={28} className="text-[#8b5cf6]" />
            {t.title}
          </h1>
          <p className="text-[var(--text-secondary)]">{t.desc}</p>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-[300px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]" size={18} />
            <input
              type="text"
              placeholder="Search..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full bg-[var(--card-bg)] border border-[var(--border-subtle)] rounded-xl py-2.5 pl-10 pr-4 text-sm text-[var(--text-primary)] outline-none focus:border-[#8b5cf6] focus:shadow-[0_0_15px_rgba(139,92,246,0.15)] transition-all"
            />
          </div>
          <button className="bg-[var(--card-bg)] border border-[var(--border-subtle)] p-2.5 rounded-xl text-[var(--text-secondary)] hover:text-white transition-all">
            <Filter size={18} />
          </button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-hide">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition-all ${activeCategory === cat
                ? 'bg-[#8b5cf6] text-white shadow-[0_4px_15px_rgba(139,92,246,0.3)]'
                : 'bg-[var(--card-bg)] text-[var(--text-secondary)] hover:text-white border border-[var(--border-subtle)]'
                }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Pagination Controls */}
        <div className="flex items-center gap-2">
          <button
            disabled={currentPage === 1 || loading}
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-[var(--text-secondary)] bg-[var(--item-bg)] border border-[var(--border-subtle)] hover:border-white/20 hover:text-white disabled:opacity-30 transition-all font-bold"
          >
            {'<'}
          </button>

          <div className="flex items-center">
            <span className="text-sm font-bold text-[var(--text-primary)] px-2">{currentPage}</span>
            <span className="text-sm text-[var(--text-secondary)] px-1">/</span>
            <span className="text-sm text-[var(--text-secondary)] px-2">{totalPages}</span>
          </div>

          <button
            disabled={currentPage === totalPages || loading}
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-[var(--text-secondary)] bg-[var(--item-bg)] border border-[var(--border-subtle)] hover:border-white/20 hover:text-white disabled:opacity-30 transition-all font-bold"
          >
            {'>'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {loading ? (
          <div className="col-span-full py-20 flex flex-col items-center justify-center text-[var(--border-subtle)]">
            <Loader2 className="w-12 h-12 animate-spin mb-4" />
            <p className="font-bold text-[var(--text-secondary)]">Fetching from Modrinth...</p>
          </div>
        ) : (
          packs.map(pack => (
            <div key={pack.id} className="bento-cell bg-[var(--card-bg)] flex flex-col group relative overflow-hidden">

              {/* Background Glow */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-[#8b5cf6] opacity-10 blur-[40px] rounded-full group-hover:opacity-20 transition-all pointer-events-none" />

              <div className="flex gap-4 min-h-[5rem] mb-4 relative z-10">
                <img src={pack.img} alt={pack.name} className="w-16 h-16 rounded-xl object-cover shrink-0 border border-[var(--border-subtle)]" />
                <div className="flex-1 min-w-0">
                  <h3 className="text-[var(--text-primary)] font-bold text-lg leading-tight truncate" title={pack.name}>{pack.name}</h3>
                  <p className="text-[var(--text-secondary)] text-xs mt-0.5 truncate" title={`by ${pack.author}`}>by {pack.author}</p>
                  <div className="flex flex-wrap gap-1 mt-2 overflow-hidden max-h-[44px]">
                    {pack.tags.map(tag => (
                      <span key={tag} className="text-[9px] font-bold uppercase tracking-wider bg-black/5 dark:bg-black/20 text-[#8b5cf6] border border-[#8b5cf6]/20 px-1.5 py-0.5 rounded-md whitespace-nowrap">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <p className="text-[var(--text-secondary)] text-xs line-clamp-3 mb-6 min-h-[44px] flex-1 relative z-10" title={pack.desc}>
                {pack.desc}
              </p>

              <div className="flex items-center justify-between mt-auto relative z-10">
                <div className="flex items-center gap-3 text-[11px] text-[var(--text-secondary)] font-bold min-w-0 pr-2">
                  <div className="flex items-center gap-1 shrink-0" title="Downloads"><Download size={14} className="text-emerald-400" /> {pack.downloads}</div>
                  <div className="flex items-center gap-1 truncate" title="Versions"><Star size={14} className="text-amber-400 shrink-0" /> <span className="truncate">{pack.versions}</span></div>
                </div>

                <button
                  onClick={() => openInstallModal(pack)}
                  className="bg-[var(--item-bg)] hover:bg-[#8b5cf6]/20 text-[var(--text-primary)] hover:text-[#8b5cf6] border border-[var(--border-subtle)] hover:border-[#8b5cf6]/50 rounded-lg px-4 py-2 text-xs font-bold transition-all"
                >
                  Install
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {!loading && packs.length === 0 && (
        <div className="w-full py-20 flex flex-col items-center justify-center text-[var(--text-secondary)] border border-dashed border-[var(--border-subtle)] rounded-2xl">
          <PackageOpen size={48} className="opacity-20 mb-4" />
          <p className="font-bold">No results found for "{searchTerm}"</p>
        </div>
      )}

      {/* ── Install Modal ── */}
      {showInstallModal && selectedPack && createPortal(
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[9999] flex items-center justify-center p-4" onClick={() => setShowInstallModal(false)}>
          <div
            className="bg-[var(--card-bg)] border border-[var(--border-subtle)] rounded-2xl w-full max-w-lg shadow-[0_20px_60px_rgba(0,0,0,0.8)] overflow-hidden animate-fade-up"
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-6 border-b border-[var(--border-subtle)] bg-white/5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <img src={selectedPack.img} alt={selectedPack.name} className="w-12 h-12 rounded-xl border border-[var(--border-subtle)]" />
                  <div>
                    <h3 className="text-lg font-extrabold text-[var(--text-primary)]">Install {selectedPack.name}</h3>
                    <p className="text-[var(--text-secondary)] text-xs mt-0.5">
                      Will be installed to the <span className="text-[#8b5cf6] font-bold">{selectedPack.type === 'plugin' ? 'plugins' : 'mods'}</span> folder
                    </p>
                  </div>
                </div>
                <button onClick={() => setShowInstallModal(false)} className="text-[var(--text-secondary)] hover:text-white transition-colors">
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Server Selection */}
            <div className="p-4 max-h-[350px] overflow-y-auto space-y-2">
              {installStatus === null && (
                <>
                  <div className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider mb-3 px-1">Select a server to install to</div>
                  {servers.length > 0 ? servers.map(srv => (
                    <div
                      key={srv.id}
                      onClick={() => setSelectedServer(srv)}
                      className={`p-4 rounded-xl border cursor-pointer transition-all flex items-center gap-4 ${selectedServer?.id === srv.id
                        ? 'border-[#8b5cf6] bg-[#8b5cf6]/10'
                        : 'border-[var(--border-subtle)] bg-[var(--item-bg)] hover:border-white/20'
                        }`}
                    >
                      <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${selectedServer?.id === srv.id ? 'border-[#8b5cf6] bg-[#8b5cf6]' : 'border-[var(--text-secondary)]'}`}>
                        {selectedServer?.id === srv.id && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                      </div>
                      <div className="flex items-center gap-3 flex-1">
                        <Server size={16} className="text-[var(--text-secondary)]" />
                        <div>
                          <div className="font-bold text-[var(--text-primary)] text-sm">{srv.name}</div>
                          <div className="text-[10px] text-[var(--text-secondary)]">
                            {srv.platform} {srv.version} · {srv.status === 'running' ? '🟢 Online' : '⚫ Offline'}
                          </div>
                        </div>
                      </div>
                      <div className="text-[10px] text-[var(--text-secondary)] font-mono opacity-50 truncate max-w-[120px]">
                        {srv.server_dir || srv.serverDir || 'No path set'}
                      </div>
                    </div>
                  )) : (
                    <div className="text-center py-8 text-[var(--text-secondary)]">
                      <Server size={32} className="mx-auto mb-3 opacity-20" />
                      <p className="font-bold text-sm">No servers available</p>
                      <p className="text-xs mt-1 opacity-70">Create a server first before installing marketplace.</p>
                    </div>
                  )}
                </>
              )}

              {installStatus === 'checking' && (
                <div className="text-center py-10">
                  <div className="relative w-12 h-12 mx-auto mb-4">
                    <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-[#8b5cf6] animate-spin" />
                    <div className="absolute inset-3 rounded-full border-2 border-transparent border-r-white/20 animate-spin" style={{ animationDirection: 'reverse' }} />
                  </div>
                  <p className="text-[var(--text-primary)] font-bold">Installing {selectedPack.name}...</p>
                  <p className="text-[var(--text-secondary)] text-xs mt-1">Checking {selectedPack.type === 'plugin' ? 'plugins' : 'mods'} folder and downloading files</p>
                </div>
              )}

              {installStatus === 'success' && (
                <div className="text-center py-10">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                    <CheckCircle size={32} className="text-emerald-400" />
                  </div>
                  <p className="text-[var(--text-primary)] font-bold text-lg">Installed Successfully!</p>
                  <p className="text-[var(--text-secondary)] text-xs mt-1">
                    <span className="font-bold text-[#8b5cf6]">{selectedPack.name}</span> has been installed to <span className="font-bold text-emerald-400">{selectedServer?.name}</span>
                  </p>
                  <p className="text-[var(--text-secondary)] text-[10px] mt-2 opacity-60">Restart the server to activate this addon.</p>
                </div>
              )}

              {installStatus === 'error' && (
                <div className="text-center py-10">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center">
                    <AlertTriangle size={32} className="text-red-400" />
                  </div>
                  <p className="text-[var(--text-primary)] font-bold text-lg">Installation Failed</p>
                  <p className="text-red-400 text-xs mt-2 max-w-sm mx-auto">{installError}</p>
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="p-4 border-t border-[var(--border-subtle)] flex justify-end gap-3 bg-black/20">
              <button
                onClick={() => setShowInstallModal(false)}
                className="px-5 py-2.5 rounded-xl font-bold text-[var(--text-primary)] hover:bg-white/10 transition-all border border-transparent"
              >
                {installStatus === 'success' || installStatus === 'error' ? 'Close' : 'Cancel'}
              </button>
              {installStatus === null && (
                <button
                  onClick={handleInstall}
                  disabled={!selectedServer}
                  className="px-5 py-2.5 rounded-xl font-bold bg-[#8b5cf6] hover:bg-[#7c3aed] text-white transition-all shadow-lg disabled:opacity-50 flex items-center gap-2"
                >
                  <Download size={16} />
                  Install to Server
                </button>
              )}
              {installStatus === 'error' && (
                <button
                  onClick={() => { setInstallStatus(null); setInstallError(''); }}
                  className="px-5 py-2.5 rounded-xl font-bold bg-[#8b5cf6] hover:bg-[#7c3aed] text-white transition-all shadow-lg"
                >
                  Try Again
                </button>
              )}
            </div>
          </div>
        </div>
        , document.body)}
    </div>
  );
}
