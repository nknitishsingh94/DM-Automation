import { useEffect, useState } from 'react';
import { MessageCircle, Zap, Users, ChevronRight, Activity, Calendar, Sparkles, Bot, ChevronDown, Crown, Star, BookOpen } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../config';

import LoadingSpinner from '../components/LoadingSpinner';

export default function Dashboard() {
  const { logout, globalPlatforms } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({ 
    sentMessages: 0, 
    receivedMessages: 0, 
    newFollowers: 0,
    plan: 'free',
    contactCount: 0
  });
  const [loading, setLoading] = useState(true);
  const [openItem, setOpenItem] = useState(10); // which checklist item is open (10 is the first explore item)
  const [timeFilter, setTimeFilter] = useState('7d');
  const [activeDropdown, setActiveDropdown] = useState(null);

  const [setupStatus, setSetupStatus] = useState({
    profileDone: true,
    metaDone: false,
    flowDone: false,
    automationsCount: 0,
    instagramConnected: false,
    facebookConnected: false
  });
  const [hasReviewed, setHasReviewed] = useState(
    localStorage.getItem('smart100x_reviewed') === 'true'
  );

  useEffect(() => {
    const fetchData = async () => {
      const token = localStorage.getItem('insta_agent_token');
      const headers = { 'Authorization': `Bearer ${token}` };

      try {
        const [statsRes, settingsRes, flowsRes, campaignsRes, feedbackRes] = await Promise.all([
          fetch(`${API_BASE_URL}/api/stats?filter=${timeFilter}`, { headers }),
          fetch(`${API_BASE_URL}/api/settings`, { headers }),
          fetch(`${API_BASE_URL}/api/flows`, { headers }),
          fetch(`${API_BASE_URL}/api/campaigns`, { headers }).catch(() => null),
          fetch(`${API_BASE_URL}/api/user-feedback/check`, { headers }).catch(() => null)
        ]);
        
        if (statsRes.status === 401) {
          logout(); navigate('/login'); return;
        }

        const statsData = await statsRes.json().catch(() => ({}));
        const settingsData = await settingsRes.json().catch(() => ({}));
        const flowsData = await flowsRes.json().catch(() => ([]));
        const campaignsData = campaignsRes && campaignsRes.ok ? await campaignsRes.json().catch(() => ([])) : [];
        const totalAutomations = (Array.isArray(flowsData) ? flowsData.length : 0) + (Array.isArray(campaignsData) ? campaignsData.length : 0);

        if (statsData) setStats(statsData);
        
        if (feedbackRes && feedbackRes.ok) {
          const feedbackData = await feedbackRes.json().catch(() => ({}));
          if (feedbackData.exists) {
            setHasReviewed(true);
            localStorage.setItem('smart100x_reviewed', 'true');
          } else {
            setHasReviewed(false);
            localStorage.removeItem('smart100x_reviewed');
          }
        }
        
        const isInstagramConnected = !!(settingsData?.isAccountConnected || settingsData?.instagramAccessToken) && globalPlatforms?.instagram !== false;
        const isFacebookConnected = !!(settingsData?.isFacebookConnected || (settingsData?.facebookAccessToken && settingsData?.facebookPageId)) && globalPlatforms?.facebook !== false;
        const isYoutubeConnected = !!(settingsData?.isYoutubeConnected || settingsData?.isYouTubeConnected || settingsData?.youtubeAccessToken) && globalPlatforms?.youtube !== false;
        const isWhatsappConnected = !!(settingsData?.isWhatsAppConnected || settingsData?.whatsappToken) && globalPlatforms?.whatsapp !== false;
        const isLinkedInConnected = !!(settingsData?.isLinkedInConnected || settingsData?.linkedinAccessToken) && globalPlatforms?.linkedin !== false;
        const isTwitterConnected = !!(settingsData?.isTwitterConnected || settingsData?.twitterAccessToken) && globalPlatforms?.twitter !== false;
        const isPinterestConnected = !!(settingsData?.isPinterestConnected || settingsData?.pinterestAccessToken) && globalPlatforms?.pinterest !== false;
        const isGoogleBusinessConnected = !!(settingsData?.isGoogleBusinessConnected || settingsData?.googleBusinessAccessToken) && globalPlatforms?.googleBusiness !== false;
        const isThreadsConnected = !!(settingsData?.isThreadsConnected || settingsData?.threadsAccessToken) && globalPlatforms?.threads !== false;
        
        setSetupStatus({
          profileDone: true, 
          metaDone: isInstagramConnected || isFacebookConnected || isYoutubeConnected || isWhatsappConnected || isLinkedInConnected || isTwitterConnected || isPinterestConnected || isGoogleBusinessConnected || isThreadsConnected,
          flowDone: totalAutomations > 0,
          automationsCount: totalAutomations,
          instagramConnected: isInstagramConnected,
          facebookConnected: isFacebookConnected,
          youtubeConnected: isYoutubeConnected,
          whatsappConnected: isWhatsappConnected,
          linkedinConnected: isLinkedInConnected,
          twitterConnected: isTwitterConnected,
          pinterestConnected: isPinterestConnected,
          googleBusinessConnected: isGoogleBusinessConnected,
          threadsConnected: isThreadsConnected
        });

      } catch (err) {
        console.error("Dashboard Fetch Error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [timeFilter]);

  const getSetupProgress = () => {
    const items = [setupStatus.profileDone, setupStatus.metaDone, setupStatus.flowDone];
    const completed = items.filter(Boolean).length;
    return Math.round((completed / items.length) * 100);
  };

  const exploreItems = [
    {
      title: 'Answer all your FAQs',
      desc: 'Set up AI-powered responses to handle common questions automatically',
      cta: 'Create FAQ Bot',
      link: '/ai-studio',
      icon: <Sparkles size={18} color="#8b5cf6" />
    },
    {
      title: 'Collect data with forms',
      desc: 'Build custom forms to capture leads and data directly through DMs',
      cta: 'Create Form',
      link: '/forms',
      icon: <BookOpen size={18} color="#0ea5e9" />
    }
  ];

  if (loading) return <LoadingSpinner />;

  const displayStats = {
    sentMessages: (stats.sentMessages || 0).toLocaleString(),
    opened: (Math.floor((stats.sentMessages || 0) * 0.45)).toLocaleString(), // Simulated open rate
    clicked: (Math.floor((stats.sentMessages || 0) * 0.12)).toLocaleString(), // Simulated click rate
    newFollowers: (stats.newFollowers || 0).toLocaleString(),
    automationsFired: (Math.floor((stats.sentMessages || 0) * 0.8)).toLocaleString() // Simulated fired rate
  };

  const getFilterText = () => {
    if (timeFilter === '30d') return 'Past 30 Days';
    if (timeFilter === 'all') return 'All Time';
    return 'Past 7 Days';
  };

  const toggleDropdown = (name) => {
    if (activeDropdown === name) setActiveDropdown(null);
    else setActiveDropdown(name);
  };

  const selectFilter = (val) => {
    setTimeFilter(val);
    setActiveDropdown(null);
  };

  return (
    <div style={{ 
      display: 'grid', 
      gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 400px), 1fr))', 
      gap: '32px'
    }}>
      {/* Left Column */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
        {/* PEHLE WALA PART (RESTORED TO TOP) */}
        <div className="stat-card" style={{ padding: '24px', background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: '24px', boxShadow: '0 4px 6px rgba(0,0,0,0.02)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
             <div style={{ width: '36px', height: '36px', background: 'var(--sidebar-bg)', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
               <Sparkles size={18} color="#64748b" />
             </div>
             <div>
               <h3 style={{ fontSize: '16px', fontWeight: '800', color: 'var(--text-main)', margin: 0 }}>Discover Features</h3>
               <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>Automate your growth and engagement</p>
             </div>
          </div>

          <div className="checklist-container">
            {exploreItems.map((item, index) => (
              <div 
                key={index} 
                className="checklist-item" 
                style={{ 
                  cursor: 'pointer', 
                  borderBottom: index < exploreItems.length - 1 ? '1px solid #f1f5f9' : 'none',
                  paddingBottom: index < exploreItems.length - 1 ? '16px' : '0',
                  paddingTop: index > 0 ? '16px' : '0'
                }}
                onClick={() => setOpenItem(openItem === (index + 10) ? -1 : (index + 10))}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%' }}>
                  <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'var(--sidebar-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {item.icon}
                  </div>
                  <div style={{ flex: 1 }}>
                    <h4 style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '14px', fontWeight: '700', color: 'var(--text-main)', margin: 0 }}>
                      {item.title}
                      <ChevronDown 
                        size={16} 
                        color="#94a3b8" 
                        style={{ 
                          transition: 'transform 0.3s ease',
                          transform: openItem === (index + 10) ? 'rotate(180deg)' : 'rotate(0deg)'
                        }} 
                      />
                    </h4>
                    {openItem === (index + 10) && (
                      <div style={{ animation: 'fadeIn 0.3s ease', marginTop: '12px' }}>
                        <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '16px', lineHeight: '1.5' }}>{item.desc}</p>
                        <Link 
                          to={item.link} 
                          className="landing-cta" 
                          style={{ 
                            background: 'var(--accent-color)', 
                            color: '#ffffff',
                            padding: '10px 24px', 
                            fontSize: '13px', 
                            borderRadius: '12px', 
                            display: 'inline-flex' 
                          }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {item.cta}
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Write a Review Card */}
        {!hasReviewed && (
          <div className="stat-card" style={{ 
            padding: '24px', 
            background: 'var(--bg-card)', 
            border: '1px solid var(--border-subtle)', 
            borderRadius: '24px', 
            boxShadow: '0 4px 6px rgba(0,0,0,0.02)',
            position: 'relative',
            overflow: 'hidden'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <div style={{ width: '36px', height: '36px', background: 'linear-gradient(135deg, #fce7f3 0%, #fae8ff 100%)', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Star size={18} color="#db2777" fill="#db2777" />
              </div>
              <div>
                <h3 style={{ fontSize: '16px', fontWeight: '800', color: 'var(--text-main)', margin: 0 }}>Write a Review</h3>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>Share your feedback with us</p>
              </div>
            </div>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '20px', lineHeight: '1.6' }}>
              Enjoying our automation tools? We'd love to hear your thoughts! Help other creators and brands discover us by leaving a review.
            </p>
            <Link 
              to="/write-review" 
              className="landing-cta" 
              style={{ 
                background: 'linear-gradient(135deg, #7c3aed, #db2777)', 
                padding: '10px 24px', 
                fontSize: '13px', 
                borderRadius: '12px', 
                display: 'inline-flex',
                fontWeight: '700',
                color: 'white',
                textDecoration: 'none',
                boxShadow: '0 4px 12px rgba(124,58,237,0.25)',
                transition: 'transform 0.2s'
              }}
              onMouseOver={(e) => e.currentTarget.style.transform = 'translateY(-1px)'}
              onMouseOut={(e) => e.currentTarget.style.transform = 'translateY(0)'}
            >
              Write Review
            </Link>
          </div>
        )}

        {/* NAYA SETUP PART (MOVED BELOW) */}
        <div className="stat-card" style={{ padding: '24px', background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)', border: 'none', color: 'white', borderRadius: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
             <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '40px', height: '40px', background: 'rgba(255,255,255,0.1)', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Zap size={20} color="#3b82f6" />
                </div>
                <div>
                  <h2 style={{ fontSize: '18px', fontWeight: '800', margin: 0 }}>Launch Readiness</h2>
                  <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: 0 }}>Complete setup to unlock full power</p>
                </div>
             </div>
             <div style={{ textAlign: 'right' }}>
               <span style={{ fontSize: '24px', fontWeight: '800', color: '#3b82f6' }}>{getSetupProgress()}%</span>
             </div>
          </div>

          <div style={{ height: '6px', background: 'rgba(255,255,255,0.05)', borderRadius: '3px', marginBottom: '32px', overflow: 'hidden' }}>
            <div style={{ width: `${getSetupProgress()}%`, height: '100%', background: 'linear-gradient(90deg, #3b82f6, #60a5fa)', transition: 'width 0.5s ease' }}></div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* 1. Account Verification */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px', background: 'rgba(255,255,255,0.03)', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: setupStatus.profileDone ? '#10b981' : 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Star size={14} color="white" />
                </div>
                <span style={{ fontSize: '14px', fontWeight: '600', color: setupStatus.profileDone ? 'white' : 'var(--text-muted)' }}>Account Verification</span>
              </div>
              {setupStatus.profileDone && <span style={{ fontSize: '12px', color: '#10b981', fontWeight: '700' }}>DONE</span>}
            </div>

            {/* 2. Connect Platforms */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px', background: 'rgba(255,255,255,0.03)', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: setupStatus.metaDone ? '#10b981' : 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Users size={14} color="white" />
                  </div>
                  <span style={{ fontSize: '14px', fontWeight: '600', color: setupStatus.metaDone ? 'white' : 'var(--text-muted)' }}>
                    {setupStatus.metaDone ? 'Platforms Connected' : 'Connect Platforms'}
                  </span>
                </div>
                {setupStatus.metaDone ? (
                  <span style={{ fontSize: '12px', color: '#10b981', fontWeight: '700' }}>DONE</span>
                ) : (
                  <Link to="/settings" style={{ fontSize: '12px', color: '#3b82f6', fontWeight: '700', textDecoration: 'none' }}>CONNECT</Link>
                )}
              </div>
              
              {/* Dynamic sub-platforms list */}
              <div style={{ 
                paddingLeft: '16px', 
                marginLeft: '12px', 
                borderLeft: '1px dashed rgba(255,255,255,0.15)', 
                display: 'flex', 
                flexDirection: 'column', 
                gap: '8px',
                marginTop: '4px',
                maxHeight: '130px',
                overflowY: 'auto',
                paddingRight: '8px'
              }}>
                {!setupStatus.metaDone && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12.5px' }}>
                    <span style={{ color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--text-muted)' }}></span>
                      No accounts connected yet
                    </span>
                  </div>
                )}
                {setupStatus.instagramConnected && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12.5px' }}>
                    <span style={{ color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }}></span>
                      📸 Instagram Account
                    </span>
                    <span style={{ fontSize: '11px', color: '#10b981', fontWeight: '700' }}>CONNECTED</span>
                  </div>
                )}
                {setupStatus.facebookConnected && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12.5px' }}>
                    <span style={{ color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }}></span>
                      💬 Facebook Messenger
                    </span>
                    <span style={{ fontSize: '11px', color: '#10b981', fontWeight: '700' }}>CONNECTED</span>
                  </div>
                )}
                {setupStatus.youtubeConnected && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12.5px' }}>
                    <span style={{ color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }}></span>
                      ▶️ YouTube Channel
                    </span>
                    <span style={{ fontSize: '11px', color: '#10b981', fontWeight: '700' }}>CONNECTED</span>
                  </div>
                )}
                {setupStatus.whatsappConnected && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12.5px' }}>
                    <span style={{ color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }}></span>
                      🟩 WhatsApp Business
                    </span>
                    <span style={{ fontSize: '11px', color: '#10b981', fontWeight: '700' }}>CONNECTED</span>
                  </div>
                )}
                {setupStatus.linkedinConnected && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12.5px' }}>
                    <span style={{ color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }}></span>
                      👔 LinkedIn Profile
                    </span>
                    <span style={{ fontSize: '11px', color: '#10b981', fontWeight: '700' }}>CONNECTED</span>
                  </div>
                )}
                {setupStatus.twitterConnected && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12.5px' }}>
                    <span style={{ color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }}></span>
                      🐦 Twitter / X
                    </span>
                    <span style={{ fontSize: '11px', color: '#10b981', fontWeight: '700' }}>CONNECTED</span>
                  </div>
                )}
                {setupStatus.pinterestConnected && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12.5px' }}>
                    <span style={{ color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }}></span>
                      📌 Pinterest Profile
                    </span>
                    <span style={{ fontSize: '11px', color: '#10b981', fontWeight: '700' }}>CONNECTED</span>
                  </div>
                )}
                {setupStatus.googleBusinessConnected && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12.5px' }}>
                    <span style={{ color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }}></span>
                      🏪 Google Business
                    </span>
                    <span style={{ fontSize: '11px', color: '#10b981', fontWeight: '700' }}>CONNECTED</span>
                  </div>
                )}
                {setupStatus.threadsConnected && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12.5px' }}>
                    <span style={{ color: '#fff', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }}></span>
                      🧵 Threads Profile
                    </span>
                    <span style={{ fontSize: '11px', color: '#10b981', fontWeight: '700' }}>CONNECTED</span>
                  </div>
                )}
              </div>
            </div>

            {/* 3. Create First Automation */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px', background: 'rgba(255,255,255,0.03)', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.05)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: setupStatus.flowDone ? '#10b981' : 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Zap size={14} color="white" />
                </div>
                <span style={{ fontSize: '14px', fontWeight: '600', color: setupStatus.flowDone ? 'white' : 'var(--text-muted)' }}>Create First Automation</span>
              </div>
              {setupStatus.flowDone ? (
                <Link to="/automations" style={{ fontSize: '12px', color: '#10b981', fontWeight: '700', textDecoration: 'none' }}>
                  VIEW ({setupStatus.automationsCount})
                </Link>
              ) : (
                <Link to="/dashboard?openTemplates=true" style={{ fontSize: '12px', color: '#3b82f6', fontWeight: '700', textDecoration: 'none' }}>BUILD</Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Right Column */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
        <div className="stat-card funnel-card" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#4f46e5' }}>
              <div style={{ padding: '8px', background: '#e0e7ff', borderRadius: '10px' }}>
                <Activity size={18} />
              </div>
              <span style={{ fontWeight: '800', fontSize: '16px', color: 'var(--text-main)' }}>Performance Funnel</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 14px', background: 'var(--bg-card)', borderRadius: '20px', border: '1px solid var(--border-subtle)', cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.02)', position: 'relative' }} onClick={() => toggleDropdown('funnel')}>
               <Calendar size={13} color="#64748b" />
               <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-muted)' }}>{getFilterText()}</span>
               <ChevronDown size={14} color="#94a3b8" />
               {activeDropdown === 'funnel' && (
                 <div style={{ position: 'absolute', top: '110%', right: '0', background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: '12px', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', zIndex: 10, width: '140px', overflow: 'hidden' }}>
                    <div className="profile-hover" onClick={(e) => { e.stopPropagation(); selectFilter('7d'); }} style={{ padding: '10px 14px', fontSize: '12px', fontWeight: '600', color: 'var(--text-main)', borderBottom: '1px solid var(--border-subtle)', cursor: 'pointer' }}>Past 7 Days</div>
                    <div className="profile-hover" onClick={(e) => { e.stopPropagation(); selectFilter('30d'); }} style={{ padding: '10px 14px', fontSize: '12px', fontWeight: '600', color: 'var(--text-main)', borderBottom: '1px solid var(--border-subtle)', cursor: 'pointer' }}>Past 30 Days</div>
                    <div className="profile-hover" onClick={(e) => { e.stopPropagation(); selectFilter('all'); }} style={{ padding: '10px 14px', fontSize: '12px', fontWeight: '600', color: 'var(--text-main)', cursor: 'pointer' }}>All Time</div>
                 </div>
               )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {/* Messages Level */}
            <Link to="/inbox" style={{ textDecoration: 'none' }}>
              <div className="interactive-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(79, 70, 229, 0.08)', padding: '16px 20px', borderRadius: '14px', border: '1px solid rgba(79, 70, 229, 0.1)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#4f46e5' }}></div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Sent</div>
                </div>
                <div style={{ fontSize: '20px', fontWeight: '800', color: 'var(--text-main)' }}>{displayStats.sentMessages}</div>
              </div>
            </Link>
            
            {/* Seen Level */}
            <Link to="/inbox" style={{ textDecoration: 'none' }}>
              <div className="interactive-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(14, 165, 233, 0.08)', padding: '16px 20px', borderRadius: '14px', border: '1px solid rgba(14, 165, 233, 0.1)', marginLeft: '24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#0ea5e9' }}></div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Opened</div>
                </div>
                <div style={{ fontSize: '20px', fontWeight: '800', color: 'var(--text-main)' }}>{displayStats.opened}</div>
              </div>
            </Link>

            {/* action Level */}
            <Link to="/inbox" style={{ textDecoration: 'none' }}>
              <div className="interactive-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(16, 185, 129, 0.08)', padding: '16px 20px', borderRadius: '14px', border: '1px solid rgba(16, 185, 129, 0.1)', marginLeft: '48px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981' }}></div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Clicked</div>
                </div>
                <div style={{ fontSize: '20px', fontWeight: '800', color: 'var(--text-main)' }}>{displayStats.clicked}</div>
              </div>
            </Link>
          </div>
        </div>

        <div className="stat-card" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#ec4899' }}>
               <div style={{ padding: '8px', background: '#fce7f3', borderRadius: '10px' }}>
                 <Users size={18} />
               </div>
              <span style={{ fontWeight: '800', fontSize: '16px', color: 'var(--text-main)' }}>Audience Growth</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 14px', background: 'var(--bg-card)', borderRadius: '20px', border: '1px solid var(--border-subtle)', cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.02)', position: 'relative' }} onClick={() => toggleDropdown('audience')}>
               <Calendar size={13} color="#64748b" />
               <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-muted)' }}>{getFilterText()}</span>
               <ChevronDown size={14} color="#94a3b8" />
               {activeDropdown === 'audience' && (
                 <div style={{ position: 'absolute', top: '110%', right: '0', background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: '12px', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', zIndex: 10, width: '140px', overflow: 'hidden' }}>
                    <div className="profile-hover" onClick={(e) => { e.stopPropagation(); selectFilter('7d'); }} style={{ padding: '10px 14px', fontSize: '12px', fontWeight: '600', color: 'var(--text-main)', borderBottom: '1px solid var(--border-subtle)', cursor: 'pointer' }}>Past 7 Days</div>
                    <div className="profile-hover" onClick={(e) => { e.stopPropagation(); selectFilter('30d'); }} style={{ padding: '10px 14px', fontSize: '12px', fontWeight: '600', color: 'var(--text-main)', borderBottom: '1px solid var(--border-subtle)', cursor: 'pointer' }}>Past 30 Days</div>
                    <div className="profile-hover" onClick={(e) => { e.stopPropagation(); selectFilter('all'); }} style={{ padding: '10px 14px', fontSize: '12px', fontWeight: '600', color: 'var(--text-main)', cursor: 'pointer' }}>All Time</div>
                 </div>
               )}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px' }}>
            {/* KPI Block 1 */}
            <Link to="/audiences" style={{ textDecoration: 'none' }}>
              <div className="interactive-card" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: '16px', padding: '20px', display: 'flex', flexDirection: 'column', boxShadow: '0 4px 6px rgba(0,0,0,0.02)', height: '100%' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', fontSize: '13px', fontWeight: '700', marginBottom: '12px' }}>
                  <Users size={16} color="#94a3b8" /> New Followers
                </div>
                <div style={{ fontSize: '32px', fontWeight: '800', color: 'var(--text-main)', marginBottom: '8px', letterSpacing: '-0.5px' }}>{displayStats.newFollowers}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: '#10b981', fontWeight: '700', background: '#d1fae5', padding: '4px 8px', borderRadius: '6px', alignSelf: 'flex-start' }}>
                  +14% <span style={{ color: '#047857', fontWeight: '600' }}>vs last period</span>
                </div>
              </div>
            </Link>
            
            {/* KPI Block 2 */}
            <Link to="/automations" style={{ textDecoration: 'none' }}>
              <div className="interactive-card" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-subtle)', borderRadius: '16px', padding: '20px', display: 'flex', flexDirection: 'column', boxShadow: '0 4px 6px rgba(0,0,0,0.02)', height: '100%' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', color: 'var(--text-muted)', fontSize: '13px', fontWeight: '700', marginBottom: '12px' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><MessageCircle size={16} color="#94a3b8" /> Automations Fired</span>
                  <span style={{ fontSize: '11px', color: '#3b82f6', background: 'rgba(59, 130, 246, 0.1)', padding: '3px 8px', borderRadius: '999px' }}>{setupStatus.automationsCount} Created →</span>
                </div>
                <div style={{ fontSize: '32px', fontWeight: '800', color: 'var(--text-main)', marginBottom: '8px', letterSpacing: '-0.5px' }}>{displayStats.automationsFired}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: '#10b981', fontWeight: '700', background: '#d1fae5', padding: '4px 8px', borderRadius: '6px', alignSelf: 'flex-start' }}>
                  +24% <span style={{ color: '#047857', fontWeight: '600' }}>vs last period</span>
                </div>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
