import React, { useState, useEffect } from 'react';
import {
  Folder, File, FileText, ChevronRight, CornerUpLeft,
  Search, Trash2, Edit3, X, Save, RefreshCw, FileArchive, Settings
} from 'lucide-react';
import { invoke } from '../lib/tauriCmd';
import { useModal } from './ModalProvider';

function getFileIcon(filename, isDir) {
  if (isDir) return <Folder className="text-[#00b4db]" size={20} fill="currentColor" fillOpacity={0.2} />;
  const ext = filename.split('.').pop().toLowerCase();
  
  if (['properties', 'yml', 'yaml', 'json', 'txt'].includes(ext)) {
    return <Settings className="text-amber-400" size={20} />;
  }
  if (['jar', 'zip', 'tar', 'gz'].includes(ext)) {
    return <FileArchive className="text-emerald-400" size={20} />;
  }
  return <FileText className="text-[var(--text-secondary)]" size={20} />;
}

function formatBytes(bytes, decimals = 2) {
  if (!+bytes) return '0 Bytes';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export default function FileManagerView({ server }) {
  const { showAlert, showConfirm } = useModal();
  const [currentPath, setCurrentPath] = useState('/');
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Editor State
  const [editingFile, setEditingFile] = useState(null); // { path: '', name: '', content: '' }
  const [isSaving, setIsSaving] = useState(false);

  const fetchFiles = async (targetPath) => {
    setLoading(true);
    try {
      const data = await invoke('list_server_files', { id: server.id, path: targetPath });
      setFiles(data || []);
      setCurrentPath(targetPath);
    } catch (err) {
      console.error('Failed to load files', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFiles('/');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [server.id]);

  const handleNavigate = (folderPath) => {
    fetchFiles(folderPath);
  };

  const handleNavigateUp = () => {
    if (currentPath === '/') return;
    const parts = currentPath.split('/').filter(Boolean);
    parts.pop();
    const newPath = parts.length === 0 ? '/' : '/' + parts.join('/');
    fetchFiles(newPath);
  };

  const handleOpenFile = async (file) => {
    setLoading(true);
    try {
      const content = await invoke('read_server_file', { id: server.id, filePath: file.path });
      setEditingFile({ path: file.path, name: file.name, content: content });
    } catch (err) {
      console.error('Failed to read file', err);
      showAlert('Error', 'Cannot read this file.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveFile = async () => {
    if (!editingFile) return;
    setIsSaving(true);
    try {
      await invoke('write_server_file', { id: server.id, filePath: editingFile.path, content: editingFile.content });
      setEditingFile(null); // Close editor after saving
      fetchFiles(currentPath); // Refresh
    } catch (err) {
      console.error('Failed to save file', err);
      showAlert('Error', 'Save failed. Please check permissions.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteFile = (e, file) => {
    e.stopPropagation();
    showConfirm('Delete File', `Are you sure you want to delete ${file.name}?`, {
      confirmStyle: 'danger',
      onConfirm: async () => {
        setLoading(true);
        try {
          await invoke('delete_server_file', { id: server.id, filePath: file.path });
          fetchFiles(currentPath);
        } catch (err) {
          console.error('Failed to delete', err);
        } finally {
          setLoading(false);
        }
      }
    });
  };

  const breadcrumbs = currentPath.split('/').filter(Boolean);

  // Sorted: Folders first, alphabetical
  const filteredFiles = files
    .filter(f => f.name.toLowerCase().includes(searchQuery.toLowerCase()))
    .sort((a, b) => {
      // Directories first
      if (a.isDir && !b.isDir) return -1;
      if (!a.isDir && b.isDir) return 1;
      return a.name.localeCompare(b.name);
    });

  if (editingFile) {
    return (
      <div className="w-full h-full flex flex-col relative z-20 animate-fade-in bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-[20px] overflow-hidden">
        {/* Editor Header */}
        <div className="flex items-center justify-between p-4 border-b border-[var(--border-subtle)] bg-[var(--card-bg)]">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setEditingFile(null)} 
              className="w-8 h-8 rounded-full bg-black/5 flex flex-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-black/10 transition-all items-center justify-center"
            >
              <X size={18} />
            </button>
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">{editingFile.name}</h3>
              <p className="text-[10px] text-[var(--text-secondary)] font-mono opacity-60 uppercase">{editingFile.path}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={handleSaveFile}
              disabled={isSaving}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black rounded-lg text-sm font-extrabold transition-all shadow-[0_4px_15px_rgba(16,217,126,0.3)] disabled:opacity-50"
            >
              {isSaving ? <RefreshCw className="animate-spin" size={16} /> : <Save size={16} />}
              Save
            </button>
          </div>
        </div>
        
        {/* Editor Body */}
        <div className="flex-1 p-0 relative">
          <textarea
            value={editingFile.content}
            onChange={(e) => setEditingFile(prev => ({ ...prev, content: e.target.value }))}
            className="w-full h-full p-4 bg-transparent text-[var(--text-primary)] font-mono text-sm leading-relaxed outline-none resize-none"
            spellCheck={false}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col animate-fade-in relative z-20">
      
      {/* File Manager Toolbar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 gap-4">
        {/* Breadcrumb Path */}
        <div className="flex items-center text-sm overflow-x-auto whitespace-nowrap bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 max-w-full">
          <button 
            onClick={() => handleNavigate('/')} 
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-bold transition-colors flex items-center gap-1.5"
          >
            <Folder size={16} /> root
          </button>
          {breadcrumbs.map((part, idx) => {
            const pathSoFar = '/' + breadcrumbs.slice(0, idx + 1).join('/');
            return (
              <React.Fragment key={pathSoFar}>
                <ChevronRight size={14} className="text-[var(--text-secondary)] opacity-50 mx-2" />
                <button 
                  onClick={() => handleNavigate(pathSoFar)}
                  className={`font-bold transition-colors hover:text-[var(--text-primary)] ${idx === breadcrumbs.length - 1 ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}
                >
                  {part}
                </button>
              </React.Fragment>
            );
          })}
        </div>

        {/* Toolbar Actions */}
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]" size={16} />
            <input 
              type="text" 
              placeholder="Search files..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-4 py-2.5 text-sm font-bold text-[var(--text-primary)] outline-none focus:border-mw transition-all"
            />
          </div>
          <button 
            onClick={() => fetchFiles(currentPath)}
            className="p-2.5 bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-xl text-[var(--text-secondary)] hover:text-white transition-all shadow-[0_4px_15px_rgba(0,0,0,0.1)] hover:-translate-y-0.5"
            title="Refresh Directory"
          >
            <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* File List Grid */}
      <div className="glass-card rounded-[20px] flex-1 overflow-hidden flex flex-col border border-[var(--border-subtle)] relative z-20">
        
        {/* Header Row */}
        <div className="grid grid-cols-[1fr_100px_150px_60px] gap-4 px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--item-bg)] text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">
          <div>Name</div>
          <div className="hidden sm:block text-right">Size</div>
          <div className="hidden sm:block text-right">Modified</div>
          <div className="text-right">Actions</div>
        </div>

        {/* Loading Overlay */}
        {loading && (
          <div className="absolute inset-0 bg-[var(--app-bg)]/50 backdrop-blur-sm z-30 flex items-center justify-center">
            <RefreshCw className="animate-spin text-mw" size={24} />
          </div>
        )}

        {/* Files Content */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-2 relative z-20">
          {currentPath !== '/' && (
            <div 
              onClick={handleNavigateUp}
              className="grid grid-cols-[1fr_60px] sm:grid-cols-[1fr_100px_150px_60px] gap-4 px-4 py-3 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer items-center transition-all group"
            >
              <div className="flex items-center gap-3 text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] font-bold">
                <CornerUpLeft size={18} className="text-[var(--text-secondary)] opacity-50" />
                <span>..</span>
              </div>
              <div className="hidden sm:block"></div>
              <div className="hidden sm:block"></div>
              <div></div>
            </div>
          )}

          {filteredFiles.map((file) => (
            <div 
              key={file.path}
              onClick={() => file.isDir ? handleNavigate(file.path) : handleOpenFile(file)}
              className="grid grid-cols-[1fr_60px] sm:grid-cols-[1fr_100px_150px_60px] gap-4 px-4 py-3 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer items-center transition-all group"
            >
              <div className="flex items-center gap-3 overflow-hidden">
                {getFileIcon(file.name, file.isDir)}
                <span className={`font-bold truncate text-sm ${file.isDir ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'}`}>
                  {file.name}
                </span>
              </div>
              
              <div className="hidden sm:block text-right text-xs text-[var(--text-secondary)] font-mono">
                {file.isDir ? '--' : formatBytes(file.size)}
              </div>
              
              <div className="hidden sm:block text-right text-xs text-[var(--text-secondary)]">
                {new Date(file.date).toLocaleDateString()}
              </div>
              
              <div className="flex justify-end items-center gap-2">
                <button 
                  onClick={(e) => handleDeleteFile(e, file)}
                  className="p-1.5 rounded-lg text-red-400 opacity-0 group-hover:opacity-100 hover:bg-red-500/20 transition-all font-bold"
                  title="Delete"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}

          {filteredFiles.length === 0 && !loading && (
            <div className="w-full text-center py-12">
              <Folder className="mx-auto text-[var(--text-secondary)] opacity-30 mb-3" size={48} />
              <p className="text-[var(--text-primary)] font-bold">This folder is empty.</p>
              <p className="text-[var(--text-secondary)] text-sm">Upload files or run the server to generate them.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
