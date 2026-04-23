import React, { useState } from 'react';
import { Key, ArrowRight, Zap, Loader2, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';

export default function Login({ onLogin }) {
  const [apiKey, setApiKey] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const key = apiKey.trim();
    if (!key) {
      toast.error('กรุณากรอก API Key');
      return;
    }
    
    if (!key.startsWith('mw_live_') && !key.startsWith('mw_test_')) {
      toast.error('รูปแบบ API Key ไม่ถูกต้อง (ต้องขึ้นต้นด้วย mw_live_ หรือ mw_test_)');
      return;
    }
    
    setLoading(true);
    
    // Simulate verification (in the future, this will ping Mineway-web's /api/client/verify endpoint)
    setTimeout(() => {
       setLoading(false);
       
       // Extract a pseudo-username from the key for display purposes
       const shortKey = key.substring(0, 15) + '...';
       
       onLogin({ 
          email: 'api-user@mineway.cloud', 
          name: 'Developer', 
          plan: 'Pro', 
          apiKey: key
       });
       
       toast.success(`เชื่อมต่อ API Key สำเร็จ!`, { icon: '🔑' });
    }, 1000);
  };

  return (
    <div className="relative min-h-screen bg-[var(--app-bg)] flex items-center justify-center p-6 overflow-hidden transition-colors duration-300">
      
      {/* Background decorations */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-mw opacity-[0.1] blur-[100px] rounded-full pointer-events-none"></div>
      
      {/* Login Card */}
      <div className="relative w-full max-w-md animate-fade-up">
        
        <div className="text-center mb-8">
          <div className="mx-auto w-16 h-16 bg-gradient-to-br from-mw to-[#0fc773] rounded-2xl flex items-center justify-center shadow-[0_0_30px_rgba(16,217,126,0.3)] mb-6 animate-float">
            <Zap size={32} className="text-mw-dark" fill="currentColor" />
          </div>
          <h1 className="text-3xl font-extrabold text-[var(--text-primary)] tracking-tight mb-2">Connect to Mineway</h1>
          <p className="text-[var(--text-secondary)]">ระบุ API Key เพื่อเชื่อมต่อและจัดการ Tunnel อัตโนมัติ</p>
        </div>

        <div className="glass-card rounded-[24px] p-8 shadow-2xl">
          <form onSubmit={handleSubmit} className="space-y-6">
            
            <div className="space-y-2">
              <label className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-widest pl-1">Mineway API Key</label>
              <div className="relative">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] opacity-50">
                  <Key size={18} />
                </div>
                <input 
                  type="text" 
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="mw_live_xxxxxxxxxxxxxxxxxxxx"
                  className="w-full bg-[var(--app-bg)] border border-[var(--border-subtle)] rounded-xl py-4 pl-12 pr-4 text-[var(--text-primary)] placeholder:text-gray-600 focus:border-mw focus:shadow-[0_0_15px_rgba(16,217,126,0.15)] outline-none transition-all font-mono text-sm font-bold"
                  autoFocus
                />
              </div>
              <div className="flex justify-between pt-1">
                 <div className="flex items-center gap-1.5 text-xs text-mw font-bold">
                    <ShieldCheck size={14} /> <span>เข้ารหัสและจัดเก็บในเครื่องเท่านั้น</span>
                 </div>
              </div>
            </div>

            <button 
              type="submit" 
              disabled={loading}
              className="w-full btn-primary !py-4"
            >
              {loading ? (
                <><Loader2 size={18} className="animate-spin" /> Verifying Key...</>
              ) : (
                <>Connect <ArrowRight size={18} className="group-hover:translate-x-1 transition-transform" /></>
              )}
            </button>
            
          </form>
          
          <div className="mt-6 text-center text-xs text-[var(--text-secondary)]">
            ดู API Key ของคุณได้ที่ <a href="https://mineway.cloud/overview" target="_blank" rel="noreferrer" className="text-mw font-bold hover:underline">หน้า Dashboard ของ Mineway</a>
          </div>
        </div>
      </div>
    </div>
  );
}
