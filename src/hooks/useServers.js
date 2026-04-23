/**
 * useServers.js — Custom hook to manage server state (CRUD + status)
 */
import { useState, useEffect, useCallback, useRef } from 'react';
import { invoke } from '../lib/tauriCmd';

// Module-level console logs store to persist across component unmounts
const globalConsoleLogs = new Map();
const globalLogsRef = new Map();

export function getGlobalLogs(serverId) {
  return globalConsoleLogs.get(serverId) || [];
}

export function appendGlobalLog(serverId, entry) {
  const existing = globalConsoleLogs.get(serverId) || [];
  // Deduplication check
  const dedupKey = entry.text?.trim();
  const dedupSet = globalLogsRef.get(serverId);
  if (dedupSet && dedupKey && dedupSet.has(dedupKey)) {
    return existing;
  }
  if (dedupSet && dedupKey) {
    dedupSet.add(dedupKey);
    setTimeout(() => dedupSet.delete(dedupKey), 100);
  }
  const updated = [...existing, entry];
  globalConsoleLogs.set(serverId, updated);
  return updated;
}

export function clearGlobalLogs(serverId) {
  globalConsoleLogs.delete(serverId);
  globalLogsRef.delete(serverId);
}

export default function useServers() {
  const [servers, setServers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [consoleLogs, setConsoleLogsState] = useState({});
  const logsRef = useRef(new Map());

  const refresh = useCallback(async () => {
    try {
      const list = await invoke('get_servers');
      setServers(list);
    } catch (err) {
      console.error('Failed to load servers:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // Auto-refresh every 3 seconds to keep stats live
  useEffect(() => {
    const interval = setInterval(() => {
      refresh();
    }, 3000);
    return () => clearInterval(interval);
  }, [refresh]);

  const createServer = async (data) => {
    const result = await invoke('create_server', data);
    await refresh();
    return result;
  };

  const deleteServer = async (id) => {
    await invoke('delete_server', { id });
    // Clear logs for deleted server
    clearGlobalLogs(id);
    setConsoleLogsState(prev => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    await refresh();
  };

  const startServer = async (id) => {
    try {
      await invoke('start_server', { id });
      await refresh();
    } catch (err) {
      throw err;
    }
  };

  const stopServer = async (id) => {
    // Use stop_server command which updates status to stopping then stopped
    await invoke('stop_server', { id });
    // Poll for status updates
    const pollInterval = setInterval(async () => {
      await refresh();
      const server = servers.find(s => s.id === id);
      if (server && server.status === 'stopped') {
        clearInterval(pollInterval);
      }
    }, 1000);
    // Stop polling after 30 seconds max
    setTimeout(() => clearInterval(pollInterval), 30000);
  };

  const killServer = async (id) => {
    await invoke('stop_server', { id });
    await refresh();
  };

  const getServerLogs = useCallback((serverId) => {
    // Always check global state first for persistence across component remounts
    const globalLogs = getGlobalLogs(serverId);
    if (globalLogs && globalLogs.length > 0) {
      return globalLogs;
    }
    return consoleLogs[serverId] || [];
  }, [consoleLogs]);

  const appendServerLog = useCallback((serverId, entry) => {
    const dedupSet = logsRef.current.get(serverId) || new Set();
    if (!logsRef.current.has(serverId)) {
      logsRef.current.set(serverId, dedupSet);
    }
    const dedupKey = entry.text?.trim();
    if (dedupKey && dedupSet.has(dedupKey)) {
      return;
    }
    if (dedupKey) {
      dedupSet.add(dedupKey);
      setTimeout(() => dedupSet.delete(dedupKey), 100);
    }
    globalConsoleLogs.set(serverId, [...(globalConsoleLogs.get(serverId) || []), entry]);
    setConsoleLogsState(prev => ({
      ...prev,
      [serverId]: [...(prev[serverId] || []), entry]
    }));
  }, []);

  return { 
    servers, loading, refresh, 
    createServer, deleteServer, startServer, stopServer, killServer,
    getServerLogs, appendServerLog, consoleLogs 
  };
}
