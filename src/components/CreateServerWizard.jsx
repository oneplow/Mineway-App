import React, { useState, useEffect } from 'react';
import {
  ChevronLeft, ChevronRight, HardDrive, Server, Zap, Key,
  CheckCircle2, Download, Loader2, ArrowRight, ShieldCheck, Box,
  ChevronDown, Settings, Shield, FolderOpen
} from 'lucide-react';
import { open as openDialog } from '@tauri-apps/plugin-dialog';
import { PLATFORMS, RAM_OPTIONS } from '../lib/constants';
import { invoke } from '../lib/tauriCmd';
import { useModal } from './ModalProvider';

const STEPS = ['Platform', 'Version', 'Config', 'Tunnel', 'Confirm'];

export default function CreateServerWizard({ onCreated, onCancel, lang = 'th' }) {
  const t = {
    th: {
      createServer: 'สร้างเซิร์ฟเวอร์',
      stepOf: 'ขั้นตอนที่',
      of: 'จาก',
      chooseEngine: 'เลือกแพลตฟอร์มเซิร์ฟเวอร์',
      chooseEngineDesc: 'Mineway จะจัดการดาวน์โหลดไฟล์เซิร์ฟเวอร์มาไว้ในเครื่องของคุณอัตโนมัติ',
      selectVersion: 'เลือกเวอร์ชัน',
      selectVersionDesc: 'เลือกเวอร์ชันของตัวเกมที่ต้องการเปิดเซิร์ฟเวอร์',
      serverConfig: 'ตั้งค่าเซิร์ฟเวอร์',
      serverConfigDesc: 'ตั้งชื่อและจัดสรรทรัพยากรของเครื่องคุณให้เซิร์ฟเวอร์',
      serverName: 'ชื่อเซิร์ฟเวอร์',
      ram: 'การจัดสรรแรม (RAM)',
      maxSlots: 'จำนวนผู้เล่นสูงสุด',
      tunnelDesc: 'เชื่อมต่อเซิร์ฟเวอร์ในเครื่องของคุณ ออกสู่โลกภายนอกโดยไม่ต้อง Fix IP หรือ Forward Port',
      apiKey: 'คีย์ API Mineway',
      optional: '(ไม่บังคับ)',
      doLater: 'ไว้ทำทีหลัง',
      readyToDeploy: 'พร้อมสำหรับการติดตั้ง',
      readyToDeployDesc: 'ไฟล์ทั้งหมดจะถูกดาวน์โหลดและจัดเก็บในเครื่องของคุณ',
      svrName: 'ชื่อเซิร์ฟเวอร์',
      platformVer: 'แพลตฟอร์มและเวอร์ชัน',
      hardware: 'การจัดสรรทรัพยากร',
      tunnel: 'ทันเนลเครือข่าย',
      tunneled: 'เชื่อมต่อ Mineway Tunnel',
      localOnly: 'เฉพาะเครือข่ายภายใน',
      preparing: 'กำลังเตรียมสภาพแวดล้อม...',
      deploy: 'ติดตั้งในเครื่องนี้',
      back: 'ย้อนกลับ',
      next: 'ถัดไป',
      serverLocation: 'ตำแหน่งจัดเก็บเซิร์ฟเวอร์',
      choosePath: 'เลือกโฟลเดอร์',
      locationDesc: 'เลือกโฟลเดอร์ที่จะใช้เก็บไฟล์เซิร์ฟเวอร์ ระบบจะสร้างโฟลเดอร์ย่อยชื่อตามเซิร์ฟเวอร์ให้อัตโนมัติ',
      location: 'ตำแหน่ง',
      localData: 'เก็บข้อมูลในเครื่องเท่านั้น'
    },
    en: {
      createServer: 'Create Server',
      stepOf: 'Step',
      of: 'of',
      chooseEngine: 'Choose Server Engine',
      chooseEngineDesc: 'Mineway will automatically download the server files to your machine.',
      selectVersion: 'Select Version',
      selectVersionDesc: 'Choose the game version you want to run.',
      serverConfig: 'Server Configuration',
      serverConfigDesc: 'Name your server and allocate system resources.',
      serverName: 'Server Name',
      ram: 'Memory (RAM) Allocation',
      maxSlots: 'Max Player Slots',
      tunnelDesc: 'Connect your local server to the outside world without port forwarding or a fixed IP.',
      apiKey: 'Mineway API Key',
      optional: '(Optional)',
      doLater: "I'll do this later",
      readyToDeploy: 'Ready for local deployment',
      readyToDeployDesc: 'All files will be downloaded and stored on your machine.',
      svrName: 'Server Name',
      platformVer: 'Platform & Version',
      hardware: 'Hardware Allocation',
      tunnel: 'Network Tunnel',
      tunneled: 'Mineway Tunneled',
      localOnly: 'Local Only',
      preparing: 'Preparing Local Environment',
      deploy: 'Deploy to this computer',
      back: 'Back',
      next: 'Continue',
      localData: 'Local Data Only',
      serverLocation: 'Server Location',
      choosePath: 'Choose Folder',
      locationDesc: 'Choose the folder where server files will be stored. A subfolder named after your server will be created automatically.',
      location: 'Location'
    }
  }[lang] || {};
  const { showAlert } = useModal();
  const [step, setStep] = useState(0);
  const [versions, setVersions] = useState([]);
  const [creating, setCreating] = useState(false);

  const [form, setForm] = useState({
    name: 'Minecraft Server',
    platform: 'paper',
    version: '',
    ramMb: 2048,
    apiKey: '',
    maxPlayers: 20,
    port: 25565,
    gameMode: 'Survival',
    difficulty: 'Peaceful',
    viewDistance: 10,
    onlineMode: true,
    pvp: true,
    serverBaseDir: '',
  });

  useEffect(() => {
    (async () => {
      const v = await invoke('get_available_versions', { platform: form.platform });
      setVersions(v);
      setForm(prev => ({ ...prev, version: v[0] || '' }));
    })();
  }, [form.platform]);

  const canNext = () => {
    if (step === 0) return true;
    if (step === 1) return !!form.version;
    if (step === 2) return form.name.trim().length >= 2 && form.serverBaseDir.trim().length > 0;
    if (step === 3) return true; 
    return true;
  };

  const handleCreate = async () => {
    setCreating(true);
    try {
      // Build the full serverDir as baseDir/serverName
      const safeName = form.name.trim().replace(/[<>:"/\\|?*]/g, '_');
      const serverDir = form.serverBaseDir.replace(/[\\/]+$/, '') + '\\' + safeName;

      const result = await invoke('create_server', {
        name: form.name.trim(),
        platform: form.platform,
        version: form.version,
        apiKey: form.apiKey.trim(),
        ramMb: form.ramMb,
        maxPlayers: form.maxPlayers,
        serverDir: serverDir,
      });
      onCreated(result);
    } catch (err) {
      showAlert('Create Failed', err.toString());
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="w-full animate-fade-up relative z-10">
      
      <div className="mb-10 flex justify-between items-end">
        <div>
          <h2 className="text-4xl font-extrabold text-[var(--text-primary)] mb-2">{t.createServer}</h2>
          <p className="text-[var(--text-secondary)]">{t.stepOf} {step + 1} {t.of} {STEPS.length} — <span className="text-mw font-bold">{STEPS[step]}</span></p>
        </div>
      </div>

      {/* Modern Progress Bar */}
      <div className="flex gap-2 mb-10">
        {STEPS.map((s, i) => (
          <div key={s} className="flex-1 relative">
            <div className={`h-1.5 rounded-full transition-all duration-500 ease-out ${
              i < step ? 'bg-mw/50' : i === step ? 'bg-mw shadow-[0_0_10px_rgba(16,217,126,0.5)]' : 'bg-black/5'
            }`} />
          </div>
        ))}
      </div>

      <div className="glass-card rounded-[32px] p-8 min-h-[400px] shadow-[0_8px_32px_rgba(0,0,0,0.4)] relative overflow-hidden">
        
        {/* Local Storage Disclaimer for Step 0 */}
        {step === 0 && (
          <div className="absolute top-0 right-0 p-4 opacity-50 flex items-center gap-2 text-[10px] uppercase font-bold text-mw tracking-widest">
            <ShieldCheck size={14} /> {t.localData}
          </div>
        )}

        {/* ── Step 0: Platform ── */}
        {step === 0 && (
          <div className="animate-slide-in-r">
            <div className="mb-6">
              <h3 className="text-xl font-bold text-[var(--text-primary)]">{t.chooseEngine}</h3>
              <p className="text-sm text-[var(--text-secondary)] mt-1">{t.chooseEngineDesc}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {PLATFORMS.map(p => (
                <button
                  key={p.id}
                  onClick={() => setForm(prev => ({ ...prev, platform: p.id }))}
                  className={`text-left p-5 rounded-2xl border transition-all duration-300 flex items-start gap-4 ${
                    form.platform === p.id
                      ? 'bg-mw/10 border-mw/50 shadow-[0_0_20px_rgba(16,217,126,0.1)] -translate-y-1'
                      : 'bg-[var(--item-bg)] border-[var(--border-subtle)] hover:border-mw/30 hover:-translate-y-0.5'
                  }`}
                >
                  <div className={`text-3xl ${form.platform === p.id ? 'drop-shadow-[0_0_10px_rgba(16,217,126,0.5)]' : 'opacity-70'}`}>{p.icon}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-base font-bold ${form.platform === p.id ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}>{p.name}</span>
                      {p.tag && (
                        <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-widest ${
                          p.tag === 'RECOMMENDED' ? 'bg-mw/20 text-mw' : 'bg-blue-500/20 text-blue-400'
                        }`}>{p.tag}</span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{p.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ── Step 1: Version ── */}
        {step === 1 && (
          <div className="animate-slide-in-r">
            <div className="mb-6">
              <h3 className="text-xl font-bold text-[var(--text-primary)]">{t.selectVersion} — {PLATFORMS.find(p => p.id === form.platform)?.name}</h3>
              <p className="text-sm text-[var(--text-secondary)] mt-1">{t.selectVersionDesc}</p>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 max-h-[350px] overflow-y-auto pr-2">
              {versions.map((v, i) => (
                <button
                  key={v}
                  onClick={() => setForm(prev => ({ ...prev, version: v }))}
                  className={`py-3 px-4 rounded-xl border flex flex-col items-center justify-center font-mono text-sm font-bold transition-all relative overflow-hidden ${
                    form.version === v
                      ? 'bg-mw/10 border-mw/50 text-mw shadow-[0_0_15px_rgba(16,217,126,0.15)]'
                      : 'bg-[var(--item-bg)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-mw/30 hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span className="relative z-10">{v}</span>
                  {i === 0 && <span className="absolute top-0 right-0 z-10 block text-[9px] text-mw-dark font-bold font-sans tracking-widest bg-mw px-2 py-0.5 pt-1 rounded-bl-lg">LATEST</span>}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ── Step 2: Config ── */}
        {step === 2 && (
          <div className="animate-slide-in-r space-y-6">
            <div className="mb-2">
              <h3 className="text-xl font-bold text-[var(--text-primary)]">{t.serverConfig}</h3>
              <p className="text-sm text-[var(--text-secondary)] mt-1">{t.serverConfigDesc}</p>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-widest pl-1">{t.serverName}</label>
              <input
                type="text"
                value={form.name}
                onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
                placeholder="Minecraft Server"
                className="w-full bg-[var(--app-bg)] border border-[var(--border-subtle)] rounded-xl px-5 py-4 text-[var(--text-primary)] text-lg outline-none focus:border-mw transition-colors placeholder:text-gray-600 font-bold"
                autoFocus
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-widest pl-1">{t.ram}</label>
                <div className="bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-xl px-4 py-4 h-16 flex items-center">
                  <div className="flex items-center gap-3 w-full">
                    <span className="text-[var(--text-secondary)] font-bold text-xs">1G</span>
                    <input 
                      type="range" 
                      min="1024" 
                      max="16384" 
                      step="1024" 
                      value={form.ramMb} 
                      onChange={e => setForm(prev => ({...prev, ramMb: parseInt(e.target.value)}))}
                      className="flex-1 h-2 bg-white/10 rounded-lg appearance-none cursor-pointer accent-emerald-400" 
                    />
                    <span className="text-[var(--text-secondary)] font-bold text-xs">16G</span>
                    <div className="ml-2 flex items-center justify-center bg-emerald-500/10 text-emerald-400 font-extrabold text-sm rounded-lg w-12 h-8 border border-emerald-500/20">
                      {form.ramMb / 1024}G
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-widest pl-1">{t.maxSlots}</label>
                <input
                  type="number"
                  value={form.maxPlayers}
                  onChange={e => setForm(prev => ({ ...prev, maxPlayers: Math.max(1, parseInt(e.target.value) || 1) }))}
                  className="w-full bg-[var(--app-bg)] border border-[var(--border-subtle)] rounded-xl px-5 py-1 h-16 text-[var(--text-primary)] text-lg outline-none focus:border-mw transition-colors font-mono font-bold"
                />
              </div>
            </div>

            {/* Server Location Picker */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-widest pl-1">{t.serverLocation}</label>
              <p className="text-[11px] text-[var(--text-secondary)] pl-1 -mt-1">{t.locationDesc}</p>
              <div className="flex gap-3">
                <input
                  type="text"
                  value={form.serverBaseDir}
                  readOnly
                  placeholder="C:\Users\...\MinewayServers"
                  className="flex-1 bg-[var(--app-bg)] border border-[var(--border-subtle)] rounded-xl px-5 py-4 text-[var(--text-primary)] text-sm outline-none font-mono font-bold opacity-80 cursor-default"
                />
                <button
                  onClick={async () => {
                    try {
                      const selected = await openDialog({ directory: true, multiple: false, title: t.choosePath });
                      if (selected && selected !== null && selected !== '') {
                        setForm(prev => ({ ...prev, serverBaseDir: selected }));
                      }
                    } catch (err) {
                      showAlert('Error', 'Could not open folder picker.');
                    }
                  }}
                  className="px-5 py-4 bg-[var(--item-bg)] border border-[var(--border-subtle)] hover:border-mw/40 rounded-xl text-sm font-bold text-[var(--text-secondary)] hover:text-mw flex items-center gap-2 transition-all whitespace-nowrap"
                >
                  <FolderOpen size={16} /> {t.choosePath}
                </button>
              </div>
              {form.serverBaseDir && form.name.trim() && (
                <div className="text-[11px] text-mw font-mono bg-mw/5 border border-mw/10 px-3 py-2 rounded-lg mt-2">
                  → {form.serverBaseDir.replace(/[\\/]+$/, '')}{'\\' + form.name.trim().replace(/[<>:"/\\|?*]/g, '_')}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── Step 3: Tunnel ── */}
        {step === 3 && (
          <div className="animate-slide-in-r">
            <div className="mb-8 text-center pt-8">
              <div className="w-20 h-20 bg-gradient-to-tr from-mw to-blue-500 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-[0_10px_40px_rgba(16,217,126,0.3)] animate-float">
                <Zap size={40} className="text-mw-dark" fill="currentColor" />
              </div>
              <h3 className="text-2xl font-extrabold text-[var(--text-primary)]">Mineway Tunnel</h3>
              <p className="text-[var(--text-secondary)] mt-2 max-w-sm mx-auto">
                {t.tunnelDesc}
              </p>
            </div>

            <div className="max-w-md mx-auto space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-widest pl-1">
                  {t.apiKey} <span className="text-gray-500 font-normal normal-case">{t.optional}</span>
                </label>
                <div className="relative">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]"><Key size={18} /></div>
                  <input
                    type="text"
                    value={form.apiKey}
                    onChange={e => setForm(prev => ({ ...prev, apiKey: e.target.value }))}
                    placeholder="mw_live_xxxxxxxxxx..."
                    className="w-full bg-[var(--app-bg)] border border-[var(--border-subtle)] rounded-xl py-4 pl-12 pr-4 text-[var(--text-primary)] font-mono text-sm outline-none focus:border-mw focus:shadow-[0_0_15px_rgba(16,217,126,0.15)] transition-all placeholder:text-gray-600 font-bold"
                  />
                </div>
              </div>
              
              {!form.apiKey && (
                <button onClick={() => setStep(4)} className="w-full py-4 bg-transparent hover:bg-black/5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-xl text-sm font-bold transition-colors">
                  {t.doLater}
                </button>
              )}
            </div>
          </div>
        )}

        {/* ── Step 4: Confirm ── */}
        {step === 4 && (
          <div className="animate-slide-in-r">
            <div className="mb-6 flex items-center gap-3">
              <CheckCircle2 size={32} className="text-mw" />
              <div>
                <h3 className="text-2xl font-bold text-[var(--text-primary)]">{t.readyToDeploy}</h3>
                <p className="text-sm text-mw">{t.readyToDeployDesc}</p>
              </div>
            </div>

            <div className="bg-[var(--item-bg)] border border-[var(--border-subtle)] rounded-2xl p-6 mb-8 space-y-4">
              <div className="flex justify-between items-center text-sm border-b border-[var(--border-subtle)] pb-4">
                <span className="text-[var(--text-secondary)] font-medium">{t.svrName}</span>
                <span className="text-[var(--text-primary)] font-bold text-base">{form.name}</span>
              </div>
              <div className="flex justify-between items-center text-sm border-b border-[var(--border-subtle)] pb-4">
                <span className="text-[var(--text-secondary)] font-medium">{t.platformVer}</span>
                <div className="flex items-center gap-2">
                  <span className="text-[var(--text-primary)] font-bold">{PLATFORMS.find(p => p.id === form.platform)?.name} {form.version}</span>
                </div>
              </div>
              <div className="flex justify-between items-center text-sm border-b border-[var(--border-subtle)] pb-4">
                <span className="text-[var(--text-secondary)] font-medium">{t.hardware}</span>
                <span className="text-[var(--text-primary)] font-bold font-mono">{RAM_OPTIONS.find(r => r.value === form.ramMb)?.label} RAM / {form.maxPlayers} Slots</span>
              </div>
              <div className="flex justify-between items-center text-sm border-b border-[var(--border-subtle)] pb-4">
                <span className="text-[var(--text-secondary)] font-medium">{t.tunnel}</span>
                <div className={`px-3 py-1 rounded-full text-xs font-bold border ${form.apiKey ? 'bg-mw/10 text-mw border-mw/20' : 'bg-gray-500/10 text-gray-400 border-gray-500/20'}`}>
                  {form.apiKey ? t.tunneled : t.localOnly}
                </div>
              </div>
              <div className="flex justify-between items-start text-sm">
                <span className="text-[var(--text-secondary)] font-medium">{t.location}</span>
                <span className="text-[var(--text-primary)] font-bold font-mono text-xs text-right max-w-[60%] break-all">
                  {form.serverBaseDir.replace(/[\\/]+$/, '')}{'\\' + form.name.trim().replace(/[<>:"/\\|?*]/g, '_')}
                </span>
              </div>
            </div>

            <button
              onClick={handleCreate}
              disabled={creating}
              className="w-full bg-gradient-to-r from-mw to-[#0fc773] hover:from-[#13ed8b] hover:to-[#10d97e] text-mw-dark py-5 rounded-2xl font-extrabold text-lg transition-all shadow-[0_8px_30px_rgba(16,217,126,0.3)] hover:shadow-[0_8px_40px_rgba(16,217,126,0.4)] disabled:opacity-60 flex items-center justify-center gap-3 group relative overflow-hidden"
            >
              {creating && (
                <div className="absolute inset-0 bg-white/20 shimmer"></div>
              )}
              {creating ? (
                <><Loader2 size={24} className="animate-spin" /> กำลังดาวน์โหลด Server Engine...</>
              ) : (
                <><Box size={24} /> {t.deploy}</>
              )}
            </button>
          </div>
        )}

      </div>

      {/* Footer Nav */}
      <div className="flex justify-between mt-8 relative z-10 px-4">
        {step > 0 && step < 4 ? (
          <button
            onClick={() => setStep(s => s - 1)}
            className="btn-ghost !px-6 !py-3 !text-sm"
          >
            <ChevronLeft size={18} /> {t.back}
          </button>
        ) : <div />}

        {step < 4 && (
          <button
            onClick={() => setStep(s => s + 1)}
            disabled={!canNext()}
            className="btn-primary !px-8 !py-3 !text-sm ml-auto"
          >
            {t.next} <ChevronRight size={18} />
          </button>
        )}
      </div>

    </div>
  );
}
