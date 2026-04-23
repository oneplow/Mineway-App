import React from 'react';
import { Minus, X, Square, Terminal } from 'lucide-react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { useModal } from './ModalProvider';

export default function TitleBar({ title = 'Mineway Manager' }) {
  const { showAlert } = useModal();

  const handleMinimize = async () => {
    try {
      const window = getCurrentWindow();
      await window.minimize();
    } catch (err) {
      showAlert('Permission Error', 'Window minimize not allowed. Please check app permissions.');
    }
  };

  const handleMaximize = async () => {
    try {
      const window = getCurrentWindow();
      const isMaximized = await window.isMaximized();
      if (isMaximized) {
        await window.unmaximize();
      } else {
        await window.maximize();
      }
    } catch (err) {
      showAlert('Permission Error', 'Window maximize not allowed. Please check app permissions.');
    }
  };

  const handleClose = async () => {
    try {
      const window = getCurrentWindow();
      await window.close();
    } catch (err) {
      showAlert('Permission Error', 'Window close not allowed. Please check app permissions.');
    }
  };

  return (
    <div 
      data-tauri-drag-region
      className="h-[36px] flex items-center justify-between px-3 bg-[var(--card-bg)] border-b border-[var(--border-subtle)] select-none"
      style={{ WebkitAppRegion: 'drag' }}
    >
      {/* Left - Logo & Title */}
      <div className="flex items-center gap-2" data-tauri-drag-region>
        <div className="w-5 h-5 rounded bg-[#10D97E] flex items-center justify-center">
          <Terminal size={12} className="text-white" />
        </div>
        <span className="text-xs font-bold text-[var(--text-primary)]">{title}</span>
      </div>

      {/* Right - Window Controls */}
      <div className="flex items-center gap-1" style={{ WebkitAppRegion: 'no-drag' }}>
        <button
          onClick={handleMinimize}
          className="w-10 h-7 flex items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-white/10 hover:text-[var(--text-primary)] transition-colors"
          title="Minimize"
        >
          <Minus size={14} />
        </button>
        <button
          onClick={handleMaximize}
          className="w-10 h-7 flex items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-white/10 hover:text-[var(--text-primary)] transition-colors"
          title="Maximize"
        >
          <Square size={11} />
        </button>
        <button
          onClick={handleClose}
          className="w-10 h-7 flex items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-red-500/20 hover:text-red-400 transition-colors"
          title="Close"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
