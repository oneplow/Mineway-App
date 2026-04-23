import React, { useState, useEffect } from 'react';
import {
  Zap, Moon, Sun, Globe, ChevronRight, PlusCircle, Server, Settings
} from 'lucide-react';
import { Toaster } from 'react-hot-toast';

import DashboardView from './components/DashboardView';
import ServersView from './components/ServersView';
import CreateServerWizard from './components/CreateServerWizard';
import ManageServerView from './components/ManageServerView';
import Sidebar from './components/Sidebar';
import ModpacksView from './components/ModpacksView';
import TitleBar from './components/TitleBar';
import useServers from './hooks/useServers';

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [managedServer, setManagedServer] = useState(null);
  const { servers, loading, deleteServer, startServer, stopServer, killServer, refresh, getServerLogs, appendServerLog } = useServers();
  const [theme, setTheme] = useState('dark');
  const [lang, setLang] = useState('th');

  useEffect(() => {
    if (theme === 'light') {
      document.documentElement.classList.add('theme-light');
    } else {
      document.documentElement.classList.remove('theme-light');
    }
  }, [theme]);

  const t = {
    th: {
      brand: 'Mineway',
      dashboard: 'แดชบอร์ด',
      create: 'สร้างเซิร์ฟเวอร์',
      navDashboard: 'แดชบอร์ด',
      navServers: 'เซิร์ฟเวอร์',
      navMarketplace: 'ตลาด',
      navCreate: 'สร้างเซิร์ฟเวอร์',
      gateway: 'ระบบออนไลน์',
    },
    en: {
      brand: 'Mineway',
      dashboard: 'Dashboard',
      create: 'Create Server',
      navDashboard: 'Dashboard',
      navServers: 'Servers',
      navMarketplace: 'Marketplace',
      navCreate: 'Create Server',
      gateway: 'Gateway Online',
    }
  }[lang];

  const handleCreated = () => {
    setActiveTab('dashboard');
    refresh();
  };

  const handleManage = (server) => {
    setManagedServer(server);
  };

  // Keep managedServer in sync with servers array so status/performance updates live
  useEffect(() => {
    if (managedServer) {
      const updated = servers.find(s => s.id === managedServer.id);
      if (updated) {
        setManagedServer(updated);
      }
    }
  }, [servers]);

  const handleBack = () => {
    setManagedServer(null);
    setActiveTab('dashboard');
    refresh();
  };

  // Breadcrumb text
  const getBreadcrumb = () => {
    if (managedServer) return null; // handled separately
    if (activeTab === 'create') return t.create;
    return t.dashboard;
  };

  return (
    <div className="flex h-screen bg-[var(--app-bg)] text-[var(--text-primary)] font-sans select-none overflow-hidden transition-colors duration-500 flex-col">
      {/* ── Custom Title Bar ── */}
      <TitleBar />

      <div className="flex flex-1 overflow-hidden">
        {/* ── Ambient Background ── */}
        <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
          <div className="absolute top-[-30%] left-[-15%] w-[60%] h-[60%] rounded-full bg-[#10D97E] opacity-[0.03] blur-[150px]" />
          <div className="absolute bottom-[-30%] right-[-15%] w-[60%] h-[60%] rounded-full bg-[#3b82f6] opacity-[0.03] blur-[150px]" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[40%] h-[40%] rounded-full bg-[#8b5cf6] opacity-[0.02] blur-[120px]" />
        </div>

        {/* ── Sidebar ── */}
        <Sidebar
          activeTab={activeTab === 'create' ? 'dashboard' : activeTab}
          setActiveTab={setActiveTab}
          servers={servers}
          managedServer={managedServer}
          setManagedServer={setManagedServer}
          theme={theme}
          lang={lang}
          t={t}
        />

        {/* ── Main Content Area ── */}
        <div className="flex-1 flex flex-col relative z-10 w-full min-w-0">
          {/* Top Mini-Header for status/theme/lang */}
          <header className="h-[64px] flex items-center justify-between px-6 lg:px-10 shrink-0 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2">
              {/* Header Title depending on view */}
              {activeTab === 'create' ? <span className="font-bold text-lg">{t.create}</span> :
                managedServer ?
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors" onClick={handleBack}>{t.dashboard}</span>
                    <ChevronRight size={14} className="opacity-40" />
                    <span className="font-bold text-[var(--text-primary)]">{managedServer.name}</span>
                  </div>
                  : <span className="font-bold text-lg">
                    {activeTab === 'marketplace' ? t.navMarketplace :
                      activeTab === 'servers' ? t.navServers :
                        t.dashboard}
                  </span>
              }
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 bg-[var(--item-bg)] p-1 rounded-xl border border-[var(--border-subtle)]">
                <button
                  onClick={() => setTheme(prev => prev === 'dark' ? 'light' : 'dark')}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-main)] transition-all"
                >
                  {theme === 'dark' ? <Moon size={14} /> : <Sun size={14} />}
                </button>
                <div className="w-px h-4 bg-[var(--border-subtle)]" />
                <button
                  onClick={() => setLang(prev => prev === 'th' ? 'en' : 'th')}
                  className="px-2.5 h-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-main)] transition-all gap-1"
                >
                  <Globe size={13} />
                  <span className="font-bold uppercase text-[9px] tracking-wider">{lang}</span>
                </button>
              </div>
              <div className="hidden sm:flex items-center gap-2 text-[10px] text-[#10D97E] font-bold bg-[#10D97E]/10 px-3 py-1.5 rounded-xl border border-[#10D97E]/20">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#10D97E] opacity-60" />
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#10D97E]" />
                </span>
                {t.gateway}
              </div>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto [&::-webkit-scrollbar]:w-[5px] [&::-webkit-scrollbar-thumb]:bg-[var(--border-subtle)] [&::-webkit-scrollbar-thumb]:rounded-full">
            {managedServer ? (
              <div className="p-6 lg:p-10 w-full animate-fade-up">
                <ManageServerView
                  server={managedServer}
                  onBack={handleBack}
                  onStart={startServer}
                  onStop={stopServer}
                  onDelete={async (id) => { await deleteServer(id); handleBack(); }}
                  onRefresh={refresh}
                  lang={lang}
                  getServerLogs={getServerLogs}
                  appendServerLog={appendServerLog}
                />
              </div>
            ) : activeTab === 'create' ? (
              <div className="p-6 lg:p-10 w-full animate-fade-up">
                <CreateServerWizard
                  onCreated={handleCreated}
                  onCancel={() => setActiveTab('dashboard')}
                  lang={lang}
                />
              </div>
            ) : activeTab === 'marketplace' ? (
              <ModpacksView servers={servers} lang={lang} />
            ) : activeTab === 'servers' ? (
              <ServersView
                servers={servers}
                onStart={startServer}
                onStop={stopServer}
                onDelete={deleteServer}
                onManage={handleManage}
                onCreateNew={() => setActiveTab('create')}
                lang={lang}
              />
            ) : (
              <DashboardView
                servers={servers}
                lang={lang}
              />
            )}
          </main>
        </div>

        <Toaster position="bottom-right" toastOptions={{
          style: {
            background: 'rgba(20, 20, 25, 0.85)',
            backdropFilter: 'blur(16px)',
            color: '#fff',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '14px',
            boxShadow: '0 12px 40px -10px rgba(0,0,0,0.6)',
            fontSize: '13px',
            fontWeight: 500,
          }
        }} />
      </div>
    </div>
  );
}

export default App;