import React, { useState, useCallback, useEffect } from 'react';
import { 
  ReactFlow, 
  MiniMap, 
  Controls, 
  Background, 
  useNodesState, 
  useEdgesState, 
  addEdge,
  Handle,
  Position
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Save, Play, ArrowLeft, MessageSquare, Zap, Activity, Trash2, Plus, Info, Sparkles, Instagram, Link as LinkIcon, HelpCircle, ShieldAlert, ShieldCheck, EyeOff, UserCheck } from 'lucide-react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { API_BASE_URL } from '../config';
import { useNotification } from '../App';
import { useAuth } from '../context/AuthContext';
import { Crown } from 'lucide-react';
import { getTemplateData } from '../utils/flowTemplates';
import ModerationShieldModal from '../components/ModerationShieldModal';
import EditorNavbar from '../components/EditorNavbar';


const MessageNode = ({ data }) => (
  <div style={{ position: 'relative' }}>
    {data.noteTop && (
      <div style={{ position: 'absolute', bottom: '100%', left: '50%', transform: 'translateX(-50%)', marginBottom: '12px', background: '#ffedd5', padding: '8px 12px', borderRadius: '8px', fontSize: '10px', color: '#9a3412', width: '220px', textAlign: 'center', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', whiteSpace: 'pre-wrap' }}>
        {data.noteTop}
      </div>
    )}
    <div style={{ 
      padding: '0', background: 'var(--bg-card)', borderRadius: '12px', border: '1px solid var(--border-subtle)', width: '280px',
      boxShadow: '0 4px 12px rgba(0,0,0,0.05)', overflow: 'visible', position: 'relative'
    }}>
      <Handle type="target" position={Position.Left} style={{ background: 'var(--text-muted)', width: '8px', height: '8px', marginLeft: '-4px' }} />
      <div style={{ background: 'var(--sidebar-bg)', padding: '12px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', gap: '8px', borderTopLeftRadius: '12px', borderTopRightRadius: '12px' }}>
        <div style={{ background: 'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)', borderRadius: '50%', padding: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Instagram size={14} color="white" />
        </div>
        <span style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-main)', whiteSpace: 'pre-wrap' }}>{data.title || 'Instagram\nSend Message'}</span>
      </div>
      <div style={{ padding: '16px', fontSize: '13px', color: 'var(--text-main)', minHeight: '40px', whiteSpace: 'pre-wrap', lineHeight: '1.5' }}>
        {data.text || <span style={{ opacity: 0.5, fontStyle: 'italic' }}>Click to edit text...</span>}
      </div>
      
      {data.buttons && data.buttons.length > 0 && (
        <div style={{ padding: '0 12px 12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {data.buttons.map(btn => {
            const missingUrl = btn.type === 'url' && (!btn.url || !btn.url.trim() || /^https?:\/\/?$/i.test(btn.url.trim()));
            return (
              <div key={btn.id} style={{ position: 'relative', border: `1px solid ${missingUrl ? '#f59e0b' : '#3b82f6'}`, padding: '10px', borderRadius: '8px', textAlign: 'center', fontSize: '13px', fontWeight: '700', color: missingUrl ? '#d97706' : '#3b82f6', background: 'var(--sidebar-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', boxShadow: '0 1px 2px rgba(0,0,0,0.05)', width: '100%', boxSizing: 'border-box' }}>
                <span style={{ whiteSpace: 'normal', wordBreak: 'break-word', flex: 1 }}>{btn.text}</span>
                {missingUrl && <span style={{ fontSize: '10px', fontWeight: '700', background: '#fef3c7', color: '#b45309', padding: '2px 6px', borderRadius: '4px' }}>Set URL</span>}
                {btn.type === 'url' && <LinkIcon size={14} color={missingUrl ? '#d97706' : '#3b82f6'} style={{ flexShrink: 0 }} />}
                <Handle type="source" position={Position.Right} id={btn.id} style={{ background: '#3b82f6', width: '10px', height: '10px', right: '-5px', border: '2px solid white' }} />
              </div>
            );
          })}
        </div>
      )}

      {data.isFollowGatePrompt && (
        <div style={{ margin: '0 12px 12px', padding: '10px', border: '1px solid #a7f3d0', borderRadius: '8px', background: '#ecfdf5', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ fontSize: '10px', fontWeight: '800', color: '#047857', textTransform: 'uppercase' }}>Auto Follow-Gate Buttons</div>
          <div style={{ display: 'flex', gap: '6px' }}>
            <span style={{ flex: 1, fontSize: '11px', fontWeight: '700', background: 'white', color: '#2563eb', border: '1px solid #bfdbfe', padding: '5px 8px', borderRadius: '6px', textAlign: 'center' }}>
              View Profile ↗
            </span>
            <span style={{ flex: 1, fontSize: '11px', fontWeight: '700', background: 'white', color: '#059669', border: '1px solid #a7f3d0', padding: '5px 8px', borderRadius: '6px', textAlign: 'center' }}>
              I've Followed! ✅
            </span>
          </div>
        </div>
      )}

      {data.waitAction && (
        <div style={{ margin: '0 12px 12px', padding: '10px', border: '1px solid #bfdbfe', borderRadius: '8px', background: '#eff6ff', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ color: '#3b82f6' }}>⏱️</div>
            <span style={{ fontSize: '12px', color: '#1e3a8a', fontWeight: '600' }}>{data.waitAction}</span>
          </div>
          {(data.captureField === 'email' || data.syncToCrm) && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '10px', fontWeight: '700', background: '#dcfce7', color: '#15803d', padding: '2px 8px', borderRadius: '999px' }}>
                CRM Email Sync
              </span>
              {data.crmTag && (
                <span style={{ fontSize: '10px', fontWeight: '600', background: '#ede9fe', color: '#6d28d9', padding: '2px 8px', borderRadius: '999px' }}>
                  Tag: {data.crmTag}
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {(data.enableCoupon || data.couponCode) && (
        <div style={{ margin: '0 12px 12px', padding: '10px', border: '1px solid #fde68a', borderRadius: '8px', background: '#fffbeb', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
            <span style={{ fontSize: '11px', color: '#92400e', fontWeight: '800' }}>🎟️ VIP Promo: {data.couponCode || 'VIP20'}</span>
            <span style={{ fontSize: '10px', fontWeight: '700', background: '#fef3c7', color: '#b45309', padding: '2px 6px', borderRadius: '999px' }}>
              {data.uniquePerUser !== false ? 'Unique / Viewer' : 'Fixed Code'}
            </span>
          </div>
          {data.crmTag && (
            <span style={{ fontSize: '10px', fontWeight: '600', background: '#ede9fe', color: '#6d28d9', padding: '2px 8px', borderRadius: '999px', alignSelf: 'flex-start' }}>
              Tag: {data.crmTag}
            </span>
          )}
        </div>
      )}

      {data.customHandles && data.customHandles.length > 0 ? (
        <div style={{ padding: '0 12px 12px', display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'flex-end', position: 'relative' }}>
          {data.customHandles.map((handle, idx) => (
            <div key={handle.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', position: 'relative', opacity: handle.disabled ? 0.4 : 1 }}>
              <span style={{ fontSize: '11px', fontWeight: '600', color: handle.color || 'var(--text-muted)' }}>{handle.text}</span>
              <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: handle.color || '#cbd5e1', border: '2px solid white', boxShadow: '0 0 0 1px var(--border-subtle)', position: 'relative', zIndex: 2 }}>
                <Handle type="source" position={Position.Right} id={handle.id} style={{ background: 'transparent', border: 'none', width: '100%', height: '100%', right: '-6px', top: '50%', transform: 'translateY(-50%)' }} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        (!data.buttons || data.buttons.length === 0) && (
          <div style={{ padding: '0 12px 12px', display: 'flex', justifyContent: 'flex-end', position: 'relative' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '11px', fontWeight: '600', color: 'var(--text-muted)' }}>Next Step</span>
              <Handle type="source" position={Position.Right} style={{ background: 'var(--text-muted)', width: '8px', height: '8px', right: '-4px' }} />
            </div>
          </div>
        )
      )}
    </div>
  </div>
);

const TriggerNode = ({ data }) => (
  <div style={{ position: 'relative' }}>
    <div style={{ 
      padding: '0', background: 'var(--bg-card)', borderRadius: '12px', border: '1px solid var(--border-subtle)', width: '280px',
      boxShadow: '0 4px 12px rgba(0,0,0,0.05)', overflow: 'visible'
    }}>
      <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', background: 'var(--sidebar-bg)', borderTopLeftRadius: '12px', borderTopRightRadius: '12px', borderBottom: '1px solid var(--border-subtle)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Zap size={14} color="#64748b" />
          <span style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-main)' }}>{data.title || 'When...'}</span>
        </div>
        {data.triggerSource === 'story' && (
          <span style={{ fontSize: '10px', fontWeight: '800', background: '#fdf2f8', color: '#db2777', border: '1px solid #fbcfe8', padding: '2px 8px', borderRadius: '999px' }}>
            Story VIP
          </span>
        )}
      </div>
      
      <div style={{ padding: '12px' }}>
        {data.triggers && data.triggers.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {data.triggers.map((trigger, idx) => (
              <div key={idx} style={{ padding: '10px', background: 'var(--sidebar-bg)', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <div style={{ background: 'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)', borderRadius: '50%', padding: '2px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Instagram size={10} color="white" />
                  </div>
                  <span style={{ fontSize: '12px', color: 'var(--text-main)', fontWeight: '700' }}>{trigger.title}</span>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', paddingLeft: '22px' }}>{trigger.subtext}</div>
              </div>
            ))}
            {data.keyword && (
              <div style={{ fontSize: '11px', fontWeight: '700', color: '#4f46e5', background: '#eef2ff', padding: '6px 10px', borderRadius: '6px' }}>
                {data.keyword === '*'
                  ? (data.triggerSource === 'story' ? 'Match: Any Story Reply / Mention' : 'Match: Any Message / Comment')
                  : `Keywords: ${data.keyword}`}
              </div>
            )}
          </div>
        ) : (
          <div style={{ padding: '10px', background: 'var(--sidebar-bg)', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
              <div style={{ background: 'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)', borderRadius: '50%', padding: '2px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Instagram size={10} color="white" />
              </div>
              <span style={{ fontSize: '12px', color: 'var(--text-main)', fontWeight: '700' }}>
                {data.text || `User comments on your Post or Reel`}
              </span>
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)', paddingLeft: '22px' }}>
              {data.keyword ? `Keyword: ${data.keyword}` : 'Any message or comment'}
            </div>
          </div>
        )}

        <div style={{ marginTop: '12px', textAlign: 'center' }}>
          <button 
            style={{ width: '100%', padding: '8px', background: 'transparent', border: '1px dashed transparent', borderRadius: '6px', color: '#3b82f6', fontSize: '12px', fontWeight: '700', cursor: 'pointer', transition: 'all 0.2s' }}
            onMouseOver={(e) => { e.currentTarget.style.border = '1px dashed #3b82f6'; e.currentTarget.style.background = 'rgba(59, 130, 246, 0.05)'; }}
            onMouseOut={(e) => { e.currentTarget.style.border = '1px dashed transparent'; e.currentTarget.style.background = 'transparent'; }}
          >
            + New Trigger
          </button>
        </div>
      </div>
      
      <Handle type="source" position={Position.Right} style={{ background: 'var(--text-muted)', width: '8px', height: '8px', right: '-4px' }} />
    </div>
  </div>
);

const ConditionNode = ({ data }) => {
  const isModeration =
    data.conditionType === 'ai_sentiment_moderation' ||
    data.useAiFilter !== undefined ||
    String(data.condition || '').toLowerCase().includes('negative') ||
    String(data.condition || '').toLowerCase().includes('spam');

  if (isModeration) {
    const categories = Array.isArray(data.filterCategories) && data.filterCategories.length > 0
      ? data.filterCategories
      : ['negative', 'toxic', 'spam', 'links'];

    return (
      <div style={{
        padding: 0, background: 'var(--bg-card)', borderRadius: '14px', border: '2px solid #8b5cf6', width: '290px',
        boxShadow: '0 8px 20px rgba(139, 92, 246, 0.14)', overflow: 'visible', position: 'relative'
      }}>
        <Handle type="target" position={Position.Left} style={{ background: '#8b5cf6', width: '10px', height: '10px', marginLeft: '-5px' }} />
        <div style={{ background: 'linear-gradient(135deg, #f5f3ff 0%, #fff1f2 100%)', padding: '12px 14px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTopLeftRadius: '12px', borderTopRightRadius: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ width: '26px', height: '26px', borderRadius: '8px', background: 'linear-gradient(135deg, #ef4444 0%, #7c3aed 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}>
              <ShieldAlert size={14} />
            </div>
            <span style={{ fontSize: '12px', fontWeight: '800', color: '#4c1d95' }}>AI Sentiment & Spam Filter</span>
          </div>
          <span style={{ fontSize: '10px', fontWeight: '800', padding: '2px 7px', borderRadius: '999px', background: '#ede9fe', color: '#6d28d9', textTransform: 'uppercase' }}>
            {data.sensitivity || 'balanced'}
          </span>
        </div>

        <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
            {categories.map((cat) => (
              <span key={cat} style={{ fontSize: '10px', fontWeight: '700', padding: '2px 8px', borderRadius: '999px', background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca', textTransform: 'capitalize' }}>
                {cat}
              </span>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '4px', borderTop: '1px dashed var(--border-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', position: 'relative' }}>
              <span style={{ fontSize: '11px', fontWeight: '700', color: '#dc2626' }}>Toxic / Spam Detected →</span>
              <Handle type="source" position={Position.Right} id="true" style={{ background: '#ef4444', width: '10px', height: '10px', right: '-5px', border: '2px solid white' }} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', position: 'relative' }}>
              <span style={{ fontSize: '11px', fontWeight: '600', color: '#059669' }}>Safe Comment →</span>
              <Handle type="source" position={Position.Right} id="false" style={{ background: '#10b981', width: '10px', height: '10px', right: '-5px', border: '2px solid white' }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isFollowGate =
    data.conditionType === 'is_follower' ||
    data.requireFollowGate === true ||
    String(data.condition || '').toLowerCase().includes('follow');

  if (isFollowGate) {
    return (
      <div style={{
        padding: 0, background: 'var(--bg-card)', borderRadius: '14px', border: '2px solid #10b981', width: '275px',
        boxShadow: '0 8px 20px rgba(16, 185, 129, 0.14)', overflow: 'visible', position: 'relative'
      }}>
        <Handle type="target" position={Position.Left} style={{ background: '#10b981', width: '10px', height: '10px', marginLeft: '-5px' }} />
        <div style={{ background: 'linear-gradient(135deg, #ecfdf5 0%, #eff6ff 100%)', padding: '12px 14px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTopLeftRadius: '12px', borderTopRightRadius: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ width: '26px', height: '26px', borderRadius: '8px', background: 'linear-gradient(135deg, #10b981 0%, #0ea5e9 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}>
              <UserCheck size={14} />
            </div>
            <span style={{ fontSize: '12px', fontWeight: '800', color: '#065f46' }}>Follow Status Check</span>
          </div>
          <span style={{ fontSize: '10px', fontWeight: '800', padding: '2px 7px', borderRadius: '999px', background: '#d1fae5', color: '#047857' }}>
            AUTO API
          </span>
        </div>
        <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: '600' }}>
            Verify if user follows your profile before sending freebie link
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '6px', borderTop: '1px dashed var(--border-subtle)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', position: 'relative' }}>
              <span style={{ fontSize: '11px', fontWeight: '700', color: '#059669' }}>Following (True) →</span>
              <Handle type="source" position={Position.Right} id="true" style={{ background: '#10b981', width: '10px', height: '10px', right: '-5px', border: '2px solid white' }} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', position: 'relative' }}>
              <span style={{ fontSize: '11px', fontWeight: '700', color: '#d97706' }}>Not Following (False) →</span>
              <Handle type="source" position={Position.Right} id="false" style={{ background: '#f59e0b', width: '10px', height: '10px', right: '-5px', border: '2px solid white' }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      padding: '12px', background: 'var(--bg-card)', borderRadius: '12px', border: '1px solid #ec4899', minWidth: '180px'
    }}>
      <Handle type="target" position={Position.Top} style={{ background: '#ec4899' }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
        <Activity size={14} color="#ec4899" />
        <span style={{ fontSize: '12px', fontWeight: '800' }}>Wait / Condition</span>
      </div>
      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
        <span style={{ color: '#ec4899', fontWeight: 'bold' }}>{data.condition || 'Condition Check'}</span>
      </div>
      <Handle type="source" position={Position.Bottom} id="true" style={{ background: '#10b981', left: '30%' }} />
      <Handle type="source" position={Position.Bottom} id="false" style={{ background: '#ef4444', left: '70%' }} />
    </div>
  );
};

const ActionNode = ({ data }) => {
  const act = data.action || 'hide_comment';
  const isDelete = act === 'delete_comment';
  const isHide = act === 'hide_comment';

  return (
    <div style={{
      padding: 0, background: 'var(--bg-card)', borderRadius: '14px', border: `2px solid ${isDelete ? '#ef4444' : '#f43f5e'}`, width: '250px',
      boxShadow: '0 8px 20px rgba(244, 63, 94, 0.12)', overflow: 'visible', position: 'relative'
    }}>
      <Handle type="target" position={Position.Left} style={{ background: '#f43f5e', width: '10px', height: '10px', marginLeft: '-5px' }} />
      <div style={{ background: isDelete ? '#fef2f2' : '#fff1f2', padding: '12px 14px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', gap: '8px', borderTopLeftRadius: '12px', borderTopRightRadius: '12px' }}>
        <div style={{ width: '26px', height: '26px', borderRadius: '8px', background: isDelete ? '#dc2626' : '#e11d48', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white' }}>
          {isDelete ? <Trash2 size={14} /> : isHide ? <EyeOff size={14} /> : <ShieldCheck size={14} />}
        </div>
        <span style={{ fontSize: '12px', fontWeight: '800', color: '#881337' }}>
          {isDelete ? 'Delete Comment' : isHide ? (data.title || 'Hide Comment Shield') : (data.title || 'System Action')}
        </span>
      </div>
      <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <div style={{ fontSize: '12px', fontWeight: '600', color: 'var(--text-main)' }}>
          {isDelete ? 'Permanently delete flagged comment' : isHide ? 'Hide comment on Instagram / Facebook instantly' : `Tag contact: ${data.tagValue || 'Lead'}`}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '2px' }}>
          {data.tagSpammer !== false && (isHide || isDelete) && (
            <span style={{ fontSize: '10px', fontWeight: '700', background: '#fef2f2', color: '#b91c1c', padding: '2px 8px', borderRadius: '999px' }}>
              Tag: {data.tagValue || 'Spam / Negative'}
            </span>
          )}
          {data.muteOffender && (
            <span style={{ fontSize: '10px', fontWeight: '700', background: '#fef3c7', color: '#b45309', padding: '2px 8px', borderRadius: '999px' }}>
              Auto-Mute DMs
            </span>
          )}
        </div>
      </div>
      <Handle type="source" position={Position.Right} style={{ background: '#94a3b8', width: '8px', height: '8px', right: '-4px' }} />
    </div>
  );
};

const AiNode = ({ data }) => (
  <div style={{ 
    padding: '12px', 
    background: 'linear-gradient(135deg, #faf5ff 0%, #ffffff 100%)', 
    borderRadius: '12px', 
    border: '2px solid #a855f7', 
    minWidth: '200px',
    boxShadow: '0 8px 20px rgba(168, 85, 247, 0.15)',
    position: 'relative',
    overflow: 'hidden'
  }}>
    <div style={{ 
      position: 'absolute', top: '-10px', right: '-10px', width: '40px', height: '40px', 
      background: 'rgba(168, 85, 247, 0.1)', borderRadius: '50%', zIndex: 0 
    }}></div>
    
    <Handle type="target" position={Position.Top} style={{ background: '#a855f7' }} />
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', position: 'relative', zIndex: 1 }}>
      <div style={{ padding: '4px', background: '#f5f3ff', borderRadius: '6px' }}>
        <Sparkles size={14} color="#a855f7" />
      </div>
      <span style={{ fontSize: '13px', fontWeight: '800', color: '#6b21a8' }}>AI Agent Response</span>
    </div>
    <div style={{ fontSize: '11px', color: '#7e22ce', fontWeight: '600', marginBottom: '4px' }}>
      Brain: <span style={{ color: '#581c87' }}>AI Studio Config</span>
    </div>
    <p style={{ fontSize: '10px', color: '#9333ea', margin: 0, opacity: 0.8, fontStyle: 'italic' }}>
      "Will respond dynamically based on personality and history."
    </p>
    <Handle type="source" position={Position.Bottom} style={{ background: '#a855f7' }} />
  </div>
);

const nodeTypes = {
  message: MessageNode,
  trigger: TriggerNode,
  condition: ConditionNode,
  action: ActionNode,
  ai: AiNode,
};

const StableInput = ({ value, onChange, placeholder, isTextArea = false }) => {
  const [localValue, setLocalValue] = useState(value);

  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  const commit = () => {
    if (localValue !== value) {
      onChange(localValue);
    }
  };

  if (isTextArea) {
    return (
      <textarea
        value={localValue}
        onChange={(e) => setLocalValue(e.target.value)}
        onBlur={commit}
        placeholder={placeholder}
        style={{ width: '100%', minHeight: '120px', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-subtle)', outline: 'none', resize: 'none' }}
      />
    );
  }

  return (
    <input
      type="text"
      value={localValue}
      onChange={(e) => setLocalValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && commit()}
      placeholder={placeholder}
      style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid var(--border-subtle)', outline: 'none' }}
    />
  );
};


export default function FlowBuilder() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { notify } = useNotification();
  const { user } = useAuth();
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [flowName, setFlowName] = useState('New Automation Flow');
  const [selectedNode, setSelectedNode] = useState(null);
  const [rfInstance, setRfInstance] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showModerationModal, setShowModerationModal] = useState(false);
  const [testCommentInput, setTestCommentInput] = useState('');
  const [testCommentResult, setTestCommentResult] = useState(null);
  const [testingComment, setTestingComment] = useState(false);

  const handleTestModerationNode = async () => {
    if (!testCommentInput.trim() || !selectedNode) return;
    setTestingComment(true);
    try {
      const token = localStorage.getItem('insta_agent_token');
      const res = await fetch(`${API_BASE_URL}/api/moderation/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ text: testCommentInput.trim(), config: selectedNode.data || {} })
      });
      const data = await res.json();
      if (res.ok && data.result) {
        setTestCommentResult(data.result);
      } else {
        notify(data.error || 'Filter test failed', 'error');
      }
    } catch {
      notify('Network error while testing filter', 'error');
    } finally {
      setTestingComment(false);
    }
  };

  const handleGenerateAI = async (type) => {
    const promptText = window.prompt(`What should the AI write for ${type}?`);
    if (!promptText) return;
    
    notify("Generating with AI...", "info");
    try {
      const token = localStorage.getItem('insta_agent_token');
      const res = await fetch(`${API_BASE_URL}/api/ai/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ prompt: promptText, type })
      });
      const data = await res.json();
      
      const generated = data.generatedText || data.response;
      if (res.ok && generated) {
        if (type === 'message') updateNodeData('text', generated);
        if (type === 'keywords') updateNodeData('keyword', (selectedNode.data.keyword ? selectedNode.data.keyword + ', ' : '') + generated);
        notify("AI generation successful!", "success");
      } else {
        notify(data.error || "AI generation failed.", "error");
      }
    } catch(e) {
      notify("AI generation error.", "error");
    }
  };

  const onConnect = useCallback((params) => setEdges((eds) => addEdge(params, eds)), [setEdges]);

  useEffect(() => {
    if (id !== 'new') {
      fetchFlow();
    } else {
      const params = new URLSearchParams(location.search);
      const templateId = params.get('template');
      
      const tplData = getTemplateData(templateId);
      setFlowName(tplData.name);
      setNodes(tplData.nodes);
      setEdges(tplData.edges);
    }
  }, [id, location]);

  const fetchFlow = async () => {
    const token = localStorage.getItem('insta_agent_token');
    try {
      const res = await fetch(`${API_BASE_URL}/api/flows/${id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) return;
      const data = await res.json();
      setFlowName(data.name || 'Automation Flow');
      setNodes(Array.isArray(data.nodes) ? data.nodes : []);
      setEdges(Array.isArray(data.edges) ? data.edges : []);
    } catch (err) {
      console.error("Error loading flow:", err);
    }
  };

  const saveFlow = async () => {
    setIsSaving(true);
    const token = localStorage.getItem('insta_agent_token');
    const method = id === 'new' ? 'POST' : 'PUT';
    const url = id === 'new' ? `${API_BASE_URL}/api/flows` : `${API_BASE_URL}/api/flows/${id}`;

    try {
      const triggerNode = nodes.find(n => n.type === 'trigger');
      const triggerKW = (triggerNode?.data?.keyword || '').trim();
      if (!triggerKW) {
        notify("Please enter a Target Keyword on the Trigger node so the automation knows when to fire.", "warning");
      }

      const res = await fetch(url, {
        method,
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: flowName,
          nodes,
          edges,
          status: 'Active',
          triggerKeyword: triggerKW
        })
      });
      if (res.ok) {
        const saved = await res.json();
        const unsetBtnNode = nodes.find(n =>
          (n.data?.buttons || []).some(b => b.type === 'url' && (!b.url || !b.url.trim() || /^https?:\/\/?$/i.test(b.url.trim())))
        );
        notify(
          unsetBtnNode
            ? `Flow published! Tip: click "${unsetBtnNode.data?.title || 'Send Message'}" to add your link URL to the button.`
            : "Flow published successfully!",
          "success"
        );
        if (id === 'new') navigate(`/flow-builder/${saved._id || saved.id}`);
      } else {
        notify("Failed to publish flow", "error");
      }
    } catch (err) {
      console.error("Save error:", err);
      notify("Network error while saving", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const addNode = (type) => {
    let position = { x: 100, y: 100 };
    if (rfInstance) {
      const centerX = window.innerWidth / 2;
      const centerY = window.innerHeight / 2;
      if (rfInstance.screenToFlowPosition) {
        position = rfInstance.screenToFlowPosition({ x: centerX, y: centerY });
      } else {
        const { x, y, zoom } = rfInstance.getViewport();
        position = { x: (centerX - x) / zoom, y: (centerY - y) / zoom };
      }
    } else {
      position = { x: Math.random() * 200 + 100, y: Math.random() * 200 + 100 };
    }

    const newNode = {
      id: Math.random().toString(36).substr(2, 9),
      type,
      position,
      data: type === 'action'
        ? { title: 'Hide Comment Shield', action: 'hide_comment', tagSpammer: true, tagValue: 'Spam / Negative', muteOffender: false }
        : { text: type === 'message' ? 'New Message...' : type === 'condition' ? 'Condition Check' : 'User comments', keyword: '' },
    };
    setNodes((nds) => nds.concat(newNode));
  };

  const onNodeClick = useCallback((event, node) => {
    setSelectedNode(node);
    setTestCommentResult(null);
  }, []);

  const onPaneClick = useCallback(() => {
    setSelectedNode(null);
  }, []);

  const updateNodeData = (field, value) => {
    if (!selectedNode) return;
    
    setNodes(nds => nds.map(node => {
      if (node.id === selectedNode.id) {
        return { ...node, data: { ...node.data, [field]: value } };
      }
      return node;
    }));

    setSelectedNode(prev => ({
      ...prev,
      data: { ...prev.data, [field]: value }
    }));
  };

  const hasModerationFeature =
    nodes.some(n => n.type === 'condition' && (n.data?.conditionType === 'ai_sentiment_moderation' || n.data?.action === 'hide_comment')) ||
    nodes.some(n => n.type === 'action' && (n.data?.action === 'hide_comment' || n.data?.action === 'delete_comment'));

  return (
    <div className="flowbuilder-shell">
      <EditorNavbar
        onBack={() => {
          const params = new URLSearchParams(location.search);
          const returnTo = params.get('returnTo');
          if (returnTo === '/automations' || returnTo === 'automations') {
            navigate('/automations');
          } else if (id === 'new' && params.get('template')) {
            navigate('/dashboard?openTemplates=true');
          } else {
            navigate('/dashboard');
          }
        }}
        title={flowName}
        onTitleChange={setFlowName}
        titlePlaceholder="Name your flow..."
        badge={id && id !== 'new' ? (
          <span style={{ background: '#ecfdf5', color: '#059669', padding: '3px 9px', borderRadius: '999px', fontSize: '11px', fontWeight: '700', border: '1px solid #a7f3d0', flexShrink: 0 }}>
            Active
          </span>
        ) : null}
        showModerationLogs={hasModerationFeature}
        onOpenModerationLogs={() => setShowModerationModal(true)}
        primaryLabel={isSaving ? 'Saving...' : (id === 'new' ? 'Publish' : 'Update')}
        onPrimaryClick={saveFlow}
        primaryLoading={isSaving}
      />

      <div style={{ flex: 1, display: 'flex', position: 'relative', minHeight: 0, overflow: 'hidden' }}>
        {/* Sidebar / Properties Panel - ONLY VISIBLE WHEN A NODE IS SELECTED */}
        {selectedNode && (
          <div style={{ width: 'min(320px, 85vw)', background: 'var(--bg-card)', borderRight: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', zIndex: 10, boxShadow: '2px 0 8px rgba(0,0,0,0.05)' }}>
            <div style={{ flex: 1, padding: '24px', overflowY: 'auto' }}>
              <div style={{ padding: '0 0 20px', marginBottom: '20px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h4 style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px', margin: 0 }}>
                    Node Properties
                  </h4>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                    Editing {selectedNode.type === 'trigger' ? 'Flow Trigger' : 'Message Action'}
                  </div>
                </div>
                <button onClick={() => setSelectedNode(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                  ✕
                </button>
              </div>
              
              {selectedNode.type === 'trigger' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div className="input-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <label style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-muted)', display: 'block', margin: 0 }}>Keyword Trigger</label>
                      <button onClick={() => handleGenerateAI('keywords')} style={{ background: '#f5f3ff', color: 'var(--accent-color)', border: '1px solid #e9d5ff', padding: '4px 8px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}>
                         <Sparkles size={12} /> Auto-Gen
                      </button>
                    </div>
                    <StableInput 
                      value={selectedNode.data.text || ''}
                      onChange={(val) => updateNodeData('text', val)}
                      placeholder="e.g. User comments START"
                    />
                  </div>
                  <div className="input-group">
                    <label style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-muted)', display: 'block', marginBottom: '8px' }}>Trigger Channel Scope</label>
                    <select
                      value={selectedNode.data.triggerSource || ''}
                      onChange={(e) => updateNodeData('triggerSource', e.target.value)}
                      style={{ width: '100%', padding: '9px 10px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-card)', color: 'var(--text-main)', fontSize: '12px', fontWeight: '600', outline: 'none' }}
                    >
                      <option value="">All Messages &amp; Comments</option>
                      <option value="story">Stories Only (Replies &amp; Mentions)</option>
                      <option value="dm">DMs Only</option>
                      <option value="comment">Comments Only</option>
                    </select>
                  </div>
                  <div className="input-group">
                    <label style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-muted)', display: 'block', marginBottom: '8px' }}>Target Keyword (for matching)</label>
                    <StableInput 
                      value={selectedNode.data.keyword || ''}
                      onChange={(val) => updateNodeData('keyword', val)}
                      placeholder="e.g. START or * for any"
                    />
                  </div>
                  <div className="input-group">
                    <label style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-muted)', display: 'block', marginBottom: '8px' }}>Additional Triggers</label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '8px' }}>
                      {(selectedNode.data.triggers || []).map((t, idx) => (
                        <div key={idx} style={{ border: '1px solid var(--border-subtle)', padding: '12px', borderRadius: '8px', background: 'var(--sidebar-bg)' }}>
                          <input type="text" value={t.title || ''} onChange={(e) => {
                             const newTriggers = [...(selectedNode.data.triggers || [])];
                             newTriggers[idx] = { ...newTriggers[idx], title: e.target.value };
                             updateNodeData('triggers', newTriggers);
                          }} style={{ width: '100%', marginBottom: '8px', padding: '8px', borderRadius: '6px', border: '1px solid var(--border-subtle)', outline: 'none', fontSize: '12px', background: 'var(--bg-card)', color: 'var(--text-main)' }} placeholder="Title (e.g. User sends a message)" />
                          <input type="text" value={t.subtext || ''} onChange={(e) => {
                             const newTriggers = [...(selectedNode.data.triggers || [])];
                             newTriggers[idx] = { ...newTriggers[idx], subtext: e.target.value };
                             updateNodeData('triggers', newTriggers);
                          }} style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid var(--border-subtle)', outline: 'none', fontSize: '12px', background: 'var(--bg-card)', color: 'var(--text-main)' }} placeholder="Subtext (e.g. Message contains ebook)" />
                          <button onClick={() => {
                             const newTriggers = [...(selectedNode.data.triggers || [])];
                             newTriggers.splice(idx, 1);
                             updateNodeData('triggers', newTriggers);
                          }} style={{ background: 'none', border: 'none', color: '#ef4444', marginTop: '8px', cursor: 'pointer', fontSize: '12px', fontWeight: '600' }}><Trash2 size={12} style={{marginRight: '4px', verticalAlign: 'middle'}}/>Remove</button>
                        </div>
                      ))}
                    </div>
                    <button onClick={() => {
                       const newTriggers = [...(selectedNode.data.triggers || []), { title: 'New Trigger', subtext: 'Trigger details' }];
                       updateNodeData('triggers', newTriggers);
                    }} style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px dashed #cbd5e1', background: 'var(--sidebar-bg)', color: 'var(--text-muted)', fontSize: '12px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                      <Plus size={14} /> Add Trigger
                    </button>
                  </div>
                  <div className="input-group">
                    <label style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-muted)', display: 'block', marginBottom: '8px' }}>Public Comment Reply (optional)</label>
                    <StableInput 
                      value={selectedNode.data.publicReplyText || ''}
                      onChange={(val) => updateNodeData('publicReplyText', val)}
                      placeholder="e.g. Thank you! Check your DMs 🚀"
                    />
                  </div>
                </div>
              )}

              {selectedNode.type === 'message' && (
                <>
                  <div className="input-group" style={{ marginBottom: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <label style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-muted)', display: 'block', margin: 0 }}>Message Text</label>
                      <button onClick={() => handleGenerateAI('message')} style={{ background: '#f5f3ff', color: 'var(--accent-color)', border: '1px solid #e9d5ff', padding: '4px 8px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}>
                         <Sparkles size={12} /> Auto-Gen
                      </button>
                    </div>
                    <StableInput 
                      value={selectedNode.data.text || ''}
                      onChange={(val) => updateNodeData('text', val)}
                      isTextArea={true}
                    />
                  </div>
                  <div className="input-group">
                    <label style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-muted)', display: 'block', marginBottom: '8px' }}>Buttons</label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '8px' }}>
                      {(selectedNode.data.buttons || []).map((btn, idx) => (
                        <div key={btn.id || idx} style={{ border: '1px solid var(--border-subtle)', padding: '12px', borderRadius: '8px', background: 'var(--sidebar-bg)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                            <input
                              type="text"
                              value={btn.text}
                              onChange={(e) => {
                                const newButtons = [...(selectedNode.data.buttons || [])];
                                newButtons[idx] = { ...newButtons[idx], text: e.target.value };
                                updateNodeData('buttons', newButtons);
                              }}
                              placeholder="Button Text"
                              style={{ flex: 1, padding: '8px', borderRadius: '6px', border: '1px solid var(--border-subtle)', outline: 'none', fontSize: '12px' }}
                            />
                            <select
                              value={btn.type || 'reply'}
                              onChange={(e) => {
                                const newButtons = [...(selectedNode.data.buttons || [])];
                                newButtons[idx] = { ...newButtons[idx], type: e.target.value };
                                updateNodeData('buttons', newButtons);
                              }}
                              style={{ padding: '8px', borderRadius: '6px', border: '1px solid var(--border-subtle)', outline: 'none', fontSize: '12px', background: 'var(--bg-card)' }}
                            >
                              <option value="reply">Quick Reply</option>
                              <option value="url">Link (URL)</option>
                            </select>
                            <button onClick={() => {
                              const newButtons = (selectedNode.data.buttons || []).filter((_, i) => i !== idx);
                              updateNodeData('buttons', newButtons);
                            }} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '4px' }}>
                              <Trash2 size={14} />
                            </button>
                          </div>
                          {btn.type === 'url' && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <LinkIcon size={12} color="#94a3b8" />
                              <input
                                type="url"
                                value={btn.url || ''}
                                onChange={(e) => {
                                  const newButtons = [...(selectedNode.data.buttons || [])];
                                  newButtons[idx] = { ...newButtons[idx], url: e.target.value };
                                  updateNodeData('buttons', newButtons);
                                }}
                                placeholder="https://..."
                                style={{ flex: 1, padding: '6px 8px', borderRadius: '6px', border: '1px solid var(--border-subtle)', outline: 'none', fontSize: '11px', background: 'var(--bg-card)' }}
                              />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    {(selectedNode.data.buttons || []).length < 3 && (
                      <button onClick={() => {
                        const newButtons = [...(selectedNode.data.buttons || []), { id: `b${Date.now()}`, text: 'New Button', type: 'reply' }];
                        updateNodeData('buttons', newButtons);
                      }} style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px dashed #cbd5e1', background: 'var(--sidebar-bg)', color: 'var(--text-muted)', fontSize: '12px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                        <Plus size={14} /> Add Button
                      </button>
                    )}
                  </div>

                  <div style={{ marginTop: '20px', padding: '14px', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--sidebar-bg)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <div>
                        <div style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-main)' }}>Collect Email & Sync CRM</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Wait for user email reply and save to Contacts CRM</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={selectedNode.data.captureField === 'email' || (typeof selectedNode.data.waitAction === 'string' && selectedNode.data.waitAction.toLowerCase().includes('email'))}
                        onChange={(e) => {
                          const enabled = e.target.checked;
                          setNodes(nds => nds.map(n => n.id === selectedNode.id ? {
                            ...n,
                            data: {
                              ...n.data,
                              captureField: enabled ? 'email' : '',
                              syncToCrm: enabled,
                              waitAction: enabled ? (n.data.waitAction || 'Waiting for Email from contact...') : '',
                              crmTag: enabled ? (n.data.crmTag || 'Email Lead') : n.data.crmTag
                            }
                          } : n));
                          setSelectedNode(prev => ({
                            ...prev,
                            data: {
                              ...prev.data,
                              captureField: enabled ? 'email' : '',
                              syncToCrm: enabled,
                              waitAction: enabled ? (prev.data.waitAction || 'Waiting for Email from contact...') : '',
                              crmTag: enabled ? (prev.data.crmTag || 'Email Lead') : prev.data.crmTag
                            }
                          }));
                        }}
                        style={{ width: '16px', height: '16px', accentColor: '#10b981', cursor: 'pointer' }}
                      />
                    </div>

                    {(selectedNode.data.captureField === 'email' || (typeof selectedNode.data.waitAction === 'string' && selectedNode.data.waitAction.toLowerCase().includes('email'))) && (
                      <>
                        <div>
                          <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>CRM Tag</label>
                          <StableInput
                            value={selectedNode.data.crmTag || 'Email Lead'}
                            onChange={(val) => updateNodeData('crmTag', val)}
                            placeholder="e.g. Email Lead"
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>Invalid Email Retry Prompt</label>
                          <StableInput
                            value={selectedNode.data.invalidReplyText || ''}
                            onChange={(val) => updateNodeData('invalidReplyText', val)}
                            placeholder="Please enter a valid email address..."
                            isTextArea={true}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>External CRM Webhook URL (Optional)</label>
                          <StableInput
                            value={selectedNode.data.crmWebhookUrl || ''}
                            onChange={(val) => updateNodeData('crmWebhookUrl', val)}
                            placeholder="https://hooks.zapier.com/... or Make/CRM webhook"
                          />
                        </div>
                      </>
                    )}
                  </div>

                  <div style={{ marginTop: '14px', padding: '14px', borderRadius: '10px', border: '1px solid var(--border-subtle)', background: 'var(--sidebar-bg)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <div>
                        <div style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-main)' }}>VIP Secret Promo Code</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Send {'{{coupon_code}}'} privately &amp; tag VIPs in CRM</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(selectedNode.data.enableCoupon || selectedNode.data.couponCode)}
                        onChange={(e) => {
                          const enabled = e.target.checked;
                          const patch = {
                            ...selectedNode.data,
                            enableCoupon: enabled,
                            couponCode: enabled ? (selectedNode.data.couponCode || 'VIP20') : '',
                            uniquePerUser: enabled ? (selectedNode.data.uniquePerUser !== false) : false,
                            crmTag: enabled ? (selectedNode.data.crmTag || 'VIP Coupon') : selectedNode.data.crmTag
                          };
                          setNodes(nds => nds.map(n => n.id === selectedNode.id ? { ...n, data: patch } : n));
                          setSelectedNode(prev => ({ ...prev, data: patch }));
                        }}
                        style={{ width: '16px', height: '16px', accentColor: '#f59e0b', cursor: 'pointer' }}
                      />
                    </div>

                    {(selectedNode.data.enableCoupon || selectedNode.data.couponCode) && (
                      <>
                        <div>
                          <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>Promo Code Base</label>
                          <StableInput
                            value={selectedNode.data.couponCode || 'VIP20'}
                            onChange={(val) => updateNodeData('couponCode', val.toUpperCase())}
                            placeholder="e.g. VIP20"
                          />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                          <div>
                            <div style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-main)' }}>Unique private code per viewer</div>
                            <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Generates e.g. VIP20-A4F9 &amp; saves to CRM</div>
                          </div>
                          <input
                            type="checkbox"
                            checked={selectedNode.data.uniquePerUser !== false}
                            onChange={(e) => updateNodeData('uniquePerUser', e.target.checked)}
                            style={{ width: '15px', height: '15px', accentColor: '#7c3aed', cursor: 'pointer' }}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: '11px', fontWeight: '700', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>VIP CRM Tag</label>
                          <StableInput
                            value={selectedNode.data.crmTag || 'VIP Coupon'}
                            onChange={(val) => updateNodeData('crmTag', val)}
                            placeholder="e.g. VIP Coupon"
                          />
                        </div>
                      </>
                    )}
                  </div>
                </>
              )}

              {selectedNode.type === 'condition' && (() => {
                const condTextLower = String(selectedNode.data.condition || '').toLowerCase();
                const effectiveCondType =
                  selectedNode.data.conditionType ||
                  ((condTextLower.includes('negative') || condTextLower.includes('spam') || condTextLower.includes('sentiment'))
                    ? 'ai_sentiment_moderation'
                    : (selectedNode.data.requireFollowGate || condTextLower.includes('follow'))
                      ? 'is_follower'
                      : 'generic');

                return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div className="input-group">
                    <label style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-muted)', display: 'block', marginBottom: '8px' }}>Condition Type</label>
                    <select
                      value={effectiveCondType}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === 'ai_sentiment_moderation') {
                          const patch = {
                            ...selectedNode.data,
                            conditionType: 'ai_sentiment_moderation',
                            condition: 'AI Sentiment + Spam Filter',
                            sensitivity: selectedNode.data.sensitivity || 'balanced',
                            filterCategories: selectedNode.data.filterCategories || ['negative', 'toxic', 'spam', 'links'],
                            blockedKeywords: selectedNode.data.blockedKeywords ?? 'fake, scam, fraud, spam, phishing, bot, trash, worst',
                            allowKeywords: selectedNode.data.allowKeywords ?? 'love, fire, sick edit, price, info, link',
                            useAiFilter: selectedNode.data.useAiFilter !== false
                          };
                          setNodes(nds => nds.map(n => n.id === selectedNode.id ? { ...n, data: patch } : n));
                          setSelectedNode(prev => ({ ...prev, data: patch }));
                        } else if (val === 'is_follower') {
                          const patch = {
                            ...selectedNode.data,
                            conditionType: 'is_follower',
                            condition: 'Is Follower',
                            requireFollowGate: true,
                            profileButtonText: selectedNode.data.profileButtonText || 'View Profile',
                            recheckButtonText: selectedNode.data.recheckButtonText || "I've Followed! ✅",
                            retryMessage: selectedNode.data.retryMessage || "It looks like you haven't followed yet! Please tap View Profile to follow first, then tap Try Again below. 😊"
                          };
                          setNodes(nds => nds.map(n => n.id === selectedNode.id ? { ...n, data: patch } : n));
                          setSelectedNode(prev => ({ ...prev, data: patch }));
                        } else {
                          updateNodeData('conditionType', 'generic');
                        }
                      }}
                      style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-card)', color: 'var(--text-main)', fontSize: '12px', fontWeight: '600', outline: 'none' }}
                    >
                      <option value="is_follower">✅ Verify Profile Follow Status (Follow Gate)</option>
                      <option value="ai_sentiment_moderation">🛡️ AI Sentiment & Spam Filter</option>
                      <option value="generic">Generic Condition Check</option>
                    </select>
                  </div>

                  {effectiveCondType === 'is_follower' ? (
                    <>
                      <div style={{ padding: '12px', borderRadius: '10px', background: '#ecfdf5', border: '1px solid #a7f3d0', fontSize: '11px', color: '#065f46', lineHeight: '1.5' }}>
                        <strong>Automatic Follow Verification:</strong> Checks Instagram Graph API (<code>is_user_follow_business</code>). Non-followers receive <strong>View Profile</strong> + <strong>Verify</strong> buttons and auto-unlock the freebie as soon as they follow.
                      </div>
                      <div>
                        <label style={{ fontSize: '11px', fontWeight: '800', color: 'var(--text-muted)', display: 'block', marginBottom: '6px', textTransform: 'uppercase' }}>Profile Button Text</label>
                        <StableInput
                          value={selectedNode.data.profileButtonText ?? 'View Profile'}
                          onChange={(val) => updateNodeData('profileButtonText', val)}
                          placeholder="View Profile"
                        />
                      </div>
                      <div>
                        <label style={{ fontSize: '11px', fontWeight: '800', color: 'var(--text-muted)', display: 'block', marginBottom: '6px', textTransform: 'uppercase' }}>Verify Follow Button Text</label>
                        <StableInput
                          value={selectedNode.data.recheckButtonText ?? "I've Followed! ✅"}
                          onChange={(val) => updateNodeData('recheckButtonText', val)}
                          placeholder="I've Followed! ✅"
                        />
                      </div>
                      <div>
                        <label style={{ fontSize: '11px', fontWeight: '800', color: 'var(--text-muted)', display: 'block', marginBottom: '6px', textTransform: 'uppercase' }}>Custom Profile URL (Optional)</label>
                        <StableInput
                          value={selectedNode.data.profileUrl ?? ''}
                          onChange={(val) => updateNodeData('profileUrl', val)}
                          placeholder="Defaults to your connected IG/FB page"
                        />
                      </div>
                      <div>
                        <label style={{ fontSize: '11px', fontWeight: '800', color: 'var(--text-muted)', display: 'block', marginBottom: '6px', textTransform: 'uppercase' }}>Retry Prompt if Still Not Following</label>
                        <StableInput
                          value={selectedNode.data.retryMessage ?? ''}
                          onChange={(val) => updateNodeData('retryMessage', val)}
                          placeholder="It looks like you haven't followed yet!..."
                          isTextArea={true}
                        />
                      </div>
                    </>
                  ) : effectiveCondType === 'ai_sentiment_moderation' ? (
                    <>
                      <div>
                        <label style={{ fontSize: '11px', fontWeight: '800', color: 'var(--text-muted)', display: 'block', marginBottom: '6px', textTransform: 'uppercase' }}>Filter Sensitivity</label>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px' }}>
                          {['lenient', 'balanced', 'strict'].map((lvl) => {
                            const active = (selectedNode.data.sensitivity || 'balanced') === lvl;
                            return (
                              <button
                                key={lvl}
                                type="button"
                                onClick={() => updateNodeData('sensitivity', lvl)}
                                style={{
                                  padding: '8px 6px', borderRadius: '8px', fontSize: '11px', fontWeight: '700', textTransform: 'capitalize', cursor: 'pointer',
                                  border: `1.5px solid ${active ? '#7c3aed' : 'var(--border-subtle)'}`,
                                  background: active ? '#f5f3ff' : 'var(--bg-card)',
                                  color: active ? '#6d28d9' : 'var(--text-muted)'
                                }}
                              >
                                {lvl}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label style={{ fontSize: '11px', fontWeight: '800', color: 'var(--text-muted)', display: 'block', marginBottom: '6px', textTransform: 'uppercase' }}>Hide Categories</label>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                          {[
                            { id: 'negative', label: 'Negative' },
                            { id: 'toxic', label: 'Toxic / Hate' },
                            { id: 'spam', label: 'Spam Promos' },
                            { id: 'links', label: 'Promo Links' }
                          ].map((cat) => {
                            const list = Array.isArray(selectedNode.data.filterCategories) ? selectedNode.data.filterCategories : ['negative', 'toxic', 'spam', 'links'];
                            const enabled = list.includes(cat.id);
                            return (
                              <button
                                key={cat.id}
                                type="button"
                                onClick={() => {
                                  const next = enabled ? list.filter(x => x !== cat.id) : [...list, cat.id];
                                  updateNodeData('filterCategories', next);
                                }}
                                style={{
                                  padding: '7px 10px', borderRadius: '8px', fontSize: '11px', fontWeight: '700', cursor: 'pointer', textAlign: 'left',
                                  border: `1px solid ${enabled ? '#fecaca' : 'var(--border-subtle)'}`,
                                  background: enabled ? '#fef2f2' : 'var(--sidebar-bg)',
                                  color: enabled ? '#dc2626' : 'var(--text-muted)'
                                }}
                              >
                                {enabled ? '✓ ' : '+ '}{cat.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', borderRadius: '8px', background: '#faf5ff', border: '1px solid #e9d5ff' }}>
                        <div>
                          <div style={{ fontSize: '12px', fontWeight: '700', color: '#6b21a8' }}>AI Semantic Classifier</div>
                          <div style={{ fontSize: '10px', color: '#7e22ce' }}>Analyze context beyond exact words</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={selectedNode.data.useAiFilter !== false}
                          onChange={(e) => updateNodeData('useAiFilter', e.target.checked)}
                          style={{ width: '16px', height: '16px', accentColor: '#7c3aed', cursor: 'pointer' }}
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '11px', fontWeight: '800', color: 'var(--text-muted)', display: 'block', marginBottom: '6px', textTransform: 'uppercase' }}>Blocked Keywords (Comma separated)</label>
                        <StableInput
                          value={selectedNode.data.blockedKeywords ?? ''}
                          onChange={(val) => updateNodeData('blockedKeywords', val)}
                          placeholder="fake, scam, fraud, phishing, spam"
                          isTextArea={true}
                        />
                      </div>

                      <div>
                        <label style={{ fontSize: '11px', fontWeight: '800', color: 'var(--text-muted)', display: 'block', marginBottom: '6px', textTransform: 'uppercase' }}>Safe Allowlist Phrases (Never Hide)</label>
                        <StableInput
                          value={selectedNode.data.allowKeywords ?? ''}
                          onChange={(val) => updateNodeData('allowKeywords', val)}
                          placeholder="sick edit, love, fire, price, info"
                        />
                      </div>

                      {/* Inline Live Filter Simulator */}
                      <div style={{ padding: '12px', borderRadius: '10px', background: 'var(--sidebar-bg)', border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <div style={{ fontSize: '11px', fontWeight: '800', color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <Sparkles size={13} color="#7c3aed" /> Test Filter Live
                        </div>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          <input
                            type="text"
                            value={testCommentInput}
                            onChange={(e) => setTestCommentInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleTestModerationNode()}
                            placeholder="Try: total scam bit.ly/x"
                            style={{ flex: 1, padding: '8px 10px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-card)', color: 'var(--text-main)', fontSize: '11px', outline: 'none' }}
                          />
                          <button
                            type="button"
                            disabled={testingComment || !testCommentInput.trim()}
                            onClick={handleTestModerationNode}
                            style={{ padding: '8px 12px', borderRadius: '8px', border: 'none', background: '#7c3aed', color: 'white', fontSize: '11px', fontWeight: '700', cursor: 'pointer' }}
                          >
                            {testingComment ? '...' : 'Test'}
                          </button>
                        </div>
                        {testCommentResult && (
                          <div style={{ padding: '8px 10px', borderRadius: '8px', fontSize: '11px', background: testCommentResult.shouldHide ? '#fef2f2' : '#ecfdf5', color: testCommentResult.shouldHide ? '#991b1b' : '#065f46', border: `1px solid ${testCommentResult.shouldHide ? '#fecaca' : '#a7f3d0'}` }}>
                            <strong>{testCommentResult.shouldHide ? 'HIDDEN' : 'ALLOWED'}</strong> ({testCommentResult.category}): {testCommentResult.reason}
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="input-group">
                      <label style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-muted)', display: 'block', marginBottom: '8px' }}>Condition Check</label>
                      <StableInput
                        value={selectedNode.data.condition || ''}
                        onChange={(val) => updateNodeData('condition', val)}
                        placeholder="e.g. Is Follower"
                      />
                    </div>
                  )}
                </div>
                );
              })()}

              {selectedNode.type === 'action' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-muted)', display: 'block', marginBottom: '8px' }}>Moderation Action</label>
                    <select
                      value={selectedNode.data.action || 'hide_comment'}
                      onChange={(e) => {
                        const val = e.target.value;
                        updateNodeData('action', val);
                        updateNodeData('title', val === 'delete_comment' ? 'Delete Comment' : val === 'hide_comment' ? 'Hide Comment Shield' : 'Tag Contact');
                      }}
                      style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-card)', color: 'var(--text-main)', fontSize: '12px', fontWeight: '600', outline: 'none' }}
                    >
                      <option value="hide_comment">👁️‍🗨️ Hide Comment on Post/Reel (Recommended)</option>
                      <option value="delete_comment">🗑️ Delete Comment Permanently</option>
                      <option value="set_tag">🏷️ Add CRM Tag Only</option>
                    </select>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', borderRadius: '8px', background: 'var(--sidebar-bg)', border: '1px solid var(--border-subtle)' }}>
                    <div>
                      <div style={{ fontSize: '12px', fontWeight: '700', color: 'var(--text-main)' }}>Tag Offender in CRM</div>
                      <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Automatically label commenter in Contacts</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={selectedNode.data.tagSpammer !== false}
                      onChange={(e) => updateNodeData('tagSpammer', e.target.checked)}
                      style={{ width: '16px', height: '16px', accentColor: '#e11d48', cursor: 'pointer' }}
                    />
                  </div>

                  {selectedNode.data.tagSpammer !== false && (
                    <div>
                      <label style={{ fontSize: '11px', fontWeight: '800', color: 'var(--text-muted)', display: 'block', marginBottom: '6px', textTransform: 'uppercase' }}>CRM Tag Label</label>
                      <StableInput
                        value={selectedNode.data.tagValue || 'Spam / Negative'}
                        onChange={(val) => updateNodeData('tagValue', val)}
                        placeholder="Spam / Negative"
                      />
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', borderRadius: '8px', background: '#fff7ed', border: '1px solid #fed7aa' }}>
                    <div>
                      <div style={{ fontSize: '12px', fontWeight: '700', color: '#9a3412' }}>Mute Auto-DMs for Spammers</div>
                      <div style={{ fontSize: '10px', color: '#c2410c' }}>Stop bot from DMing blocked users</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(selectedNode.data.muteOffender)}
                      onChange={(e) => updateNodeData('muteOffender', e.target.checked)}
                      style={{ width: '16px', height: '16px', accentColor: '#ea580c', cursor: 'pointer' }}
                    />
                  </div>
                </div>
              )}

              {selectedNode.type === 'ai' && (
                <div style={{ padding: '16px', background: 'var(--bg-dark)', borderRadius: '12px', border: '1px solid #e9d5ff' }}>
                  <div style={{ display: 'flex', gap: '8px', color: '#7e22ce', marginBottom: '12px' }}>
                     <Sparkles size={18} /> <span style={{ fontWeight: '800', fontSize: '13px' }}>AI Studio Integration</span>
                  </div>
                  <p style={{ fontSize: '12px', color: '#6b21a8', lineHeight: '1.5', margin: 0 }}>
                    This node uses the personality, tone, and knowledge base you defined in <strong>AI Studio</strong>. 
                    It is perfect for handling open-ended questions or complex customer inquiries mid-flow.
                  </p>
                </div>
              )}

              <button 
                onClick={() => {
                  const nodeId = selectedNode.id;
                  setNodes(nds => nds.filter(n => n.id !== nodeId));
                  setEdges(eds => eds.filter(e => e.source !== nodeId && e.target !== nodeId));
                  setSelectedNode(null);
                }}
                style={{ marginTop: '24px', width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #fee2e2', color: '#ef4444', background: 'var(--bg-card)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', cursor: 'pointer' }}
              >
                <Trash2 size={16} /> Delete Node
              </button>
            </div>
          </div>
        )}

        {/* React Flow Canvas Area */}
        <div style={{ flex: 1, position: 'relative', display: 'flex', flexDirection: 'column' }}>
          <div style={{ flex: 1, position: 'relative' }}>
            <ReactFlow
            nodes={nodes}
            edges={edges}
            onInit={setRfInstance}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            nodeTypes={nodeTypes}
            onNodeClick={onNodeClick}
            onPaneClick={onPaneClick}
            defaultEdgeOptions={{
              type: 'smoothstep',
              style: { stroke: '#94a3b8', strokeWidth: 2 },
              animated: false
            }}
            fitView
          >
            <Background color="#cbd5e1" variant="dots" />
            <Controls />
            <MiniMap style={{ borderRadius: '12px', border: '1px solid var(--border-subtle)' }} />
          </ReactFlow>

          {/* Floating Add Node Toolbar */}
          {!selectedNode && (
            <div style={{ position: 'absolute', bottom: '32px', left: '50%', transform: 'translateX(-50%)', background: 'var(--bg-card)', padding: '12px 24px', borderRadius: '100px', boxShadow: '0 4px 20px rgba(0,0,0,0.1)', display: 'flex', gap: '16px', zIndex: 10, alignItems: 'center', border: '1px solid var(--border-subtle)' }}>
              <span style={{ fontSize: '13px', fontWeight: '700', color: 'var(--text-muted)' }}>Add Node:</span>
              <button onClick={() => addNode('message')} style={{ border: 'none', background: '#e0e7ff', color: '#4f46e5', padding: '8px 16px', borderRadius: '20px', fontSize: '12px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <MessageSquare size={14} /> Message
              </button>
              <button onClick={() => addNode('condition')} style={{ border: 'none', background: '#fce7f3', color: '#ec4899', padding: '8px 16px', borderRadius: '20px', fontSize: '12px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Activity size={14} /> Condition
              </button>
              <button onClick={() => addNode('ai')} style={{ border: 'none', background: '#f3e8ff', color: '#a855f7', padding: '8px 16px', borderRadius: '20px', fontSize: '12px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Sparkles size={14} /> Smart Reply
              </button>
              <button onClick={() => addNode('action')} style={{ border: 'none', background: '#fff1f2', color: '#e11d48', padding: '8px 16px', borderRadius: '20px', fontSize: '12px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <ShieldAlert size={14} /> Action
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
    <ModerationShieldModal
      isOpen={showModerationModal}
      onClose={() => setShowModerationModal(false)}
      testConfig={nodes.find(n => n.type === 'condition' && n.data?.conditionType === 'ai_sentiment_moderation')?.data || null}
    />
    </div>
  );
}
