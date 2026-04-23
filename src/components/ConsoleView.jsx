import React, { useState, useRef, useEffect } from 'react';
import {
  Send, X, Terminal as TerminalIcon, Users, Cpu, HardDrive, Gauge, Wifi,
} from 'lucide-react';
import { invoke } from '../lib/tauriCmd';

export default function ConsoleView({ server, onClose }) {
  const [logs, setLogs] = useState([]);
  const [command, setCommand] = useState('');
  const [commandHistory, setCommandHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const logsEndRef = useRef(null);
  const logsContainerRef = useRef(null);
  const inputRef = useRef(null);

  // Load initial logs
  useEffect(() => {
    (async () => {
      const consoleLogs = await invoke('get_console_logs', { id: server.id });
      setLogs(consoleLogs.map((text, i) => ({ id: i, text, timestamp: new Date().toISOString() })));
    })();
  }, [server.id]);

  // Track if user has manually scrolled up
  const userScrolledRef = useRef(false);
  
  const handleScroll = () => {
    const container = logsContainerRef.current;
    if (!container) return;
    const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 100;
    userScrolledRef.current = !isNearBottom;
  };

  // Auto-scroll (only if user hasn't manually scrolled up)
  useEffect(() => {
    const container = logsContainerRef.current;
    if (!container || !logsEndRef.current) return;
    if (!userScrolledRef.current) {
      container.scrollTop = container.scrollHeight;
    }
  }, [logs]);

  const sendCommand = async () => {
    if (!command.trim()) return;
    const cmd = command.trim();
    setCommand('');

    // Add to history
    setCommandHistory(prev => [cmd, ...prev.slice(0, 49)]);
    setHistoryIndex(-1);

    // Append user-sent command
    const newLog = { id: Date.now(), text: `> ${cmd}`, isCommand: true };
    setLogs(prev => [...prev, newLog]);

    // Execute
    try {
      const result = await invoke('send_command', { id: server.id, command: cmd });
      if (result?.output) {
        const resultLines = result.output.split('\n').filter(l => !l.startsWith('> '));
        resultLines.forEach((line, i) => {
          setLogs(prev => [...prev, { id: Date.now() + i + 1, text: line }]);
        });
      }
    } catch (err) {
      setLogs(prev => [...prev, { id: Date.now() + 1, text: `[ERROR] ${err.message}`, isError: true }]);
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
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-6 animate-in fade-in duration-200">
      <div className="w-full max-w-4xl h-[80vh] bg-[var(--app-bg)] border border-[var(--border-subtle)] rounded-2xl flex flex-col shadow-2xl overflow-hidden transition-colors duration-300">
        
        {/* Console Header */}
        <div className="flex items-center justify-between px-5 py-3 bg-[var(--card-bg)] border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-mw/10 flex items-center justify-center">
              <TerminalIcon size={16} className="text-mw" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">{server.name}</h3>
              <p className="text-[10px] text-[var(--text-secondary)] font-mono opacity-60">
                {server.platform} {server.version} {server.pid ? `• PID: ${server.pid}` : ''}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            {/* Quick stats */}
            <div className="hidden md:flex items-center gap-4 text-[11px] text-[var(--text-secondary)] font-mono">
              <span className="flex items-center gap-1"><Cpu size={11} /> {server.cpuPercent}%</span>
              <span className="flex items-center gap-1"><HardDrive size={11} /> {server.ramUsedMb}MB</span>
              <span className="flex items-center gap-1"><Users size={11} /> {server.players}/{server.maxPlayers}</span>
              <span className="flex items-center gap-1"><Gauge size={11} /> {server.tps} TPS</span>
            </div>
            <button onClick={onClose} className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/5 rounded-lg transition-all">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Log output area */}
        <div ref={logsContainerRef} onScroll={handleScroll} className="flex-1 overflow-y-auto p-4 bg-[var(--item-bg)] font-mono text-[12px] leading-relaxed space-y-0.5">
          {logs.map((log) => (
            <div key={log.id} className={`${colorize(log.text)} break-all py-0.5 px-2 rounded hover:bg-black/5 dark:hover:bg-white/5 transition-colors`}>
              {log.text}
            </div>
          ))}
          <div ref={logsEndRef} />
        </div>

        {/* Command input */}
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
            className="p-2 rounded-lg bg-mw/10 text-mw hover:bg-mw/20 disabled:opacity-30 transition-all"
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
