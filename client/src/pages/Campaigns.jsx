import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Zap, Plus, Trash2, Power, MessageCircle, MessageSquare, Instagram, Facebook, AlertCircle, CheckCircle, Video, Link as LinkIcon, History, X, Crown, Edit2, Globe, Share2, Sparkles, Brain, Bot, ShieldAlert } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { API_BASE_URL } from '../config';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../App';
import LoadingSpinner from '../components/LoadingSpinner';
import TemplatesModal from '../components/TemplatesModal';
import ModerationShieldModal from '../components/ModerationShieldModal';

export default function Campaigns({ platformFilter: propPlatformFilter }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, globalPlatforms } = useAuth();
  const { notify } = useNotification();
  
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const queryPlatform = new URLSearchParams(location.search).get('platform');
  const [platformFilter, setPlatformFilter] = useState(queryPlatform || propPlatformFilter || 'all');
  
  useEffect(() => {
    if (propPlatformFilter) {
      setPlatformFilter(propPlatformFilter);
    }
  }, [propPlatformFilter]);

  const [logPlatformFilter, setLogPlatformFilter] = useState('all');
  const [formStep, setFormStep] = useState(1);
  const [newCamp, setNewCamp] = useState({ 
    name: '', 
    trigger: '', 
    triggerSource: 'dm',
    response: '', 
    platform: 'all', 
    videoUrl: '', 
    linkUrl: '',
    requireFollow: false,
    unfollowedResponse: 'Hey! To get the link, please follow our page first! 😊',
    isUniversal: false
  });
  
  const [editingCampaign, setEditingCampaign] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', trigger: '', response: '', linkUrl: '', buttonText: '', isUniversal: false, triggerSource: 'dm' });

  const [message, setMessage] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [flows, setFlows] = useState([]);
  const [loadingFlows, setLoadingFlows] = useState(true);
  const [mediaMode, setMediaMode] = useState('link'); // 'link' or 'upload'
  const [uploading, setUploading] = useState(false);
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' ? window.innerWidth < 768 : false);
  const [generatingAI, setGeneratingAI] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [portalTarget, setPortalTarget] = useState(null);
  const [showTemplatesModal, setShowTemplatesModal] = useState(false);
  const [showModerationModal, setShowModerationModal] = useState(false);

  useEffect(() => {
    setPortalTarget(document.getElementById('topbar-actions-portal'));
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleGenerateAI = async (isEdit = false) => {
    const token = localStorage.getItem('insta_agent_token');
    if (!token) return;

    const campaignData = isEdit ? editForm : newCamp;
    
    let promptText = "Write a short, engaging, and friendly social media auto-reply message.";
    if (campaignData.name) {
      promptText += ` The campaign is about: ${campaignData.name}.`;
    }
    if (campaignData.trigger) {
      promptText += ` The user commented the keyword: '${campaignData.trigger}'.`;
    }
    if (campaignData.linkUrl) {
      promptText += ` Mention that a link has been sent to them.`;
    }
    promptText += " Keep it under 2 sentences, use 1-2 emojis, and make it sound natural and enthusiastic. VERY IMPORTANT: Do NOT wrap your response in quotes. Do NOT include any placeholders like [Link]. Just return the plain text.";

    setGeneratingAI(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/ai/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ prompt: promptText })
      });
      
      const data = await res.json();
      if (res.ok && data.response) {
        let cleanText = data.response.replace(/^["']|["']$/g, '').trim();
        
        if (isEdit) {
          setEditForm(prev => ({ ...prev, response: cleanText }));
        } else {
          setNewCamp(prev => ({ ...prev, response: cleanText }));
        }
        notify('✨ AI generated a response for you!', 'success');
      } else {
        throw new Error(data.error || 'Failed to generate AI response');
      }
    } catch (err) {
      console.error(err);
      notify('Could not generate AI response. Please try again.', 'error');
    } finally {
      setGeneratingAI(false);
    }
  };


  const fetchCampaigns = async () => {
    const token = localStorage.getItem('insta_agent_token');
    try {
      const res = await fetch(`${API_BASE_URL}/api/campaigns`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.status === 401) {
        logout();
        navigate('/login');
        return;
      }
      const data = await res.json();
      if (Array.isArray(data)) {
        setCampaigns(data);
      } else {
        setCampaigns([]);
      }
    } catch (err) {
      console.error("Error fetching campaigns:", err);
      setCampaigns([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchFlows = async () => {
    const token = localStorage.getItem('insta_agent_token');
    try {
      const res = await fetch(`${API_BASE_URL}/api/flows`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.status === 401) {
        logout();
        navigate('/login');
        return;
      }
      const data = await res.json();
      if (Array.isArray(data)) {
        setFlows(data);
      } else {
        setFlows([]);
      }
    } catch (err) {
      console.error("Error fetching flows:", err);
      setFlows([]);
    } finally {
      setLoadingFlows(false);
    }
  };

  const [uploadError, setUploadError] = useState('');

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      setUploadError('❌ File is too large (max 50MB). Please choose a smaller file.');
      return;
    }
    setUploadError('');
    setUploading(true);
    const formData = new FormData();
    formData.append('media', file);

    try {
      const token = localStorage.getItem('insta_agent_token');
      const res = await fetch(`${API_BASE_URL}/api/upload`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });
      const data = await res.json();
      if (res.ok) {
        setNewCamp({ ...newCamp, videoUrl: data.url });
        notify('✅ File uploaded successfully!', 'success');
      } else {
        notify(data.error || 'Upload failed', 'error');
      }
    } catch (err) {
      notify('Upload failed', 'error');
    } finally {
      setUploading(false);
    }
  };
  useEffect(() => {
    fetchCampaigns();
    fetchFlows();

    const fetchSettings = async () => {
      try {
        const token = localStorage.getItem('insta_agent_token');
        const res = await fetch(`${API_BASE_URL}/api/settings`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();
        setConnectedSettings(data);
      } catch (err) {
        console.error("Failed to fetch settings:", err);
      }
    };
    fetchSettings();

    const params = new URLSearchParams(window.location.search);
    if (params.get('setup')) {
      setShowAdd(true);
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const [connectedSettings, setConnectedSettings] = useState(null);

  const getConnectedPlatformsText = () => {
    if (!connectedSettings) return 'All Connected Platforms';
    const platforms = [];
    if ((connectedSettings.isAccountConnected || (connectedSettings.instagramAccessToken && connectedSettings.businessAccountId)) && globalPlatforms?.instagram !== false) platforms.push('Instagram');
    if ((connectedSettings.isFacebookConnected || (connectedSettings.facebookAccessToken && connectedSettings.facebookPageId)) && globalPlatforms?.facebook !== false) platforms.push('Facebook');
    if ((connectedSettings.isWhatsAppConnected || (connectedSettings.whatsappToken && connectedSettings.whatsappPhoneNumberId)) && globalPlatforms?.whatsapp !== false) platforms.push('WhatsApp');
    
    if (platforms.length === 0) return 'All Connected Platforms';
    return `All Connected Platforms (${platforms.join(', ')})`;
  };

  const handleBuildClick = () => {
    navigate(`/automation-editor/new${platformFilter !== 'all' ? '?channel=' + platformFilter : ''}`);
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage({ type: '', text: '' });
    try {
      const token = localStorage.getItem('insta_agent_token');
      const res = await fetch(`${API_BASE_URL}/api/campaigns`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(newCamp)
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ type: 'success', text: 'Campaign created successfully!' });
        setNewCamp({ 
          name: '', 
          trigger: '', 
          triggerSource: 'dm',
          response: '', 
          platform: 'all', 
          videoUrl: '', 
          linkUrl: '',
          requireFollow: false,
          unfollowedResponse: 'Hey! To get the link, please follow our page first! 😊',
          isUniversal: false
        });
        setFormStep(1);
        setShowAdd(false);
        fetchCampaigns();
      } else {
        setMessage({ type: 'error', text: data.error || 'Failed to create campaign' });
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Connection error. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  const toggleStatus = async (id, currentStatus) => {
    const newStatus = currentStatus === 'Active' ? 'Paused' : 'Active';
    setCampaigns(prev => prev.map(c => 
      c._id === id ? { ...c, status: newStatus } : c
    ));
    const token = localStorage.getItem('insta_agent_token');
    try {
      const res = await fetch(`${API_BASE_URL}/api/campaigns/${id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status: newStatus })
      });
      if (!res.ok) {
        fetchCampaigns();
      }
    } catch (err) {
      console.error("Error toggling status:", err);
      fetchCampaigns();
    }
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('insta_agent_token');
    try {
      const res = await fetch(`${API_BASE_URL}/api/campaigns/${editingCampaign._id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          ...editForm,
          buttons: editingCampaign.buttons && editingCampaign.buttons.length > 0 
            ? [{ text: editForm.buttonText, url: editForm.linkUrl }, ...editingCampaign.buttons.slice(1)]
            : editForm.buttonText ? [{ text: editForm.buttonText, url: editForm.linkUrl }] : []
        })
      });
      if (res.ok) {
        notify("Campaign updated successfully!", "success");
        setEditingCampaign(null);
        fetchCampaigns();
      } else {
        notify("Failed to update campaign", "error");
      }
    } catch (err) {
      notify("Connection error during update", "error");
    }
  };

  const deleteCampaign = async (id) => {
    const previousCampaigns = [...campaigns];
    setCampaigns(prev => prev.filter(c => c._id !== id));
    const token = localStorage.getItem('insta_agent_token');
    try {
      const res = await fetch(`${API_BASE_URL}/api/campaigns/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        setMessage({ type: 'success', text: 'Campaign deleted successfully!' });
      } else {
        const data = await res.json();
        setMessage({ type: 'error', text: data.message || 'Failed to delete campaign' });
        setCampaigns(previousCampaigns);
      }
    } catch (err) {
      console.error("Error deleting campaign:", err);
      setMessage({ type: 'error', text: 'Connection error' });
      setCampaigns(previousCampaigns);
    }
  };
  const deleteFlow = async (id, e) => {
    e.stopPropagation();
    const previousFlows = [...flows];
    setFlows(prev => prev.filter(f => f._id !== id));
    const token = localStorage.getItem('insta_agent_token');
    try {
      const res = await fetch(`${API_BASE_URL}/api/flows/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        notify("Flow deleted successfully!", "success");
      } else {
        setFlows(previousFlows);
        notify("Failed to delete flow", "error");
      }
    } catch (err) {
      console.error("Error deleting flow:", err);
      setFlows(previousFlows);
    }
  };

  const viewLogs = async (campaign) => {
    setSelectedCampaign(campaign);
    setLogPlatformFilter('all');
    setLoadingLogs(true);
    const token = localStorage.getItem('insta_agent_token');
    try {
      const res = await fetch(`${API_BASE_URL}/api/campaigns/${campaign._id}/logs`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      setLogs(data);
    } catch (err) {
      console.error("Error fetching logs:", err);
    } finally {
      setLoadingLogs(false);
    }
  };

  if (loading || loadingFlows) return <LoadingSpinner />;

  const scopedCampaigns = campaigns.filter(c => {
    if (propPlatformFilter && platformFilter !== 'all') {
      return c.platform === platformFilter || !c.platform || c.platform === 'all';
    }
    if (platformFilter !== 'all') {
      return c.platform === platformFilter;
    }
    return true;
  });

  const scopedFlows = flows.filter(f => {
    if (platformFilter !== 'all' && f.platform && f.platform !== 'all') {
      return f.platform === platformFilter;
    }
    return true;
  });

  const isModRule = (c) => Boolean(c.isCommentModeration || c.triggerType === 'comment_moderation');
  const isModFlowRule = (f) => Array.isArray(f.nodes) && f.nodes.some(n =>
    (n?.type === 'condition' && (n?.data?.conditionType === 'ai_sentiment_moderation' || String(n?.data?.condition || '').toLowerCase().includes('negative'))) ||
    (n?.type === 'action' && (n?.data?.action === 'hide_comment' || n?.data?.action === 'delete_comment'))
  );

  const totalCreatedCount = scopedCampaigns.length + scopedFlows.length;
  const activeCount = scopedCampaigns.filter(c => (c.status || 'Active') === 'Active').length + scopedFlows.filter(f => (f.status || 'Active') === 'Active').length;
  const pausedCount = totalCreatedCount - activeCount;
  const totalActionsSent = scopedCampaigns.reduce((sum, c) => sum + (Number(c.dmsSent) || 0), 0);

  const universalCount = scopedCampaigns.filter(c => Boolean(c.isUniversal)).length;
  const shieldCount = scopedCampaigns.filter(isModRule).length + scopedFlows.filter(isModFlowRule).length;
  const standardCount = scopedCampaigns.filter(c => !c.isUniversal && !isModRule(c)).length;

  const filteredCampaigns = scopedCampaigns.filter(c => {
    const status = c.status || 'Active';
    if (statusFilter !== 'all' && status.toLowerCase() !== statusFilter) return false;
    if (categoryFilter === 'flows') return false;
    if (categoryFilter === 'universal' && !c.isUniversal) return false;
    if (categoryFilter === 'shield' && !isModRule(c)) return false;
    if (categoryFilter === 'standard' && (c.isUniversal || isModRule(c))) return false;
    return true;
  });

  const visibleFlows = scopedFlows.filter(f => {
    const status = f.status || 'Active';
    if (statusFilter !== 'all' && status.toLowerCase() !== statusFilter) return false;
    if (categoryFilter === 'standard' || categoryFilter === 'universal') return false;
    if (categoryFilter === 'shield' && !isModFlowRule(f)) return false;
    return true;
  });

  const activePortalTarget = !propPlatformFilter ? (portalTarget || (typeof document !== 'undefined' ? document.getElementById('topbar-actions-portal') : null)) : null;

  return (
    <div style={{ 
      width: '100%',
      maxWidth: 'none', 
      margin: '0',
      padding: '0 0 60px 0',
      boxSizing: 'border-box'
    }}>
      {activePortalTarget && createPortal(
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            onClick={() => setShowModerationModal(true)}
            style={{
              background: 'rgba(244, 63, 94, 0.1)',
              color: '#f43f5e',
              border: '1px solid rgba(244, 63, 94, 0.25)',
              padding: '7px 12px',
              borderRadius: '10px',
              fontWeight: '700',
              fontSize: '0.8rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              whiteSpace: 'nowrap'
            }}
          >
            <ShieldAlert size={15} />
            <span className="mobile-hide">Shield Logs</span>
          </button>
          <button
            type="button"
            onClick={() => setShowTemplatesModal(true)}
            style={{
              background: '#3b82f6',
              color: 'white',
              border: 'none',
              padding: '8px 16px',
              borderRadius: '10px',
              fontWeight: '700',
              fontSize: '0.85rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 4px 12px rgba(59, 130, 246, 0.25)',
              transition: 'all 0.2s',
              whiteSpace: 'nowrap'
            }}
            onMouseOver={(e) => { e.currentTarget.style.background = '#2563eb'; e.currentTarget.style.transform = 'translateY(-1px)'; }}
            onMouseOut={(e) => { e.currentTarget.style.background = '#3b82f6'; e.currentTarget.style.transform = 'translateY(0)'; }}
          >
            <Plus size={16} /> New Automation
          </button>
        </div>,
        activePortalTarget
      )}

      {/* Summary KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: '12px', marginBottom: '18px' }}>
        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: '14px', padding: '14px 16px' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Total Created</div>
          <div style={{ fontSize: '1.5rem', fontWeight: '800', color: 'var(--text-main)', marginTop: '4px' }}>{totalCreatedCount}</div>
        </div>
        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: '14px', padding: '14px 16px' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Active</div>
          <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#10b981', marginTop: '4px' }}>{activeCount}</div>
        </div>
        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: '14px', padding: '14px 16px' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Paused</div>
          <div style={{ fontSize: '1.5rem', fontWeight: '800', color: 'var(--text-muted)', marginTop: '4px' }}>{pausedCount}</div>
        </div>
        <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: '14px', padding: '14px 16px' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Actions / DMs Sent</div>
          <div style={{ fontSize: '1.5rem', fontWeight: '800', color: '#3b82f6', marginTop: '4px' }}>{totalActionsSent}</div>
        </div>
      </div>

      {/* Filter Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '18px' }}>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {[
            { id: 'all', label: `All (${totalCreatedCount})` },
            { id: 'standard', label: `DM & Comment (${standardCount})` },
            { id: 'universal', label: `Universal (${universalCount})` },
            { id: 'shield', label: `AI Shield (${shieldCount})` },
            { id: 'flows', label: `Visual Flows (${scopedFlows.length})` }
          ].map(tab => {
            const active = categoryFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                style={{
                  padding: '7px 13px',
                  borderRadius: '9px',
                  border: active ? '1px solid #3b82f6' : '1px solid var(--border-subtle)',
                  background: active ? 'rgba(59, 130, 246, 0.12)' : 'var(--bg-card)',
                  color: active ? '#3b82f6' : 'var(--text-muted)',
                  fontSize: '0.8rem',
                  fontWeight: '700',
                  cursor: 'pointer',
                  transition: 'all 0.15s'
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ padding: '7px 12px', borderRadius: '9px', border: '1px solid var(--border-subtle)', background: 'var(--bg-card)', color: 'var(--text-main)', fontSize: '0.82rem', fontWeight: '600', cursor: 'pointer', outline: 'none' }}
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
          </select>

          {!propPlatformFilter && (
            <select
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value)}
              style={{ padding: '7px 12px', borderRadius: '9px', border: '1px solid var(--border-subtle)', background: 'var(--bg-card)', color: 'var(--text-main)', fontSize: '0.82rem', fontWeight: '600', cursor: 'pointer', outline: 'none' }}
            >
              <option value="all">All Platforms</option>
              <option value="instagram">Instagram</option>
              <option value="facebook">Facebook</option>
              <option value="whatsapp">WhatsApp</option>
            </select>
          )}
        </div>
      </div>

      {message.text && (
        <div style={{ padding: '12px', background: message.type === 'success' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)', color: message.type === 'success' ? '#34d399' : '#f87171', borderRadius: '8px', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          {message.type === 'success' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
          {message.text}
        </div>
      )}

      {filteredCampaigns.length === 0 && visibleFlows.length === 0 && (
        <div style={{ padding: '18px 20px', borderRadius: '12px', border: '1px dashed var(--border-subtle)', background: 'var(--bg-card)', color: 'var(--text-muted)', fontSize: '0.88rem', fontWeight: '500', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <span>{totalCreatedCount === 0 ? '0 automations created yet.' : 'No automations match the current filters.'}</span>
          {(categoryFilter !== 'all' || statusFilter !== 'all' || (!propPlatformFilter && platformFilter !== 'all')) && (
            <button
              type="button"
              onClick={() => { setCategoryFilter('all'); setStatusFilter('all'); if (!propPlatformFilter) setPlatformFilter('all'); }}
              style={{ padding: '6px 12px', borderRadius: '8px', border: 'none', background: 'rgba(59, 130, 246, 0.12)', color: '#3b82f6', fontWeight: '600', fontSize: '0.8rem', cursor: 'pointer' }}
            >
              Show All
            </button>
          )}
        </div>
      )}

      {filteredCampaigns.length > 0 && (
        <div style={{ marginTop: '4px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: '20px' }}>
            {filteredCampaigns.map((campaign) => {
              const isAllThree = campaign.triggerOnDms && campaign.triggerOnComments && campaign.triggerOnStories;
              const isStory = (campaign.triggerOnStories || campaign.triggerSource === 'story_mention') && !isAllThree;
              const isComment = (campaign.triggerOnComments || campaign.triggerSource === 'comment') && !isAllThree;
              const isMod = Boolean(campaign.isCommentModeration || campaign.triggerType === 'comment_moderation');

              return (
                <div key={campaign._id} style={{ 
                  background: 'var(--bg-card)', 
                  borderRadius: '20px', 
                  padding: '22px 20px 20px', 
                  border: `1px solid ${isMod ? 'rgba(244, 63, 94, 0.35)' : 'var(--border-subtle)'}`,
                  boxShadow: '0 8px 24px -10px rgba(15, 23, 42, 0.08)',
                  transition: 'all 0.25s ease',
                  position: 'relative',
                  overflow: 'hidden'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'translateY(-4px)';
                  e.currentTarget.style.borderColor = 'rgba(59, 130, 246, 0.4)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.borderColor = isMod ? 'rgba(244, 63, 94, 0.35)' : 'var(--border-subtle)';
                }}
                >
                  {/* Category Badge */}
                  <div style={{ 
                    position: 'absolute', top: '20px', right: '18px',
                    padding: '4px 10px', borderRadius: '30px', fontSize: '0.65rem', fontWeight: '800',
                    background: isMod ? 'rgba(225, 29, 72, 0.12)' : isStory ? 'rgba(219, 39, 119, 0.12)' : (isComment ? 'rgba(16, 185, 129, 0.12)' : 'rgba(79, 70, 229, 0.12)'),
                    color: isMod ? '#f43f5e' : isStory ? '#ec4899' : (isComment ? '#10b981' : '#6366f1'),
                    border: `1px solid ${isMod ? 'rgba(244, 63, 94, 0.3)' : isStory ? 'rgba(236, 72, 153, 0.3)' : (isComment ? 'rgba(16, 185, 129, 0.3)' : 'rgba(99, 102, 241, 0.3)')}`,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em'
                  }}>
                    {isMod ? 'AI Shield' : isStory ? 'Story' : (isComment ? 'Comment' : 'DM')}
                  </div>

                  {campaign.isUniversal && (
                    <div style={{ 
                      position: 'absolute', top: '20px', right: '100px',
                      padding: '4px 10px', borderRadius: '30px', fontSize: '0.65rem', fontWeight: '800',
                      background: 'rgba(14, 165, 233, 0.12)',
                      color: '#0ea5e9',
                      border: '1px solid rgba(14, 165, 233, 0.3)',
                      textTransform: 'uppercase',
                      display: 'flex', alignItems: 'center', gap: '4px',
                      letterSpacing: '0.05em'
                    }}>
                      <Globe size={11} /> Universal
                    </div>
                  )}

                  <h4 style={{ fontSize: '1.1rem', fontWeight: '800', color: 'var(--text-main)', marginBottom: '10px', paddingRight: campaign.isUniversal ? '185px' : '90px', letterSpacing: '-0.02em', lineHeight: '1.3' }}>
                    {campaign.name}
                  </h4>
                  
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: '14px' }}>
                    <MessageCircle size={15} color="#94a3b8" />
                    <span style={{ fontWeight: '500' }}>Trigger: <strong style={{ color: 'var(--text-main)', background: 'var(--bg-dark)', padding: '3px 8px', borderRadius: '6px', fontFamily: 'monospace', fontSize: '0.82rem', border: '1px solid var(--border-subtle)' }}>{campaign.trigger === '*' ? 'Any' : campaign.trigger}</strong></span>
                  </div>

                  {/* Platforms Row */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '18px', flexWrap: 'wrap' }}>
                    {((campaign.platform || 'all') === 'instagram' || ((campaign.platform || 'all') === 'all' && connectedSettings && (connectedSettings.isAccountConnected || (connectedSettings.instagramAccessToken && connectedSettings.businessAccountId)))) && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '4px 10px', background: 'rgba(225, 29, 72, 0.1)', color: '#f43f5e', borderRadius: '8px', fontSize: '0.74rem', fontWeight: '700', border: '1px solid rgba(244, 63, 94, 0.25)' }}>
                        <Instagram size={12} /> Instagram
                      </div>
                    )}
                    {((campaign.platform || 'all') === 'facebook' || ((campaign.platform || 'all') === 'all' && connectedSettings && (connectedSettings.isFacebookConnected || (connectedSettings.facebookAccessToken && connectedSettings.facebookPageId)))) && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '4px 10px', background: 'rgba(59, 130, 246, 0.1)', color: '#3b82f6', borderRadius: '8px', fontSize: '0.74rem', fontWeight: '700', border: '1px solid rgba(59, 130, 246, 0.25)' }}>
                        <Facebook size={12} fill="currentColor" /> Facebook
                      </div>
                    )}
                    {((campaign.platform || 'all') === 'whatsapp' || ((campaign.platform || 'all') === 'all' && connectedSettings && (connectedSettings.isWhatsAppConnected || (connectedSettings.whatsappToken && connectedSettings.whatsappPhoneNumberId)))) && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '4px 10px', background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', borderRadius: '8px', fontSize: '0.74rem', fontWeight: '700', border: '1px solid rgba(16, 185, 129, 0.25)' }}>
                        <MessageSquare size={12} fill="currentColor" /> WhatsApp
                      </div>
                    )}
                  </div>

                  {/* Stats Board */}
                  <div style={{ display: 'flex', gap: '12px', marginBottom: '18px', padding: '12px 14px', background: 'var(--bg-dark)', borderRadius: '14px', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <div style={{ fontSize: '0.68rem', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{isMod ? 'Hidden' : 'DMs Sent'}</div>
                      <div style={{ fontSize: '1.2rem', fontWeight: '800', color: 'var(--text-main)' }}>{campaign.dmsSent || 0}</div>
                    </div>
                    <div style={{ width: '1px', background: 'var(--border-subtle)' }}></div>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      <div style={{ fontSize: '0.68rem', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Status</div>
                      <div style={{ fontSize: '0.84rem', fontWeight: '800', color: campaign.status === 'Active' ? '#10b981' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '5px', marginTop: '2px' }}>
                        <div style={{ 
                          width: '6px', height: '6px', borderRadius: '50%', 
                          background: campaign.status === 'Active' ? '#10b981' : 'var(--text-muted)',
                          boxShadow: campaign.status === 'Active' ? '0 0 8px #10b981' : 'none'
                        }}></div>
                        {campaign.status}
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons Row */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button 
                      onClick={() => toggleStatus(campaign._id, campaign.status)} 
                      style={{ 
                        flex: 1, padding: '9px 12px', borderRadius: '10px', 
                        border: '1px solid var(--border-subtle)', background: 'var(--bg-card)', 
                        color: 'var(--text-main)', fontWeight: '700', fontSize: '0.8rem', 
                        cursor: 'pointer', display: 'flex', alignItems: 'center', 
                        justifyContent: 'center', gap: '6px', transition: 'all 0.2s',
                        whiteSpace: 'nowrap', minWidth: '0', overflow: 'hidden'
                      }}
                    >
                      <Power size={13} color={campaign.status === 'Active' ? '#10b981' : 'var(--text-muted)'} />
                      <span style={{ textOverflow: 'ellipsis', overflow: 'hidden' }}>
                        {campaign.status === 'Active' ? 'Pause' : 'Activate'}
                      </span>
                    </button>
                    <button 
                      onClick={() => {
                        if (campaign.platform === 'whatsapp') {
                          navigate(`/dm-automation-editor/${campaign._id}?returnTo=/automations`);
                        } else {
                          navigate(`/automation-editor/${campaign._id}?returnTo=/automations`);
                        }
                      }} 
                      style={{ 
                        padding: '9px', width: '36px', height: '36px', borderRadius: '10px', border: '1px solid var(--border-subtle)', 
                        background: 'var(--bg-card)', color: '#3b82f6', cursor: 'pointer', transition: 'all 0.2s',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                      }}
                      title="Edit Automation"
                    >
                      <Edit2 size={15} />
                    </button>
                    <button 
                      onClick={() => viewLogs(campaign)} 
                      style={{ 
                        padding: '9px', width: '36px', height: '36px', borderRadius: '10px', border: '1px solid var(--border-subtle)', 
                        background: 'var(--bg-card)', color: 'var(--text-muted)', cursor: 'pointer', transition: 'all 0.2s',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                      }}
                      title="Activity Logs"
                    >
                      <History size={15} />
                    </button>
                    <button 
                      onClick={() => deleteCampaign(campaign._id)} 
                      style={{ 
                        padding: '9px', width: '36px', height: '36px', borderRadius: '10px', border: '1px solid rgba(239, 68, 68, 0.25)', 
                        background: 'var(--bg-card)', color: '#ef4444', cursor: 'pointer', transition: 'all 0.2s',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                      }}
                      title="Delete Automation"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {visibleFlows.length > 0 && (
        <div style={{ marginTop: filteredCampaigns.length > 0 ? '40px' : '4px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Zap size={22} color="#d946ef" />
              <h3 style={{ fontSize: '1.25rem', fontWeight: '800', color: 'var(--text-main)', margin: 0 }}>Visual Flows</h3>
            </div>
            <span style={{ padding: '5px 12px', background: 'rgba(217, 70, 239, 0.12)', color: '#d946ef', borderRadius: '50px', fontSize: '0.8rem', fontWeight: '700' }}>
              {visibleFlows.length} Total
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: '20px' }}>
            {visibleFlows.map((flow) => {
              const isModFlow = isModFlowRule(flow);
              return (
              <div key={flow._id} style={{ background: 'var(--bg-card)', borderRadius: '20px', padding: '22px 20px 20px', border: isModFlow ? '1px solid rgba(244, 63, 94, 0.35)' : '1px solid var(--border-subtle)', boxShadow: '0 8px 24px -10px rgba(15, 23, 42, 0.08)', transition: 'all 0.25s', position: 'relative', overflow: 'hidden' }}>
                <div style={{ position: 'absolute', top: '20px', right: '18px', padding: '4px 10px', borderRadius: '50px', fontSize: '0.68rem', fontWeight: '800', background: isModFlow ? 'rgba(225, 29, 72, 0.12)' : 'rgba(217, 70, 239, 0.12)', color: isModFlow ? '#f43f5e' : '#d946ef', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  {isModFlow ? <><ShieldAlert size={12} /> AI Shield</> : <><Crown size={12} /> Flow</>}
                </div>
                <h4 style={{ fontSize: '1.1rem', fontWeight: '800', color: 'var(--text-main)', marginBottom: '8px', paddingRight: '100px' }}>{flow.name || 'Untitled Flow'}</h4>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: '18px' }}><MessageCircle size={15} /><span>Trigger: <strong style={{ color: 'var(--text-main)' }}>{flow.triggerKeyword === '*' ? 'All Comments' : (flow.triggerKeyword || 'None')}</strong></span></div>
                <div style={{ display: 'flex', gap: '16px', marginBottom: '18px', padding: '12px 14px', background: 'var(--bg-dark)', borderRadius: '14px', border: '1px solid var(--border-subtle)' }}><div style={{ flex: 1 }}><div style={{ fontSize: '0.7rem', fontWeight: '700', color: '#a855f7', textTransform: 'uppercase', marginBottom: '2px' }}>Nodes</div><div style={{ fontSize: '1.15rem', fontWeight: '800', color: 'var(--text-main)' }}>{flow.nodes ? flow.nodes.length : 0}</div></div><div style={{ width: '1px', background: 'var(--border-subtle)' }}></div><div style={{ flex: 1 }}><div style={{ fontSize: '0.7rem', fontWeight: '700', color: '#a855f7', textTransform: 'uppercase', marginBottom: '2px' }}>Status</div><div style={{ fontSize: '0.84rem', fontWeight: '800', color: (flow.status || 'Active') === 'Active' ? '#10b981' : 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}><div style={{ width: '7px', height: '7px', borderRadius: '50%', background: (flow.status || 'Active') === 'Active' ? '#10b981' : 'var(--text-muted)' }}></div>{flow.status || 'Active'}</div></div></div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}><button onClick={() => navigate(`/flow-builder/${flow._id}?returnTo=/automations`)} style={{ flex: 1, padding: '10px', borderRadius: '10px', border: 'none', background: isModFlow ? 'linear-gradient(135deg, #e11d48 0%, #7c3aed 100%)' : 'linear-gradient(135deg, #d946ef 0%, #a855f7 100%)', color: 'white', fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>Edit Flow</button><button onClick={(e) => deleteFlow(flow._id, e)} style={{ padding: '9px', width: '36px', height: '36px', borderRadius: '10px', border: '1px solid rgba(239, 68, 68, 0.25)', background: 'var(--bg-card)', color: '#ef4444', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Trash2 size={16} /></button></div>
              </div>
              );
            })}
          </div>
        </div>
      )}

      {selectedCampaign && (
        <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }} onClick={() => setSelectedCampaign(null)}>
          <div className="table-card" style={{ width: '90%', maxWidth: '700px', maxHeight: '85vh', overflow: 'hidden', display: 'flex', flexDirection: 'column' }} onClick={e => e.stopPropagation()}>
            <div style={{ padding: '24px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ fontSize: '1.2rem', fontWeight: '700' }}>Process History: {selectedCampaign.name}</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Real-time logs for keyword: "{selectedCampaign.trigger}"</p>
              </div>
              <button onClick={() => setSelectedCampaign(null)} style={{ color: 'var(--text-muted)' }}><X size={24} /></button>
            </div>
            
            {/* Modal Platform Filters */}
            {(() => {
              const isIgConnected = (connectedSettings?.isAccountConnected || (!!connectedSettings?.instagramAccessToken && !!connectedSettings?.businessAccountId)) && globalPlatforms?.instagram !== false;
              const isFbConnected = (connectedSettings?.isFacebookConnected || (!!connectedSettings?.facebookAccessToken && !!connectedSettings?.facebookPageId)) && globalPlatforms?.facebook !== false;
              const isWaConnected = (connectedSettings?.isWhatsAppConnected || (!!connectedSettings?.whatsappToken && !!connectedSettings?.whatsappPhoneNumberId)) && globalPlatforms?.whatsapp !== false;

              const connectedPlatforms = [];
              if (isIgConnected) connectedPlatforms.push({ id: 'instagram', label: 'Instagram' });
              if (isFbConnected) connectedPlatforms.push({ id: 'facebook', label: 'Facebook Messenger' });
              if (isWaConnected) connectedPlatforms.push({ id: 'whatsapp', label: 'WhatsApp' });

              if (connectedPlatforms.length <= 1) return null;

              return (
                <div style={{ display: 'flex', gap: '8px', padding: '12px 24px 0', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: '700', color: 'var(--text-muted)' }}>Platform:</span>
                  <button
                    onClick={() => setLogPlatformFilter('all')}
                    style={{
                      padding: '4px 10px', borderRadius: '6px', border: '1px solid var(--border-subtle)', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer',
                      background: logPlatformFilter === 'all' ? 'var(--accent-color)' : 'var(--bg-card)',
                      color: logPlatformFilter === 'all' ? '#ffffff' : 'var(--text-muted)'
                    }}
                  >
                    All
                  </button>
                  {connectedPlatforms.map(p => (
                    <button
                      key={p.id}
                      onClick={() => setLogPlatformFilter(p.id)}
                      style={{
                        padding: '4px 10px', borderRadius: '6px', border: '1px solid var(--border-subtle)', fontSize: '0.75rem', fontWeight: '700', cursor: 'pointer',
                        background: logPlatformFilter === p.id ? 'var(--accent-color)' : 'var(--bg-card)',
                        color: logPlatformFilter === p.id ? '#ffffff' : 'var(--text-muted)'
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              );
            })()}

            <div style={{ flex: 1, overflowY: 'auto', padding: '24px' }}>
              {loadingLogs ? (
                <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>Fetching latest logs...</div>
              ) : logs.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>No messages processed yet for this campaign.</div>
              ) : (() => {
                const filteredLogs = logs.filter(log => {
                  if (logPlatformFilter !== 'all') {
                    return (log.platform || 'instagram') === logPlatformFilter;
                  }
                  return true;
                });

                if (filteredLogs.length === 0) {
                  return <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>No logs match this platform filter.</div>;
                }

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    {filteredLogs.map((log) => (
                      <div key={log._id} style={{ padding: '16px', borderRadius: '12px', border: '1px solid var(--border-subtle)', background: 'rgba(255,255,255,0.3)', position: 'relative' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                          <span style={{ fontSize: '0.75rem', fontWeight: '800', textTransform: 'uppercase', color: 'var(--accent-color)' }}>{log.platform || 'instagram'}</span>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{new Date(log.timestamp).toLocaleString()}</span>
                        </div>
                        <div style={{ fontSize: '0.9rem', marginBottom: '4px' }}>
                          <span style={{ fontWeight: '600', color: 'var(--text-muted)' }}>Recipient:</span> {log.chatId}
                        </div>
                        <div style={{ fontSize: '0.9rem' }}>
                          <span style={{ fontWeight: '600', color: 'var(--text-muted)' }}>{selectedCampaign?.isCommentModeration || log.type === 'moderated' ? 'Hidden Comment:' : 'AI Sent:'}</span> "{log.text}"
                        </div>
                        {log.linkUrl && (
                          <div style={{ marginTop: '8px', fontSize: '0.8rem', color: '#3b82f6', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <LinkIcon size={14} /> Attached Link: {log.linkUrl}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {editingCampaign && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '20px' }}>
          <div style={{ background: 'var(--bg-base)', borderRadius: '24px', padding: '32px', width: '100%', maxWidth: '850px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.35)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <h3 style={{ fontSize: '1.6rem', fontWeight: '900', margin: 0, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Edit2 size={24} color="#4f46e5" /> Edit Campaign
              </h3>
              <button onClick={() => setEditingCampaign(null)} style={{ background: 'var(--sidebar-bg)', border: '1px solid var(--border-subtle)', width: '40px', height: '40px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)', transition: 'all 0.2s' }} onMouseOver={e => e.currentTarget.style.background='var(--bg-dark)'} onMouseOut={e => e.currentTarget.style.background='var(--sidebar-bg)'}>
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleEditSave} className="campaign-modal-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
              {/* Left Column */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-main)', fontWeight: '800', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Campaign Name</label>
                  <input type="text" value={editForm.name} onChange={e => setEditForm({...editForm, name: e.target.value})} style={{ width: '100%', padding: '14px 16px', borderRadius: '12px', background: 'var(--sidebar-bg)', border: '1px solid var(--border-subtle)', outline: 'none', fontSize: '0.95rem', color: 'var(--text-main)', transition: 'all 0.2s' }} onFocus={e => { e.target.style.borderColor = '#8b5cf6'; e.target.style.background = 'var(--bg-card)'; e.target.style.boxShadow = '0 0 0 4px rgba(139, 92, 246, 0.1)'; }} onBlur={e => { e.target.style.borderColor = 'var(--border-subtle)'; e.target.style.background = 'var(--sidebar-bg)'; e.target.style.boxShadow = 'none'; }} required />
                </div>
                
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-main)', fontWeight: '800', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Trigger Keyword</label>
                  <input type="text" value={editForm.trigger} onChange={e => setEditForm({...editForm, trigger: e.target.value})} style={{ width: '100%', padding: '14px 16px', borderRadius: '12px', background: 'var(--sidebar-bg)', border: '1px solid var(--border-subtle)', outline: 'none', fontSize: '0.95rem', color: 'var(--text-main)', transition: 'all 0.2s' }} onFocus={e => { e.target.style.borderColor = '#8b5cf6'; e.target.style.background = 'var(--bg-card)'; e.target.style.boxShadow = '0 0 0 4px rgba(139, 92, 246, 0.1)'; }} onBlur={e => { e.target.style.borderColor = 'var(--border-subtle)'; e.target.style.background = 'var(--sidebar-bg)'; e.target.style.boxShadow = 'none'; }} required />
                </div>
                

                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-main)', fontWeight: '800', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Target Platform</label>
                  <div style={{ position: 'relative' }}>
                    <select 
                      value={editForm.platform === 'all' ? 'instagram' : editForm.platform} 
                      onChange={e => setEditForm({...editForm, platform: e.target.value})}
                      style={{ width: '100%', padding: '14px 16px', borderRadius: '12px', background: 'var(--sidebar-bg)', border: '1px solid var(--border-subtle)', outline: 'none', fontSize: '0.95rem', color: 'var(--text-main)', appearance: 'none', cursor: 'pointer', transition: 'all 0.2s' }}
                      onFocus={e => { e.target.style.borderColor = '#8b5cf6'; e.target.style.background = 'var(--bg-card)'; e.target.style.boxShadow = '0 0 0 4px rgba(139, 92, 246, 0.1)'; }} onBlur={e => { e.target.style.borderColor = 'var(--border-subtle)'; e.target.style.background = 'var(--sidebar-bg)'; e.target.style.boxShadow = 'none'; }}
                    >
                      {connectedSettings && (connectedSettings.isAccountConnected || (connectedSettings.instagramAccessToken && connectedSettings.businessAccountId)) && globalPlatforms?.instagram !== false && (
                        <option value="instagram">📸 Instagram</option>
                      )}
                      {connectedSettings && (connectedSettings.isFacebookConnected || (connectedSettings.facebookAccessToken && connectedSettings.facebookPageId)) && globalPlatforms?.facebook !== false && (
                        <option value="facebook">💬 Facebook Messenger</option>
                      )}
                      {connectedSettings && (connectedSettings.isWhatsAppConnected || (connectedSettings.whatsappToken && connectedSettings.whatsappPhoneNumberId)) && globalPlatforms?.whatsapp !== false && (
                        <option value="whatsapp">🟩 WhatsApp</option>
                      )}
                    </select>
                  </div>
                </div>
              </div>

              {/* Right Column */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-main)', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Bot Response Message</label>
                    <button type="button" onClick={() => handleGenerateAI(true)} disabled={generatingAI} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'linear-gradient(135deg, #a855f7 0%, #ec4899 100%)', color: 'white', border: 'none', borderRadius: '20px', padding: '4px 12px', fontSize: '0.75rem', fontWeight: '800', cursor: 'pointer', opacity: generatingAI ? 0.7 : 1, transition: 'all 0.2s', boxShadow: '0 4px 6px -1px rgba(236, 72, 153, 0.3)' }} onMouseOver={e => !generatingAI && (e.currentTarget.style.transform = 'scale(1.05)')} onMouseOut={e => !generatingAI && (e.currentTarget.style.transform = 'scale(1)')}>
                      {generatingAI ? 'Generating...' : <><Sparkles size={12} /> Auto AI Reply</>}
                    </button>
                  </div>
                  <textarea value={editForm.response} onChange={e => setEditForm({...editForm, response: e.target.value})} style={{ width: '100%', flex: 1, padding: '14px 16px', borderRadius: '12px', background: 'var(--sidebar-bg)', border: '1px solid var(--border-subtle)', outline: 'none', fontSize: '0.95rem', color: 'var(--text-main)', minHeight: '120px', resize: 'vertical', transition: 'all 0.2s', fontFamily: 'inherit' }} onFocus={e => { e.target.style.borderColor = '#8b5cf6'; e.target.style.background = 'var(--bg-card)'; e.target.style.boxShadow = '0 0 0 4px rgba(139, 92, 246, 0.1)'; }} onBlur={e => { e.target.style.borderColor = 'var(--border-subtle)'; e.target.style.background = 'var(--sidebar-bg)'; e.target.style.boxShadow = 'none'; }} required />
                </div>
                
                <div style={{ display: 'flex', gap: '16px' }}>
                  <div style={{ flex: 1 }}>
                    <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-main)', fontWeight: '800', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Button Text</label>
                    <input type="text" value={editForm.buttonText} onChange={e => setEditForm({...editForm, buttonText: e.target.value})} style={{ width: '100%', padding: '14px 16px', borderRadius: '12px', background: 'var(--sidebar-bg)', border: '1px solid var(--border-subtle)', outline: 'none', fontSize: '0.95rem', color: 'var(--text-main)', transition: 'all 0.2s' }} onFocus={e => { e.target.style.borderColor = '#8b5cf6'; e.target.style.background = 'var(--bg-card)'; e.target.style.boxShadow = '0 0 0 4px rgba(139, 92, 246, 0.1)'; }} onBlur={e => { e.target.style.borderColor = 'var(--border-subtle)'; e.target.style.background = 'var(--sidebar-bg)'; e.target.style.boxShadow = 'none'; }} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-main)', fontWeight: '800', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Link URL</label>
                    <input type="url" value={editForm.linkUrl} onChange={e => setEditForm({...editForm, linkUrl: e.target.value})} style={{ width: '100%', padding: '14px 16px', borderRadius: '12px', background: 'var(--sidebar-bg)', border: '1px solid var(--border-subtle)', outline: 'none', fontSize: '0.95rem', color: 'var(--text-main)', transition: 'all 0.2s' }} onFocus={e => { e.target.style.borderColor = '#8b5cf6'; e.target.style.background = 'var(--bg-card)'; e.target.style.boxShadow = '0 0 0 4px rgba(139, 92, 246, 0.1)'; }} onBlur={e => { e.target.style.borderColor = 'var(--border-subtle)'; e.target.style.background = 'var(--sidebar-bg)'; e.target.style.boxShadow = 'none'; }} />
                  </div>
                </div>
              </div>
              
              <div style={{ gridColumn: '1 / -1', marginTop: '8px' }}>
                <button type="submit" style={{ width: '100%', padding: '16px', background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)', color: 'white', border: 'none', borderRadius: '12px', fontSize: '1rem', fontWeight: '800', cursor: 'pointer', boxShadow: '0 10px 20px -5px rgba(124, 58, 237, 0.4)', transition: 'all 0.3s', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px' }} onMouseOver={e => e.currentTarget.style.transform = 'translateY(-2px)'} onMouseOut={e => e.currentTarget.style.transform = 'translateY(0)'}>
                  <CheckCircle size={20} /> Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAdd && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(15, 23, 42, 0.6)', backdropFilter: 'blur(8px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '20px' }}>
          <div style={{ background: 'var(--bg-base)', borderRadius: '24px', padding: '32px', width: '100%', maxWidth: '850px', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.35)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <h3 style={{ fontSize: '1.6rem', fontWeight: '900', margin: 0, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Sparkles size={24} color="#3b82f6" /> {newCamp.isUniversal ? 'New Universal Trigger' : 'New Automation'}
              </h3>
              <button onClick={() => setShowAdd(false)} style={{ background: 'var(--sidebar-bg)', border: '1px solid var(--border-subtle)', width: '40px', height: '40px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)', transition: 'all 0.2s' }} onMouseOver={e => e.currentTarget.style.background='var(--bg-dark)'} onMouseOut={e => e.currentTarget.style.background='var(--sidebar-bg)'}>
                <X size={20} />
              </button>
            </div>
            
            <form onSubmit={handleAddSubmit} className="campaign-modal-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
              
              {/* LEFT COLUMN */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-main)', fontWeight: '800', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Campaign Name</label>
                  <input 
                    type="text" value={newCamp.name} onChange={e => setNewCamp({...newCamp, name: e.target.value})}
                    placeholder="e.g. Summer Sale 2024"
                    style={{ width: '100%', padding: '14px 16px', borderRadius: '12px', background: 'var(--sidebar-bg)', border: '1px solid var(--border-subtle)', outline: 'none', fontSize: '0.95rem', color: 'var(--text-main)', transition: 'all 0.2s' }} 
                    onFocus={e => { e.target.style.borderColor = '#3b82f6'; e.target.style.background = 'var(--bg-card)'; e.target.style.boxShadow = '0 0 0 4px rgba(59, 130, 246, 0.1)'; }} onBlur={e => { e.target.style.borderColor = 'var(--border-subtle)'; e.target.style.background = 'var(--sidebar-bg)'; e.target.style.boxShadow = 'none'; }} required
                  />
                </div>
                
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-main)', fontWeight: '800', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Trigger Keyword</label>
                  <input 
                    type="text" value={newCamp.trigger} onChange={e => setNewCamp({...newCamp, trigger: e.target.value})}
                    placeholder="e.g. PRICE, DISCOUNT"
                    style={{ width: '100%', padding: '14px 16px', borderRadius: '12px', background: 'var(--sidebar-bg)', border: '1px solid var(--border-subtle)', outline: 'none', fontSize: '0.95rem', color: 'var(--text-main)', transition: 'all 0.2s' }}
                    onFocus={e => { e.target.style.borderColor = '#3b82f6'; e.target.style.background = 'var(--bg-card)'; e.target.style.boxShadow = '0 0 0 4px rgba(59, 130, 246, 0.1)'; }} onBlur={e => { e.target.style.borderColor = 'var(--border-subtle)'; e.target.style.background = 'var(--sidebar-bg)'; e.target.style.boxShadow = 'none'; }} required
                  />
                </div>


                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-main)', fontWeight: '800', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Target Platform</label>
                  <div style={{ position: 'relative' }}>
                    <select 
                      value={newCamp.platform} 
                      onChange={e => setNewCamp({...newCamp, platform: e.target.value})}
                      style={{ width: '100%', padding: '14px 16px', borderRadius: '12px', background: 'var(--sidebar-bg)', border: '1px solid var(--border-subtle)', outline: 'none', fontSize: '0.95rem', color: 'var(--text-main)', appearance: 'none', cursor: 'pointer', transition: 'all 0.2s' }}
                      onFocus={e => { e.target.style.borderColor = '#3b82f6'; e.target.style.background = 'var(--bg-card)'; e.target.style.boxShadow = '0 0 0 4px rgba(59, 130, 246, 0.1)'; }} onBlur={e => { e.target.style.borderColor = 'var(--border-subtle)'; e.target.style.background = 'var(--sidebar-bg)'; e.target.style.boxShadow = 'none'; }}
                    >
                      <option value="all">🌐 {getConnectedPlatformsText()}</option>
                      {connectedSettings && (connectedSettings.isAccountConnected || (connectedSettings.instagramAccessToken && connectedSettings.businessAccountId)) && globalPlatforms?.instagram !== false && (
                        <option value="instagram">📸 Instagram</option>
                      )}
                      {connectedSettings && (connectedSettings.isFacebookConnected || (connectedSettings.facebookAccessToken && connectedSettings.facebookPageId)) && globalPlatforms?.facebook !== false && (
                        <option value="facebook">💬 Facebook Messenger</option>
                      )}
                      {connectedSettings && (connectedSettings.isWhatsAppConnected || (connectedSettings.whatsappToken && connectedSettings.whatsappPhoneNumberId)) && globalPlatforms?.whatsapp !== false && (
                        <option value="whatsapp">🟩 WhatsApp</option>
                      )}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '16px', background: newCamp.isUniversal ? 'rgba(14, 165, 233, 0.08)' : 'var(--sidebar-bg)', borderRadius: '12px', border: newCamp.isUniversal ? '1px solid rgba(14, 165, 233, 0.3)' : '1px solid #e2e8f0', transition: 'all 0.3s' }}>
                  <input 
                    type="checkbox" 
                    id="isUniversal"
                    checked={newCamp.isUniversal} 
                    onChange={e => setNewCamp({...newCamp, isUniversal: e.target.checked})}
                    style={{ width: '18px', height: '18px', accentColor: '#0ea5e9', cursor: 'pointer' }}
                  />
                  <label htmlFor="isUniversal" style={{ fontSize: '0.95rem', fontWeight: '700', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', color: newCamp.isUniversal ? '#0284c7' : 'var(--text-muted)' }}>
                     <Globe size={18} color={newCamp.isUniversal ? '#0ea5e9' : 'var(--text-muted)'} /> 
                     Make this a Universal Trigger
                  </label>
                </div>
              </div>

              {/* RIGHT COLUMN */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-main)', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Bot Response Message</label>
                    <button type="button" onClick={() => handleGenerateAI(false)} disabled={generatingAI} style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'linear-gradient(135deg, #a855f7 0%, #ec4899 100%)', color: 'white', border: 'none', borderRadius: '20px', padding: '4px 12px', fontSize: '0.75rem', fontWeight: '800', cursor: 'pointer', opacity: generatingAI ? 0.7 : 1, transition: 'all 0.2s', boxShadow: '0 4px 6px -1px rgba(236, 72, 153, 0.3)' }} onMouseOver={e => !generatingAI && (e.currentTarget.style.transform = 'scale(1.05)')} onMouseOut={e => !generatingAI && (e.currentTarget.style.transform = 'scale(1)')}>
                      {generatingAI ? 'Generating...' : <><Sparkles size={12} /> Auto AI Reply</>}
                    </button>
                  </div>
                  <textarea 
                    value={newCamp.response} onChange={e => setNewCamp({...newCamp, response: e.target.value})}
                    placeholder="What should the bot say?"
                    style={{ width: '100%', flex: 1, padding: '14px 16px', borderRadius: '12px', background: 'var(--sidebar-bg)', border: '1px solid var(--border-subtle)', outline: 'none', fontSize: '0.95rem', color: 'var(--text-main)', minHeight: '120px', resize: 'vertical', transition: 'all 0.2s', fontFamily: 'inherit' }}
                    onFocus={e => { e.target.style.borderColor = '#3b82f6'; e.target.style.background = 'var(--bg-card)'; e.target.style.boxShadow = '0 0 0 4px rgba(59, 130, 246, 0.1)'; }} onBlur={e => { e.target.style.borderColor = 'var(--border-subtle)'; e.target.style.background = 'var(--sidebar-bg)'; e.target.style.boxShadow = 'none'; }} required
                  />
                </div>
                
                <div style={{ display: 'flex', gap: '16px' }}>
                  <div style={{ flex: 1 }}>
                    <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-main)', fontWeight: '800', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Button Text</label>
                    <input 
                      type="text" value={newCamp.buttonText} onChange={e => setNewCamp({...newCamp, buttonText: e.target.value})}
                      placeholder="e.g. Shop Now"
                      style={{ width: '100%', padding: '14px 16px', borderRadius: '12px', background: 'var(--sidebar-bg)', border: '1px solid var(--border-subtle)', outline: 'none', fontSize: '0.95rem', color: 'var(--text-main)', transition: 'all 0.2s' }}
                      onFocus={e => { e.target.style.borderColor = '#3b82f6'; e.target.style.background = 'var(--bg-card)'; e.target.style.boxShadow = '0 0 0 4px rgba(59, 130, 246, 0.1)'; }} onBlur={e => { e.target.style.borderColor = 'var(--border-subtle)'; e.target.style.background = 'var(--sidebar-bg)'; e.target.style.boxShadow = 'none'; }}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-main)', fontWeight: '800', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Link URL</label>
                    <input 
                      type="url" value={newCamp.linkUrl} onChange={e => setNewCamp({...newCamp, linkUrl: e.target.value})}
                      placeholder="https://..."
                      style={{ width: '100%', padding: '14px 16px', borderRadius: '12px', background: 'var(--sidebar-bg)', border: '1px solid var(--border-subtle)', outline: 'none', fontSize: '0.95rem', color: 'var(--text-main)', transition: 'all 0.2s' }}
                      onFocus={e => { e.target.style.borderColor = '#3b82f6'; e.target.style.background = 'var(--bg-card)'; e.target.style.boxShadow = '0 0 0 4px rgba(59, 130, 246, 0.1)'; }} onBlur={e => { e.target.style.borderColor = 'var(--border-subtle)'; e.target.style.background = 'var(--sidebar-bg)'; e.target.style.boxShadow = 'none'; }}
                    />
                  </div>
                </div>
              </div>

              {/* FULL WIDTH BUTTON */}
              <div style={{ gridColumn: '1 / -1', marginTop: '8px' }}>
                <button 
                  type="submit" 
                  disabled={submitting}
                  style={{ 
                    width: '100%',
                    padding: '16px', 
                    background: 'linear-gradient(135deg, #4f46e5 0%, #3b82f6 100%)', 
                    color: 'white', border: 'none', borderRadius: '12px', 
                    fontSize: '1rem', fontWeight: '800', cursor: 'pointer', 
                    opacity: submitting ? 0.7 : 1,
                    boxShadow: '0 10px 20px -5px rgba(59, 130, 246, 0.4)',
                    transition: 'all 0.3s',
                    display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px'
                  }}
                  onMouseOver={e => !submitting && (e.currentTarget.style.transform = 'translateY(-2px)')} 
                  onMouseOut={e => !submitting && (e.currentTarget.style.transform = 'translateY(0)')}
                >
                  {submitting ? 'Creating...' : <><Zap size={20} fill="currentColor" /> Create Automation</>}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      <TemplatesModal isOpen={showTemplatesModal} onClose={() => setShowTemplatesModal(false)} />
      <ModerationShieldModal isOpen={showModerationModal} onClose={() => setShowModerationModal(false)} />
    </div>
  );
}
