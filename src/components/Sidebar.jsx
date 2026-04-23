import React from 'react';
import { Home, Server, Package, Settings, ChevronLeft, ChevronRight } from 'lucide-react';

export default function Sidebar({ activeTab, setActiveTab, servers, managedServer, setManagedServer, theme, lang, t }) {
  const [collapsed, setCollapsed] = React.useState(false);

  const navItems = [
    { id: 'dashboard', icon: Home, label: t?.navDashboard || 'Dashboard' },
    { id: 'servers', icon: Server, label: t?.navServers || 'Servers', badge: servers?.length || 0 },
    { id: 'marketplace', icon: Package, label: t?.navMarketplace || 'Marketplace' }
  ];

  const handleNavClick = (id) => {
    setManagedServer(null);
    setActiveTab(id);
  };

  const handleQuickAccess = (srv) => {
    setActiveTab('servers');
    setManagedServer(srv);
  };

  return (
    <div className={`relative flex flex-col bg-[var(--sidebar-bg)] border-r border-[var(--border-subtle)] transition-all duration-300 ${collapsed ? 'w-[70px]' : 'w-[260px]'}`}>

      {/* Brand */}
      <div className="h-[72px] flex items-center px-6 border-b border-[var(--border-subtle)]">
        <div className="w-4 h-4 bg-mw rounded-sm shadow-[0_0_12px_rgba(16,217,126,0.6)] mr-3 flex-shrink-0" />
        {!collapsed && <span className="font-extrabold text-lg text-[var(--text-primary)] tracking-wide">Mineway</span>}
      </div>

      {/* Main Nav */}
      <div className="flex-1 overflow-y-auto py-6 px-3 space-y-8 scrollbar-hide">
        <div>
          {!collapsed && <div className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider px-3 mb-3">Navigation</div>}
          <div className="space-y-1">
            {navItems.map(item => (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center px-3 py-2.5 rounded-xl transition-all ${(activeTab === item.id && !managedServer)
                  ? 'bg-white/5 text-[var(--text-primary)] font-bold'
                  : 'text-[var(--text-secondary)] hover:bg-white/5 hover:text-[var(--text-primary)]'
                  }`}
              >
                <item.icon size={18} className={collapsed ? "mx-auto" : "mr-3"} />
                {!collapsed && (
                  <>
                    <span className="flex-1 text-left text-sm">{item.label}</span>
                    {item.badge !== undefined && (
                      <span className="text-[10px] bg-white/10 px-2 py-0.5 rounded-lg text-white/70">{item.badge}</span>
                    )}
                  </>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Quick Access */}
        {!collapsed && servers && servers.length > 0 && (
          <div>
            <div className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider px-3 mb-3">Quick Access</div>
            <div className="space-y-1">
              {servers.map(srv => {
                const isActive = managedServer?.id === srv.id;
                const isRunning = srv.status === 'running';

                return (
                  <button
                    key={srv.id}
                    onClick={() => handleQuickAccess(srv)}
                    className={`w-full flex items-center px-3 py-2 rounded-xl transition-all group ${isActive
                      ? 'bg-white/5 text-[var(--text-primary)] font-bold'
                      : 'text-[var(--text-secondary)] hover:bg-white/5 hover:text-[var(--text-primary)]'
                      }`}
                  >
                    <div className={`w-1.5 h-1.5 rounded-full mr-3 ${isRunning ? 'bg-mw shadow-[0_0_8px_rgba(16,217,126,0.6)]' : 'bg-gray-500'}`} />
                    <span className="flex-1 text-left text-sm truncate">{srv.name}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>

      <div className="p-4 border-t border-[var(--border-subtle)] flex items-center justify-between">
        {!collapsed && <div className="text-xs text-[var(--text-secondary)]">v1.2.0</div>}
      </div>

      {/* Collapse Toggle */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="absolute -right-4 top-1/2 -transform-y-1/2 w-8 h-8 bg-[var(--card-bg)] border border-[var(--border-subtle)] rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-white transition-all shadow-lg z-50"
      >
        {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
      </button>

    </div>
  );
}
