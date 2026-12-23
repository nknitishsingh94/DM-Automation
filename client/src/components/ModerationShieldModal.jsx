import React, { useState, useEffect } from 'react';
import { ShieldAlert, ShieldCheck, Eye, EyeOff, Trash2, X, Sparkles, RefreshCw, AlertTriangle, CheckCircle2, Instagram, Facebook, Send } from 'lucide-react';
import { API_BASE_URL } from '../config';
import { useNotification } from '../App';

const CATEGORY_BADGES = {
  toxic: { label: 'Toxic / Hate', bg: '#fef2f2', color: '#dc2626', border: '#fecaca' },
  negative: { label: 'Negative', bg: '#fff7ed', color: '#ea580c', border: '#fed7aa' },
  spam: { label: 'Spam', bg: '#fefce8', color: '#ca8a04', border: '#fef08a' },
  links: { label: 'Promo Link', bg: '#fdf4ff', color: '#c026d3', border: '#f5d0fe' },
  blocked_keyword: { label: 'Blocked Word', bg: '#fff1f2', color: '#e11d48', border: '#fecdd3' },
  safe: { label: 'Safe', bg: '#ecfdf5', color: '#059669', border: '#a7f3d0' }
};

export default function ModerationShieldModal({ isOpen, onClose, testConfig = null }) {
  const { notify } = useNotification();
  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState({ totalBlocked: 0, toxicCount: 0, negativeCount: 0, spamCount: 0, todayCount: 0, activeRulesCount: 0 });
  const [loading, setLoading] = useState(true);
  const [platformFilter, setPlatformFilter] = useState('all');
  const [testInput, setTestInput] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('insta_agent_token');
      const res = await fetch(`${API_BASE_URL}/api/moderation/logs`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setLogs(Array.isArray(data.logs) ? data.logs : []);
        if (data.stats) setStats(data.stats);
      }
    } catch (err) {
      console.error('Failed to load moderation logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchLogs();
      setTestResult(null);
    }
  }, [isOpen]);

  const handleRunTest = async (sampleText = null) => {
    const textToTest = (sampleText !== null ? sampleText : testInput).trim();
    if (!textToTest) return;
    if (sampleText !== null) setTestInput(sampleText);

    setTesting(true);
    try {
      const token = localStorage.getItem('insta_agent_token');
      const res = await fetch(`${API_BASE_URL}/api/moderation/test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          text: textToTest,
          config: testConfig || {
            sensitivity: 'balanced',
            filterCategories: ['negative', 'toxic', 'spam', 'links'],
            blockedKeywords: 'fake, scam, fraud, spam, phishing, bot, trash, worst',
            allowKeywords: 'love, fire, sick edit, price, info, link',
            useAiFilter: true
          }
        })
      });
      const data = await res.json();
      if (res.ok && data.result) {
        setTestResult(data.result);
      } else {
        notify(data.error || 'Filter test failed', 'error');
      }
    } catch {
      notify('Network error testing comment filter', 'error');
    } finally {
      setTesting(false);
    }
  };

  const handleUnhide = async (logId) => {
    setBusyId(logId);
    try {
      const token = localStorage.getItem('insta_agent_token');
      const res = await fetch(`${API_BASE_URL}/api/moderation/logs/${logId}/unhide`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setLogs(prev => prev.map(l => l.id === logId ? { ...l, status: 'unhidden' } : l));
        notify(data.simulated ? 'Comment marked unhidden (simulated — no Meta token connected).' : 'Comment restored & visible on Instagram/Facebook!', 'success');
      } else {
        notify(data.error || 'Failed to unhide comment', 'error');
      }
    } catch {
      notify('Connection error while unhiding comment', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteLog = async (logId) => {
    setBusyId(logId);
    try {
      const token = localStorage.getItem('insta_agent_token');
      const res = await fetch(`${API_BASE_URL}/api/moderation/logs/${logId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        setLogs(prev => prev.filter(l => l.id !== logId));
        notify('Moderation log removed', 'success');
      }
    } catch {
      notify('Failed to remove log', 'error');
    } finally {
      setBusyId(null);
    }
  };

  if (!isOpen) return null;

  const filteredLogs = logs.filter(l => platformFilter === 'all' || (l.platform || 'instagram') === platformFilter);

  return (
    <div
      style={{
        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
        background: 'rgba(15, 23, 42, 0.7)', backdropFilter: 'blur(8px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 99999, padding: '20px'
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'var(--bg-card)', width: '100%', maxWidth: '880px', maxHeight: '88vh',
          borderRadius: '24px', border: '1px solid var(--border-subtle)',
          boxShadow: '0 25px 60px -15px rgba(0,0,0,0.35)',
          display: 'flex', flexDirection: 'column', overflow: 'hidden'
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ padding: '22px 28px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{ width: '44px', height: '44px', borderRadius: '14px', background: 'linear-gradient(135deg, #ef4444 0%, #7c3aed 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', flexShrink: 0 }}>
              <ShieldAlert size={22} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '800', color: 'var(--text-main)' }}>AI Comment Moderation Shield</h3>
              <p style={{ margin: '2px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Real-time toxic, negative & spam comment detection audit log and filter simulator
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              onClick={fetchLogs}
              style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--sidebar-bg)', color: 'var(--text-main)', fontSize: '0.8rem', fontWeight: '700', cursor: 'pointer' }}
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
            </button>
            <button
              onClick={onClose}
              style={{ width: '36px', height: '36px', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--sidebar-bg)', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Stats Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '12px' }}>
            <div style={{ padding: '14px 16px', borderRadius: '14px', background: '#fef2f2', border: '1px solid #fecaca' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase', color: '#dc2626' }}>Hidden Comments</div>
              <div style={{ fontSize: '1.5rem', fontWeight: '900', color: '#991b1b', marginTop: '4px' }}>{stats.totalBlocked}</div>
            </div>
            <div style={{ padding: '14px 16px', borderRadius: '14px', background: '#fff7ed', border: '1px solid #fed7aa' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase', color: '#ea580c' }}>Toxic & Negative</div>
              <div style={{ fontSize: '1.5rem', fontWeight: '900', color: '#9a3412', marginTop: '4px' }}>{stats.toxicCount + stats.negativeCount}</div>
            </div>
            <div style={{ padding: '14px 16px', borderRadius: '14px', background: '#fefce8', border: '1px solid #fef08a' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase', color: '#ca8a04' }}>Spam & Promo Links</div>
              <div style={{ fontSize: '1.5rem', fontWeight: '900', color: '#854d0e', marginTop: '4px' }}>{stats.spamCount}</div>
            </div>
            <div style={{ padding: '14px 16px', borderRadius: '14px', background: '#ecfdf5', border: '1px solid #a7f3d0' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase', color: '#059669' }}>Active Shield Rules</div>
              <div style={{ fontSize: '1.5rem', fontWeight: '900', color: '#065f46', marginTop: '4px' }}>{stats.activeRulesCount}</div>
            </div>
          </div>

          {/* Live Filter Simulator */}
          <div style={{ padding: '18px', borderRadius: '16px', background: 'var(--sidebar-bg)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', fontWeight: '800', color: 'var(--text-main)' }}>
                <Sparkles size={16} color="#7c3aed" /> Live Sentiment & Spam Test Bench
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {[
                  { label: 'Test Scam', text: 'Total scam! Check my link bit.ly/free-cash' },
                  { label: 'Test Toxic', text: 'Worst garbage page ever, complete idiot' },
                  { label: 'Test Safe', text: 'Sick edit!! Price please? 🔥' }
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleRunTest(preset.text)}
                    style={{ fontSize: '0.72rem', fontWeight: '700', padding: '4px 10px', borderRadius: '999px', border: '1px solid var(--border-subtle)', background: 'var(--bg-card)', color: 'var(--text-muted)', cursor: 'pointer' }}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '10px' }}>
              <input
                type="text"
                value={testInput}
                onChange={e => setTestInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleRunTest()}
                placeholder="Type any sample Instagram comment to test if AI Shield hides it..."
                style={{ flex: 1, padding: '10px 14px', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--bg-card)', color: 'var(--text-main)', outline: 'none', fontSize: '0.88rem' }}
              />
              <button
                type="button"
                disabled={testing || !testInput.trim()}
                onClick={() => handleRunTest()}
                style={{ padding: '10px 18px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)', color: 'white', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', opacity: testing || !testInput.trim() ? 0.6 : 1 }}
              >
                <Send size={14} /> {testing ? 'Checking...' : 'Test Filter'}
              </button>
            </div>
            {testResult && (
              <div style={{
                marginTop: '12px', padding: '12px 14px', borderRadius: '10px',
                background: testResult.shouldHide ? '#fef2f2' : '#ecfdf5',
                border: `1px solid ${testResult.shouldHide ? '#fecaca' : '#a7f3d0'}`,
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {testResult.shouldHide ? <EyeOff size={18} color="#dc2626" /> : <CheckCircle2 size={18} color="#059669" />}
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: '800', color: testResult.shouldHide ? '#991b1b' : '#065f46' }}>
                      {testResult.shouldHide ? 'AUTO-HIDDEN BY AI SHIELD' : 'ALLOWED (SAFE COMMENT)'}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: testResult.shouldHide ? '#b91c1c' : '#047857' }}>
                      {testResult.reason}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: '800', padding: '3px 9px', borderRadius: '999px', background: 'white', color: '#475569', border: '1px solid #cbd5e1', textTransform: 'uppercase' }}>
                    {testResult.category}
                  </span>
                  <span style={{ fontSize: '0.72rem', fontWeight: '700', padding: '3px 9px', borderRadius: '999px', background: 'white', color: '#475569', border: '1px solid #cbd5e1' }}>
                    {Math.round((testResult.confidence || 0.85) * 100)}% ({testResult.method})
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Filter Bar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ fontSize: '0.92rem', fontWeight: '800', color: 'var(--text-main)' }}>
              Recent Moderated Comments ({filteredLogs.length})
            </div>
            <div style={{ display: 'flex', gap: '6px' }}>
              {['all', 'instagram', 'facebook'].map((p) => (
                <button
                  key={p}
                  onClick={() => setPlatformFilter(p)}
                  style={{
                    padding: '5px 12px', borderRadius: '8px', fontSize: '0.78rem', fontWeight: '700', cursor: 'pointer',
                    border: '1px solid var(--border-subtle)',
                    background: platformFilter === p ? '#1e1b4b' : 'var(--bg-card)',
                    color: platformFilter === p ? 'white' : 'var(--text-muted)',
                    textTransform: 'capitalize'
                  }}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Logs List */}
          {loading ? (
            <div style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>Loading moderation activity...</div>
          ) : filteredLogs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '44px 20px', borderRadius: '16px', border: '1.5px dashed var(--border-subtle)', color: 'var(--text-muted)' }}>
              <ShieldCheck size={34} color="#10b981" style={{ margin: '0 auto 10px' }} />
              <div style={{ fontWeight: '800', fontSize: '1rem', color: 'var(--text-main)', marginBottom: '4px' }}>All Clean — No Hidden Comments Yet</div>
              <div style={{ fontSize: '0.84rem' }}>When your active Shield rule catches a toxic, negative, or spam comment, it will appear here with 1-click Unhide controls.</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {filteredLogs.map((log) => {
                const badge = CATEGORY_BADGES[log.category] || CATEGORY_BADGES.negative;
                const isUnhidden = log.status === 'unhidden';
                const isDeleted = log.status === 'deleted';
                return (
                  <div key={log.id} style={{ padding: '16px', borderRadius: '14px', border: '1px solid var(--border-subtle)', background: 'var(--sidebar-bg)', display: 'flex', justifyContent: 'space-between', gap: '16px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: '240px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
                        {log.platform === 'facebook' ? <Facebook size={14} color="#1d4ed8" /> : <Instagram size={14} color="#e11d48" />}
                        <span style={{ fontWeight: '800', fontSize: '0.88rem', color: 'var(--text-main)' }}>{log.sender}</span>
                        <span style={{ fontSize: '0.7rem', fontWeight: '800', padding: '2px 8px', borderRadius: '999px', background: badge.bg, color: badge.color, border: `1px solid ${badge.border}` }}>
                          {badge.label}
                        </span>
                        <span style={{
                          fontSize: '0.7rem', fontWeight: '800', padding: '2px 8px', borderRadius: '999px',
                          background: isUnhidden ? '#ecfdf5' : isDeleted ? '#fef2f2' : '#eef2ff',
                          color: isUnhidden ? '#059669' : isDeleted ? '#dc2626' : '#4f46e5'
                        }}>
                          {isUnhidden ? 'Restored (Visible)' : isDeleted ? 'Deleted' : 'Auto-Hidden'}
                        </span>
                        <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                          {log.timestamp ? new Date(log.timestamp).toLocaleString() : ''}
                        </span>
                      </div>
                      <div style={{ padding: '10px 12px', borderRadius: '8px', background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', fontSize: '0.86rem', color: 'var(--text-main)', marginBottom: '6px' }}>
                        "{log.text}"
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <AlertTriangle size={12} color="#f59e0b" />
                        <span>{log.reason}</span>
                        <span>•</span>
                        <span>{Math.round((log.confidence || 0.85) * 100)}% confidence ({log.method})</span>
                        <span>•</span>
                        <span>Rule: {log.ruleName}</span>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                      {!isUnhidden && !isDeleted && (
                        <button
                          type="button"
                          disabled={busyId === log.id}
                          onClick={() => handleUnhide(log.id)}
                          style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '7px 12px', borderRadius: '8px', border: '1px solid #a7f3d0', background: '#ecfdf5', color: '#059669', fontSize: '0.78rem', fontWeight: '700', cursor: 'pointer' }}
                        >
                          <Eye size={13} /> Unhide
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === log.id}
                        onClick={() => handleDeleteLog(log.id)}
                        title="Remove log entry"
                        style={{ padding: '7px 9px', borderRadius: '8px', border: '1px solid #fecaca', background: 'var(--bg-card)', color: '#ef4444', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
