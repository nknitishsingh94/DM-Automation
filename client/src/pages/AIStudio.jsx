import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { 
  Save, CheckCircle, Send, RotateCcw, Target, Zap, ShieldCheck, Heart
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL } from '../config';
import { useAuth } from '../context/AuthContext';
import toast, { Toaster } from 'react-hot-toast';
import TypingDots from '../components/TypingDots';
import '../styles/theme.css';
import '../styles/AIStudio.css';

const INITIAL_CHAT_GREETING = {
  role: 'ai',
  text: 'Identity verified. AI Neural Link established. How can I assist you today?'
};

export default function AIStudio() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [testMessage, setTestMessage] = useState('');
  const [chatHistory, setChatHistory] = useState([INITIAL_CHAT_GREETING]);
  const [isTyping, setIsTyping] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  const [portalTarget, setPortalTarget] = useState(null);
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' ? window.innerWidth < 1024 : false);
  const chatEndRef = useRef(null);

  useEffect(() => {
    setPortalTarget(document.getElementById('topbar-actions-portal'));
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [chatHistory, isTyping]);

  const personas = [
    { id: 'pro', name: 'Professional', icon: <ShieldCheck size={18} />, tone: 'Expert, efficient, and serious', prompt: 'You are a high-level executive assistant. Your goal is to solve problems quickly and use professional language.' },
    { id: 'friendly', name: 'Friendly', icon: <Heart size={18} />, tone: 'Warm, welcoming, and helpful', prompt: 'You are a friendly concierge. Use warm greetings, emojis, and make the customer feel valued.' },
    { id: 'sales', name: 'Sales Closer', icon: <Zap size={18} />, tone: 'Persuasive, energetic, and direct', prompt: 'You are a master salesperson. Focus on benefits, create urgency, and guide the user toward a purchase.' }
  ];

  const [aiSettings, setAiSettings] = useState({
    aiName: 'Zen Assistant',
    aiTone: 'Warm, welcoming, and helpful',
    aiKnowledgeBase: 'We are a SaaS company providing DM automation.',
    aiTemperature: 0.7,
    aiFallbackMessage: 'I am not sure about that, please contact human support.',
    aiHumanEscalation: false
  });

  const applyPersona = (p) => {
    setAiSettings(prev => ({
      ...prev,
      aiTone: p.tone,
      aiKnowledgeBase: p.prompt
    }));
    toast.success(`Applied ${p.name} persona!`);
  };

  useEffect(() => {
    const token = localStorage.getItem('insta_agent_token');
    const workspaceId = localStorage.getItem('active_workspace_id') || '';
    fetch(`${API_BASE_URL}/api/settings`, {
      headers: {
        'Authorization': `Bearer ${token}`,
        ...(workspaceId ? { 'x-workspace-id': workspaceId } : {})
      }
    })
      .then(async res => {
        if (res.status === 401) { logout(); navigate('/login'); return null; }
        return res.json();
      })
      .then(data => {
        if (data && !data.error) {
          setAiSettings({
            aiName: data.aiName || 'Zen Assistant',
            aiTone: data.aiTone || 'Warm, welcoming, and helpful',
            aiKnowledgeBase: data.aiKnowledgeBase || 'We are a SaaS company providing DM automation.',
            aiTemperature: data.aiTemperature !== undefined && data.aiTemperature !== null ? Number(data.aiTemperature) : 0.7,
            aiFallbackMessage: data.aiFallbackMessage || 'Contact support for more help.',
            aiHumanEscalation: !!data.aiHumanEscalation
          });
        }
      })
      .catch(err => console.error('Error loading AI settings:', err));
  }, []);

  const handleTestChat = async (e) => {
    e.preventDefault();
    const outgoing = testMessage.trim();
    if (!outgoing || isTyping) return;

    setChatHistory(prev => [...prev, { role: 'user', text: outgoing }]);
    setTestMessage('');
    setIsTyping(true);

    try {
      const token = localStorage.getItem('insta_agent_token');
      const workspaceId = localStorage.getItem('active_workspace_id') || '';
      const res = await fetch(`${API_BASE_URL}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          ...(workspaceId ? { 'x-workspace-id': workspaceId } : {})
        },
        body: JSON.stringify({ message: outgoing, settings: aiSettings })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI test failed');
      setChatHistory(prev => [...prev, { role: 'ai', text: data.reply || 'Connection established, but no data received.' }]);
    } catch (err) {
      toast.error(err.message || 'AI Link unstable. Check connection.');
      setChatHistory(prev => [...prev, { role: 'ai', text: 'Unable to reach AI service right now. Please try again.' }]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const token = localStorage.getItem('insta_agent_token');
      const workspaceId = localStorage.getItem('active_workspace_id') || '';
      const res = await fetch(`${API_BASE_URL}/api/settings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          ...(workspaceId ? { 'x-workspace-id': workspaceId } : {})
        },
        body: JSON.stringify({ ...aiSettings, _platform: 'ai_studio' })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to sync settings');
      toast.success('Agent updated!');
      setShowSaved(true);
      setTimeout(() => setShowSaved(false), 3000);
    } catch (err) {
      toast.error(err.message || 'Failed to sync settings');
    } finally {
      setIsSaving(false);
    }
  };

  const activePortalTarget = portalTarget || (typeof document !== 'undefined' ? document.getElementById('topbar-actions-portal') : null);

  return (
    <div className="studio-container studio-shell">
      <Toaster position="top-right" />

      {activePortalTarget && createPortal(
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {showSaved && (
            <span className="mobile-hide" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.78rem', fontWeight: '700', color: '#10b981' }}>
              <CheckCircle size={14} /> Saved
            </span>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            style={{
              background: '#8b5cf6',
              color: 'white',
              border: 'none',
              borderRadius: '10px',
              padding: isMobile ? '7px 12px' : '8px 16px',
              fontSize: isMobile ? '0.8rem' : '0.85rem',
              fontWeight: '700',
              cursor: isSaving ? 'wait' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              whiteSpace: 'nowrap',
              boxShadow: '0 4px 12px rgba(139, 92, 246, 0.28)',
              opacity: isSaving ? 0.75 : 1,
              transition: 'all 0.2s ease'
            }}
            onMouseOver={(e) => { if (!isSaving) e.currentTarget.style.background = '#7c3aed'; }}
            onMouseOut={(e) => { e.currentTarget.style.background = '#8b5cf6'; }}
          >
            <Save size={15} />
            <span>{isSaving ? 'Updating...' : 'Update Agent'}</span>
          </button>
        </div>,
        activePortalTarget
      )}

      <div className="studio-grid" style={{ 
        display: 'grid',
        gridTemplateColumns: isMobile ? '1fr' : 'minmax(0, 1fr) 380px', 
        gap: isMobile ? '20px' : '28px',
        alignItems: 'start'
      }}>
        
        {/* LEFT: Training Config */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: isMobile ? '16px' : '24px', minWidth: 0 }}>
          
          <div className="studio-glass-card">
            <h3 style={{ fontSize: '1.05rem', fontWeight: '800', marginTop: 0, marginBottom: '18px', display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-main)' }}>
              <Target size={18} color="#8b5cf6" /> Choose Agent Persona
            </h3>
            <div className="persona-grid">
              {personas.map(p => {
                const currentTone = (aiSettings.aiTone || '').trim().toLowerCase();
                const isPersonaActive = currentTone === p.tone.toLowerCase() || currentTone.includes(p.name.toLowerCase());
                return (
                  <div 
                    key={p.id} 
                    className={`persona-option ${isPersonaActive ? 'active' : ''}`}
                    onClick={() => applyPersona(p)}
                  >
                    <div style={{ marginBottom: '8px', color: '#8b5cf6', display: 'flex', justifyContent: 'center' }}>{p.icon}</div>
                    <div style={{ fontSize: isMobile ? '0.78rem' : '0.85rem', fontWeight: '800', lineHeight: '1.2' }}>{p.name}</div>
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '16px', marginBottom: '18px' }}>
              <div style={{ minWidth: 0 }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase' }}>Agent Identity</label>
                <input 
                  className="training-input"
                  value={aiSettings.aiName}
                  onChange={e => setAiSettings({ ...aiSettings, aiName: e.target.value })}
                  placeholder="e.g. Zen Assistant"
                />
              </div>
              <div style={{ minWidth: 0 }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase' }}>Vocal Tone</label>
                <input 
                  className="training-input"
                  value={aiSettings.aiTone}
                  onChange={e => setAiSettings({ ...aiSettings, aiTone: e.target.value })}
                  placeholder="e.g. Friendly, professional"
                />
              </div>
            </div>

            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)', marginBottom: '8px', textTransform: 'uppercase' }}>Knowledge Base & Context</label>
            <textarea 
              className="training-input"
              rows={isMobile ? 5 : 7}
              value={aiSettings.aiKnowledgeBase}
              onChange={e => setAiSettings({ ...aiSettings, aiKnowledgeBase: e.target.value })}
              placeholder="Tell the AI who you are and what your business does..."
            />
          </div>

          <div className="studio-glass-card">
             <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
                <div>
                  <h4 style={{ margin: 0, fontWeight: '800', color: 'var(--text-main)' }}>Neural Creativity</h4>
                  <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>Higher values make the bot more creative.</p>
                </div>
                <div style={{ fontSize: '1.4rem', fontWeight: '900', color: '#8b5cf6', flexShrink: 0 }}>{Number(aiSettings.aiTemperature || 0).toFixed(1)}</div>
             </div>
             <input 
                type="range" min="0" max="1" step="0.1" 
                value={aiSettings.aiTemperature} 
                onChange={e => setAiSettings({ ...aiSettings, aiTemperature: parseFloat(e.target.value) })}
                style={{ width: '100%', marginTop: '14px', accentColor: '#8b5cf6' }}
             />
          </div>

        </div>

        {/* RIGHT: Live Simulator */}
        <div className="simulator-wrap" style={{ width: '100%' }}>
          <div className="simulator-top" style={{ justifyContent: 'space-between' }}>
             <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
               <div style={{ width: '8px', height: '8px', background: '#10b981', borderRadius: '50%' }}></div>
               <div style={{ fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)' }}>LIVE NEURAL INTERFACE</div>
             </div>
             <button
               type="button"
               onClick={() => setChatHistory([INITIAL_CHAT_GREETING])}
               title="Reset test conversation"
               style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.72rem', fontWeight: '700', padding: '4px 6px', borderRadius: '6px' }}
             >
               <RotateCcw size={13} /> Reset
             </button>
          </div>
          
          <div style={{ flex: 1, overflowY: 'auto', padding: isMobile ? '16px' : '22px', display: 'flex', flexDirection: 'column', gap: '14px', minHeight: 0 }}>
            {chatHistory.map((msg, idx) => (
              <div key={idx} className={msg.role === 'user' ? 'chat-bubble-user' : 'chat-bubble-ai'}>
                {msg.text}
              </div>
            ))}
            {isTyping && (
              <div className="chat-bubble-ai" style={{ width: '60px', display: 'flex', justifyContent: 'center' }}>
                <TypingDots color="var(--text-muted)" />
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <form onSubmit={handleTestChat} style={{ padding: isMobile ? '12px' : '16px', background: 'var(--sidebar-bg)', borderTop: '1px solid var(--border-subtle)', display: 'flex', gap: '10px', alignItems: 'center' }}>
            <input 
              className="training-input"
              value={testMessage}
              onChange={e => setTestMessage(e.target.value)}
              placeholder="Test your AI here..."
              style={{ flex: 1, minWidth: 0, border: '1px solid var(--border-subtle)', background: 'var(--bg-card)', color: 'var(--text-main)' }}
            />
            <button type="submit" disabled={!testMessage.trim() || isTyping} style={{ background: '#8b5cf6', border: 'none', width: '44px', height: '44px', flexShrink: 0, borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', cursor: (!testMessage.trim() || isTyping) ? 'not-allowed' : 'pointer', opacity: (!testMessage.trim() || isTyping) ? 0.6 : 1 }}>
               <Send size={18} />
            </button>
          </form>
        </div>

      </div>
    </div>
  );
}
