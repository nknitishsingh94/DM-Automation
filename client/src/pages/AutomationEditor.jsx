const getSafeImageUrl = (url) => {
  if (!url || typeof url !== 'string') return url;
  if (url.includes('cdninstagram.com') || url.includes('scontent-') || url.includes('fbcdn.net')) {
    const API_BASE_URL = typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
      ? 'https://dm-automation-w9a4.vercel.app' 
      : 'https://dm-automation-w9a4.vercel.app';
    return API_BASE_URL + '/api/storage/proxy-external?url=' + encodeURIComponent(url);
  }
  return url;
};
import React, { useState } from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import { 
  ArrowLeft, 
  ChevronLeft, 
  Image as ImageIcon, 
  Link as LinkIcon, 
  Plus, 
  X, 
  Zap, 
  Smartphone,
  CheckCircle2,
  Send,
  Loader2,
  Pencil,
  Trash2,
  Camera,
  Mic,
  PlusCircle,
  Brain,
  Sparkles,
  Smile,
  Paperclip,
  MoreVertical,
  Phone,
  Video,
  Check,
  AlertTriangle,
  PlusSquare,
  ShieldAlert,
  ShieldCheck,
  EyeOff
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../App';
import { API_BASE_URL } from '../config';
import LoadingSpinner from '../components/LoadingSpinner';

export default function AutomationEditor() {
  const navigate = useNavigate();
  const location = useLocation();
  const { notify } = useNotification();
  const { user, globalPlatforms } = useAuth();
  const params = new URLSearchParams(location.search);
  const template = params.get('template');
  const channel = params.get('channel');
  const isUniversal = params.get('isUniversal') === 'true';
  const { id } = useParams();

  const [selectedPlatform, setSelectedPlatform] = useState(isUniversal ? 'all' : (channel || 'instagram'));
  const isDmOnlyTemplate = template && !['comments', 'auto_dm_links', 'sell_reel_comments', 'grow_followers_comments_flow', 'grow_followers_comments_quick', 'send_offers_live', 'auto_thank_positive', 'auto_thank_positive_comments', 'trigger_dms_live', 'auto_reply_comment_dm', 'hide_negative_comments'].includes(template);
  const [anyStory, setAnyStory] = useState(isUniversal ? true : isDmOnlyTemplate ? true : false);
  const [anyKeyword, setAnyKeyword] = useState(false);
  const [keywords, setKeywords] = useState([]);
  const [keywordInput, setKeywordInput] = useState('');
  const [message, setMessage] = useState('');
  const [openingMessage, setOpeningMessage] = useState(false);
  const [openingMessageText, setOpeningMessageText] = useState("Hey there! Thanks for your interest. 👇");
  const [openingMessageButton, setOpeningMessageButton] = useState("Send me the link!");
  const [carouselItems, setCarouselItems] = useState([]);
  const [requireFollow, setRequireFollow] = useState(true);
  const [unfollowedMessage, setUnfollowedMessage] = useState("Hey! To get the link, please follow our page first! 😊");
  const [submitting, setSubmitting] = useState(false);
  const [name, setName] = useState('');
  const [connectedSettings, setConnectedSettings] = useState(null);
  const [realMedia, setRealMedia] = useState([]);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [mediaError, setMediaError] = useState(null);
  const [selectedContentId, setSelectedContentId] = useState(null);
  const [buttons, setButtons] = useState([]);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [editingLinkIndex, setEditingLinkIndex] = useState(null);
  const [tempLinkTitle, setTempLinkTitle] = useState('Open Link');
  const [tempLinkUrl, setTempLinkUrl] = useState('https://');
  const [publicReply, setPublicReply] = useState("Check your DMs! 🚀 I've sent you the info.");
  const [triggerOnDms, setTriggerOnDms] = useState(template === 'dms' || template === 'stories');
  const [triggerOnComments, setTriggerOnComments] = useState(template === 'comments');
  const [triggerOnStories, setTriggerOnStories] = useState(template === 'stories');
  const [previewMode, setPreviewMode] = useState(template === 'comments' ? 'comment' : 'dm');
  const [isAI, setIsAI] = useState(false);
  const [collectEmail, setCollectEmail] = useState(template === 'grow_email_list');
  const [crmTag, setCrmTag] = useState('Email Lead');
  const [emailSuccessResponse, setEmailSuccessResponse] = useState("Awesome! Your email {{email}} has been saved to our CRM 🎉");
  const [crmWebhookUrl, setCrmWebhookUrl] = useState('');
  const [isCommentModeration, setIsCommentModeration] = useState(template === 'hide_negative_comments');
  const [modSensitivity, setModSensitivity] = useState('balanced');
  const [modCategories, setModCategories] = useState(['negative', 'toxic', 'spam', 'links']);
  const [modBlockedKeywords, setModBlockedKeywords] = useState('fake, scam, fraud, spam, phishing, bot, trash, worst');
  const [modAllowKeywords, setModAllowKeywords] = useState('love, fire, sick edit, price, info, link');
  const [modUseAiFilter, setModUseAiFilter] = useState(true);
  const [modAction, setModAction] = useState('hide');
  const [modTagSpammer, setModTagSpammer] = useState(true);
  const [modTagValue, setModTagValue] = useState('Spam / Negative');
  const [modMuteOffender, setModMuteOffender] = useState(false);
  const [modTestInput, setModTestInput] = useState('');
  const [modTestResult, setModTestResult] = useState(null);
  const [testingModFilter, setTestingModFilter] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(!!id && id !== 'new');
  const [isEditMode, setIsEditMode] = useState(!!id && id !== 'new');

  React.useEffect(() => {
    if ((!id || id === 'new') && template) {
      if (template === 'auto_dm_links' || template === 'comments') {
        setName('Auto-DM Links');
        setTriggerOnComments(true);
        setTriggerOnDms(false);
        setTriggerOnStories(false);
        setPreviewMode('comment');
        setKeywords(['LINK', 'INFO', 'YES']);
        setPublicReply('Just sent you a DM with the link! 🚀');
        setMessage("Hey there! 👋 Thanks so much for your comment! I've put together all the details for you right here. Let me know if you need anything else! 👇");
        setButtons([{ text: 'View Details ✨', url: 'https://' }]);
      } else if (template === 'gen_leads_stories') {
        setName('Story Lead Gen');
        setTriggerOnStories(true);
        setTriggerOnDms(false);
        setTriggerOnComments(false);
        setPreviewMode('dm');
        setKeywords(['OFFER', 'LEAD']);
        setMessage("Hey! Thanks for watching and replying to my story! 🚀 As promised, here is your exclusive access link. Enjoy! 👇");
        setButtons([{ text: 'Claim Offer 🎁', url: 'https://' }]);
      } else if (template === 'respond_all_dms') {
        setName('Auto Reply to DMs');
        setTriggerOnDms(true);
        setTriggerOnComments(false);
        setTriggerOnStories(false);
        setAnyKeyword(true);
        setPreviewMode('dm');
        setMessage("Hey! 👋 Thanks for reaching out! I've received your message and will get back to you as soon as I can. In the meantime, you can check out my latest updates here: 👇");
        setButtons([{ text: 'Check it out! 🌟', url: 'https://' }]);
      } else if (template === 'grow_followers_comments_quick') {
        setName('Grow Followers via Comments');
        setTriggerOnComments(true);
        setPreviewMode('comment');
        setRequireFollow(true);
        setKeywords(['FOLLOW', 'GIFT']);
        setPublicReply('Check your DMs for the gift! 🎁');
        setMessage("Hey there! Thank you so much for the follow! ❤️ As promised, here is your exclusive gift. Enjoy! 👇");
        setButtons([{ text: 'Get My Gift 🎁', url: 'https://' }]);
      } else if (template === 'send_affiliate_links') {
        setName('Affiliate Link Bot');
        setTriggerOnComments(true);
        setTriggerOnDms(false);
        setPreviewMode('comment');
        setKeywords(['SHOP', 'OUTFIT', 'BUY']);
        setMessage("Hey! I saw you asking about this. Here are the exact links to the items so you can check them out! Happy shopping 🛍️👇");
        setButtons([{ text: 'Shop Here 🛍️', url: 'https://' }]);
      } else if (template === 'auto_thank_positive_comments') {
        setName('Auto Thank Positive Comments');
        setTriggerOnComments(true);
        setPreviewMode('comment');
        setKeywords(['LOVE', 'AMAZING', 'GREAT', 'BEAUTIFUL']);
        setPublicReply('Thank you so much! ❤️');
        setMessage("Hey! I just saw your amazing comment and wanted to personally say a huge THANK YOU for the support! It truly means the world to me. ❤️");
        setButtons([{ text: 'Visit My Page ✨', url: 'https://' }]);
      } else if (template === 'auto_like_positive_messages') {
        setName('Auto Like Positive Messages');
        setTriggerOnDms(true);
        setPreviewMode('dm');
        setAnyKeyword(true);
        setMessage("Hey there! Thanks for reaching out and for your positivity! Have an amazing day! 🌟");
        setButtons([{ text: 'Visit Website 🚀', url: 'https://' }]);
      } else if (template === 'reply_story_mentions') {
        setName('Reply to Story Mentions');
        setTriggerOnStories(true);
        setPreviewMode('dm');
        setAnyKeyword(true);
        setMessage("Hey! Thanks so much for mentioning me in your story! You're awesome. 🔥 Here's a little something for you: 👇");
        setButtons([{ text: 'Unlock Reward 🎁', url: 'https://' }]);
      } else if (template === 'auto_send_links_dm') {
        setName('Auto-Send Links in DM');
        setTriggerOnDms(true);
        setTriggerOnComments(false);
        setTriggerOnStories(false);
        setAnyStory(true);
        setPreviewMode('dm');
        setKeywords(['LINK', 'INFO']);
        setMessage("Hey! Here is the link you asked for 👇");
        setButtons([{ text: 'Click Here', url: 'https://' }]);
      } else if (template === 'dm_new_follower') {
        setName('Welcome New Followers');
        setTriggerOnDms(true);
        setTriggerOnComments(false);
        setTriggerOnStories(false);
        setAnyStory(true);
        setPreviewMode('dm');
        setAnyKeyword(true);
        setMessage("Hey! Welcome to our community 🎉 Here's what we're about:");
        setButtons([{ text: 'Learn More', url: 'https://' }]);
      } else if (template === 'dm_course') {
        setName('DM Course Info');
        setTriggerOnDms(true);
        setTriggerOnComments(false);
        setTriggerOnStories(false);
        setAnyStory(true);
        setPreviewMode('dm');
        setKeywords(['COURSE', 'ENROLL', 'LEARN']);
        setMessage("Hey! Here are all the details about our course 📚");
        setButtons([{ text: 'Enroll Now', url: 'https://' }]);
      } else if (template === 'grow_email_list') {
        setName('Grow Email List');
        setTriggerOnDms(true);
        setTriggerOnComments(false);
        setTriggerOnStories(false);
        setAnyStory(true);
        setPreviewMode('dm');
        setRequireFollow(false);
        setCollectEmail(true);
        setCrmTag('Email Lead');
        setEmailSuccessResponse("Awesome! Your email {{email}} has been saved to our CRM 🎉");
        setKeywords(['SUBSCRIBE', 'EMAIL', 'JOIN', 'EBOOK']);
        setMessage("Thanks for your interest! Drop your email below and we'll send you exclusive updates 📧");
      } else if (template === 'go_to_whatsapp') {
        setName('Move to WhatsApp');
        setTriggerOnDms(true);
        setTriggerOnComments(false);
        setTriggerOnStories(false);
        setAnyStory(true);
        setPreviewMode('dm');
        setKeywords(['WHATSAPP', 'WA', 'CHAT']);
        setMessage("Hey! Let's continue our conversation on WhatsApp 💬");
        setButtons([{ text: 'Open WhatsApp', url: 'https://wa.me/' }]);
      } else if (template === 'grow_sms_list') {
        setName('Grow SMS List');
        setTriggerOnDms(true);
        setTriggerOnComments(false);
        setTriggerOnStories(false);
        setAnyStory(true);
        setPreviewMode('dm');
        setKeywords(['SMS', 'TEXT', 'SUBSCRIBE']);
        setMessage("Hey! Share your number and we'll keep you updated via text 📱");
      } else if (template === 'get_event_signups') {
        setName('Event Signups');
        setTriggerOnDms(true);
        setTriggerOnComments(false);
        setTriggerOnStories(false);
        setAnyStory(true);
        setPreviewMode('dm');
        setKeywords(['EVENT', 'SIGNUP', 'REGISTER']);
        setMessage("Thanks for your interest in our event! Here's the registration link 🎫");
        setButtons([{ text: 'Register Now', url: 'https://' }]);
      } else if (template === 'launch_new_product') {
        setName('Product Launch');
        setTriggerOnDms(true);
        setTriggerOnComments(false);
        setTriggerOnStories(false);
        setAnyStory(true);
        setPreviewMode('dm');
        setKeywords(['LAUNCH', 'NEW', 'BUY', 'PRODUCT']);
        setMessage("🚀 Our new product is here! Check it out:");
        setButtons([{ text: 'Shop Now', url: 'https://' }]);
      } else if (template === 'follow_first_freebie') {
        setName('Follow First, Then Freebie');
        setTriggerOnDms(true);
        setTriggerOnComments(false);
        setTriggerOnStories(false);
        setAnyStory(true);
        setPreviewMode('dm');
        setRequireFollow(true);
        setUnfollowedMessage("Hey! 👋 Please follow our profile first to unlock your free download link! Tap below once you've followed. 👇");
        setKeywords(['FREEBIE', 'GIFT', 'FREE']);
        setMessage("Verified! 🎉 Thanks so much for following us! Here is your free download link below 👇");
        setButtons([{ text: 'Download Freebie 🎁', url: 'https://' }]);
      } else if (template === 'hide_negative_comments') {
        setName('Hide Negative / Spam Comments');
        setTriggerOnComments(true);
        setTriggerOnDms(false);
        setTriggerOnStories(false);
        setAnyStory(true);
        setAnyKeyword(true);
        setPreviewMode('comment');
        setRequireFollow(false);
        setIsCommentModeration(true);
        setIsAI(false);
        setPublicReply('');
        setMessage('Hide Comment');
      } else if (template === 'get_collabs_stories') {
        setName('Story Collaborations');
        setTriggerOnStories(true);
        setTriggerOnDms(false);
        setTriggerOnComments(false);
        setAnyStory(true);
        setPreviewMode('dm');
        setKeywords(['COLLAB', 'PARTNER']);
        setMessage("Hi! Thanks for reaching out about a collaboration. Please share your brand details and budget 🤝");
      } else {
        setTriggerOnDms(true);
        setTriggerOnComments(false);
        setTriggerOnStories(false);
        setAnyStory(true);
        setPreviewMode('dm');
      }
    }
  }, [id, template]);

  React.useEffect(() => {
    if (id && id !== 'new') {
      const fetchCampaign = async () => {
        try {
          const token = localStorage.getItem('insta_agent_token');
          const res = await fetch(`${API_BASE_URL}/api/campaigns/${id}`, {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (res.ok) {
            const data = await res.json();
            setIsEditMode(true);
            setName(data.name || '');
            if (data.trigger === '*') setAnyKeyword(true);
            else setKeywords(data.trigger && data.trigger !== '*' ? data.trigger.split(',').map(k => k.trim()) : []);
            setMessage(data.response || '');
            setButtons(data.buttons || []);
            setOpeningMessage(data.openingMessage || false);
            setOpeningMessageText(data.openingMessageText || "Hey there! Thanks for your interest. 👇");
            setOpeningMessageButton(data.openingMessageButton || "Send me the link!");
            setRequireFollow(data.requireFollow || false);
            setUnfollowedMessage(data.unfollowedResponse || "Hey! To get the link, please follow our page first! 😊");

            if (data.mediaUrl) {
              try {
                const parsedMedia = JSON.parse(data.mediaUrl);
                if (parsedMedia.items) {
                  setCarouselItems(parsedMedia.items);
                }
              } catch (e) {
                // ignore
              }
            };
            setUnfollowedMessage(data.unfollowedResponse || "Hey! To get the link, please follow our page first! 😊");
            setSelectedPlatform(data.platform || 'all');
            setPublicReply(data.publicReplyText || '');
            if (data.triggerOnDms !== undefined) setTriggerOnDms(data.triggerOnDms);
            if (data.triggerOnComments !== undefined) setTriggerOnComments(data.triggerOnComments);
            if (data.triggerOnStories !== undefined) setTriggerOnStories(data.triggerOnStories);

            if (
              (data.triggerOnDms === undefined && data.triggerOnComments === undefined && data.triggerOnStories === undefined) ||
              (data.triggerOnDms === false && data.triggerOnComments === false && data.triggerOnStories === false)
            ) {
              setTriggerOnComments(true);
            }
            if (data.isAI !== undefined) setIsAI(data.isAI);
            if (data.collectEmail !== undefined) setCollectEmail(data.collectEmail);
            if (data.crmTag) setCrmTag(data.crmTag);
            if (data.emailSuccessResponse) setEmailSuccessResponse(data.emailSuccessResponse);
            if (data.crmWebhookUrl) setCrmWebhookUrl(data.crmWebhookUrl);
            if (data.isCommentModeration || data.triggerType === 'comment_moderation') {
              setIsCommentModeration(true);
              setPreviewMode('comment');
              if (data.moderationConfig) {
                if (data.moderationConfig.sensitivity) setModSensitivity(data.moderationConfig.sensitivity);
                if (Array.isArray(data.moderationConfig.filterCategories)) setModCategories(data.moderationConfig.filterCategories);
                if (data.moderationConfig.blockedKeywords !== undefined) {
                  setModBlockedKeywords(Array.isArray(data.moderationConfig.blockedKeywords) ? data.moderationConfig.blockedKeywords.join(', ') : data.moderationConfig.blockedKeywords);
                }
                if (data.moderationConfig.allowKeywords !== undefined) {
                  setModAllowKeywords(Array.isArray(data.moderationConfig.allowKeywords) ? data.moderationConfig.allowKeywords.join(', ') : data.moderationConfig.allowKeywords);
                }
                if (data.moderationConfig.useAiFilter !== undefined) setModUseAiFilter(data.moderationConfig.useAiFilter);
                if (data.moderationConfig.moderationAction) setModAction(data.moderationConfig.moderationAction);
                if (data.moderationConfig.tagSpammer !== undefined) setModTagSpammer(data.moderationConfig.tagSpammer);
                if (data.moderationConfig.tagValue) setModTagValue(data.moderationConfig.tagValue);
                if (data.moderationConfig.muteOffender !== undefined) setModMuteOffender(data.moderationConfig.muteOffender);
              }
            }
            if (data.isAnyPost !== undefined) setAnyStory(data.isAnyPost);
            if (data.postId) setSelectedContentId(data.postId);
          }
        } catch (error) {
          console.error("Error fetching campaign:", error);
          notify("Failed to load campaign data", "error");
        } finally {
          setLoadingEdit(false);
        }
      };
      fetchCampaign();
    }
  }, [id, notify]);

  const isValidUrl = (url) => {
    try {
      new URL(url);
      return true;
    } catch (e) {
      return false;
    }
  };

  const fetchRealMedia = async () => {
    setLoadingMedia(true);
    setMediaError(null);
    try {
      const token = localStorage.getItem('insta_agent_token');
      const apiPath = selectedPlatform === 'facebook' ? '/api/facebook/media' : '/api/instagram/media';
      const res = await fetch(`${API_BASE_URL}${apiPath}?type=${triggerOnStories ? 'stories' : 'media'}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data)) {
        setRealMedia(data);
      } else {
        setMediaError(data.details || data.error || 'Failed to fetch media');
      }
    } catch (err) {
      console.error(`Failed to fetch ${selectedPlatform} media:`, err);
      setMediaError('Failed to fetch media');
    } finally {
      setLoadingMedia(false);
    }
  };

  const selectedMedia = realMedia.find(m => m.id === selectedContentId);

  React.useEffect(() => {
    if (!anyStory) {
      fetchRealMedia();
    }
    if (triggerOnStories && selectedPlatform === 'facebook') {
      setAnyStory(true);
    }
  }, [anyStory, template, selectedPlatform, triggerOnStories]);

  React.useEffect(() => {
    const fetchSettings = async () => {
      try {
        const token = localStorage.getItem('insta_agent_token');
        const res = await fetch(`${API_BASE_URL}/api/settings`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();
        setConnectedSettings(data);

        if (!id || id === 'new') {
          const isInstagramConnected = (data.isAccountConnected || (data.instagramAccessToken && data.businessAccountId)) && globalPlatforms?.instagram !== false;
          const isFacebookConnected = (data.isFacebookConnected || (data.facebookAccessToken && data.facebookPageId)) && globalPlatforms?.facebook !== false;
          const currentPlatform = channel || 'instagram';

          if (currentPlatform === 'instagram' && !isInstagramConnected && isFacebookConnected) {
            setSelectedPlatform('facebook');
          } else if (currentPlatform === 'facebook' && !isFacebookConnected && isInstagramConnected) {
            setSelectedPlatform('instagram');
          }
        }
      } catch (err) {
        console.error("Failed to fetch settings:", err);
      }
    };
    fetchSettings();
  }, [id, channel, globalPlatforms]);

  const handleAddKeyword = (e) => {
    if (e.key === 'Enter' && keywordInput.trim()) {
      if (!keywords.includes(keywordInput.trim())) {
        setKeywords([...keywords, keywordInput.trim()]);
      }
      setKeywordInput('');
    }
  };

  const removeKeyword = (kw) => {
    setKeywords(keywords.filter(k => k !== kw));
  };

  const openAddLinkModal = () => {
    setEditingLinkIndex(null);
    setTempLinkTitle('Open Link');
    setTempLinkUrl('https://example.com');
    setShowLinkModal(true);
  };

  const openEditLinkModal = (index) => {
    setEditingLinkIndex(index);
    setTempLinkTitle(buttons[index].text);
    setTempLinkUrl(buttons[index].url);
    setShowLinkModal(true);
  };

  const handleSaveLink = () => {
    if (!tempLinkTitle.trim() || !tempLinkUrl.trim()) {
      notify('Please enter both title and link', 'error');
      return;
    }
    if (!isValidUrl(tempLinkUrl)) {
      notify('Please enter a valid URL', 'error');
      return;
    }

    if (editingLinkIndex !== null) {
      const newButtons = [...buttons];
      newButtons[editingLinkIndex] = { text: tempLinkTitle, url: tempLinkUrl };
      setButtons(newButtons);
    } else {
      if (buttons.length >= 3) {
        notify('Maximum 3 links allowed', 'error');
        return;
      }
      setButtons([...buttons, { text: tempLinkTitle, url: tempLinkUrl }]);
    }
    setShowLinkModal(false);
  };

  const removeLink = (index) => {
    setButtons(buttons.filter((_, i) => i !== index));
  };

  const handleTestModerationFilter = async () => {
    if (!modTestInput.trim()) return;
    setTestingModFilter(true);
    try {
      const token = localStorage.getItem('insta_agent_token');
      const res = await fetch(`${API_BASE_URL}/api/moderation/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          text: modTestInput.trim(),
          config: {
            sensitivity: modSensitivity,
            filterCategories: modCategories,
            blockedKeywords: modBlockedKeywords,
            allowKeywords: modAllowKeywords,
            useAiFilter: modUseAiFilter
          }
        })
      });
      const data = await res.json();
      if (res.ok && data.result) {
        setModTestResult(data.result);
      } else {
        notify(data.error || 'Failed to test comment filter', 'error');
      }
    } catch {
      notify('Network error testing filter', 'error');
    } finally {
      setTestingModFilter(false);
    }
  };

  const handleCreate = async () => {
    if (!isCommentModeration && !anyKeyword && keywords.length === 0) {
      notify('Please add at least one keyword or select "Any keyword"', 'error');
      return;
    }
    if (!isCommentModeration && template !== 'send_affiliate_links' && !message.trim()) {
      notify('Please enter a response message', 'error');
      return;
    }

    if ((triggerOnComments || triggerOnStories) && !anyStory && !selectedContentId) {
      notify(`Please select a specific ${triggerOnStories ? 'story' : 'post'} to continue`, 'error');
      return;
    }

    setSubmitting(true);
    const token = localStorage.getItem('insta_agent_token');

    // Upload carousel files if they exist
    let finalCarouselItems = [...carouselItems];
    if (template === 'send_affiliate_links' && finalCarouselItems.length > 0) {
      try {
        for (let i = 0; i < finalCarouselItems.length; i++) {
          if (finalCarouselItems[i].file) {
            const file = finalCarouselItems[i].file;
            // get signed URL
            const signRes = await fetch(`${API_BASE_URL}/api/storage/sign`, {
              method: 'POST',
              headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
              },
              body: JSON.stringify({ 
                fileName: `affiliate-carousel/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.]/g, '')}`,
                contentType: file.type
              })
            });
            
            if (!signRes.ok) {
                const errText = await signRes.text();
                throw new Error("Failed to sign url: " + errText);
            }
            const signData = await signRes.json();
            
            // Upload to Supabase Storage
            const uploadRes = await fetch(signData.uploadUrl, {
              method: 'PUT',
              body: file,
              headers: {
                  'Content-Type': file.type,
                  'Authorization': `Bearer ${signData.token}` 
              }
            });
            
            if (!uploadRes.ok) {
                throw new Error("Failed to upload image to Supabase");
            }
            
            finalCarouselItems[i].imageUrl = signData.publicUrl;
            delete finalCarouselItems[i].file;
          }
        }
      } catch (e) {
        console.error("Upload error:", e);
        notify("Failed to upload product images: " + e.message, "error");
        setSubmitting(false);
        return;
      }
    }
    
    try {
      const url = isEditMode ? `${API_BASE_URL}/api/campaigns/${id}` : `${API_BASE_URL}/api/campaigns`;
      const method = isEditMode ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method: method,
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: name,
          trigger: anyKeyword ? '*' : keywords.join(', '),
          response: template === 'send_affiliate_links' ? '' : message,
          buttons: buttons,
          postId: selectedContentId || '',
          isAnyPost: anyStory,
          platform: selectedPlatform,
          requireFollow: requireFollow,
          unfollowedResponse: unfollowedMessage,
          openingMessage: openingMessage,
          openingMessageText: openingMessageText,
          openingMessageButton: openingMessageButton,
          publicReplyText: publicReply,
          triggerOnDms,
          triggerOnComments,
          triggerOnStories,
          isUniversal: isUniversal,
          isAI: isAI,
          collectEmail: collectEmail,
          crmTag: crmTag,
          emailSuccessResponse: emailSuccessResponse,
          crmWebhookUrl: crmWebhookUrl,
          isCommentModeration: isCommentModeration,
          triggerType: isCommentModeration ? 'comment_moderation' : undefined,
          moderationConfig: isCommentModeration ? {
            sensitivity: modSensitivity,
            filterCategories: modCategories,
            blockedKeywords: modBlockedKeywords,
            allowKeywords: modAllowKeywords,
            useAiFilter: modUseAiFilter,
            moderationAction: modAction,
            tagSpammer: modTagSpammer,
            tagValue: modTagValue,
            muteOffender: modMuteOffender
          } : undefined,
          mediaUrl: template === 'send_affiliate_links' && finalCarouselItems.length > 0 ? JSON.stringify({ type: 'carousel', items: finalCarouselItems }) : '',
          status: 'Active'
        })
      });

      if (res.ok) {
        notify(`✅ Automation ${isEditMode ? 'updated' : 'created'} successfully!`, 'success');
        navigate(`/campaigns?platform=${selectedPlatform}`);
      } else {
        const data = await res.json();
        notify(data.error || `Failed to ${isEditMode ? 'update' : 'create'} automation`, 'error');
      }
    } catch (err) {
      notify('Connection error. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingEdit) return <LoadingSpinner minHeight="100vh" />;

  return (
    <div style={{ 
      minHeight: '100vh', 
      background: 'var(--sidebar-bg)', 
      fontFamily: "'Outfit', sans-serif",
      display: 'flex',
      flexDirection: 'column'
    }}>

      <div className="editor-layout">
        {/* Left Side: Preview (Fixed) */}
        <div className="editor-preview">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
            <div style={{ color: 'var(--text-muted)', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem' }}>
              <Smartphone size={18} /> Preview Automation
            </div>
            <button 
              onClick={() => {
                if (!isEditMode && template) {
                  navigate(-1);
                } else {
                  navigate(`/campaigns?platform=${selectedPlatform}`);
                }
              }} 
              style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
               <ArrowLeft size={22} />
            </button>
          </div>
          
          {/* Phone Frame - Scaled down for better fit */}
          <div style={{ 
            width: '340px', 
            height: '640px', 
            background: selectedPlatform === 'whatsapp' ? '#efeae2' : '#000', 
            borderRadius: '40px', 
            border: '8px solid #1e1b4b',
            position: 'relative',
            overflow: 'hidden',
            boxShadow: '0 30px 60px -12px rgba(0,0,0,0.25)',
            transform: 'scale(1)',
            margin: '0 auto'
          }}>
            {/* Realistic Notch (Dynamic Island) */}
            <div style={{
              position: 'absolute',
              top: '8px',
              left: '50%',
              transform: 'translateX(-50%)',
              width: '80px',
              height: '18px',
              background: '#000',
              borderRadius: '20px',
              zIndex: 10
            }}></div>

            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              padding: '12px 24px 0',
              fontSize: '0.65rem',
              color: selectedPlatform === 'whatsapp' ? '#000' : 'var(--bg-card)',
              fontWeight: '600'
            }}>
              <span>9:41</span>
              <div style={{ display: 'flex', gap: '4px' }}>
                <Zap size={10} fill={selectedPlatform === 'whatsapp' ? '#000' : 'var(--bg-card)'} />
                <div style={{ width: '12px', height: '6px', border: `1px solid ${selectedPlatform === 'whatsapp' ? '#000' : 'var(--bg-card)'}`, borderRadius: '2px' }}></div>
              </div>
            </div>

            {/* Instagram Header */}
            <div style={{ padding: '20px 20px 10px', display: 'flex', alignItems: 'center', gap: '10px', borderBottom: '1px solid #1a1a1a' }}>
              <ArrowLeft size={18} color="white" />
              <div style={{ 
                width: '30px', 
                height: '30px', 
                borderRadius: '50%', 
                background: user?.profilePhoto 
                  ? (user.profilePhoto.startsWith('http') ? `url(${user.profilePhoto})` : `url(${API_BASE_URL}/${user.profilePhoto})`)
                  : 'linear-gradient(135deg, #7c3aed, #4f46e5)',
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                border: '1px solid #1a1a1a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.7rem',
                fontWeight: '800',
                color: 'white',
                flexShrink: 0
              }}>
                {!user?.profilePhoto && user?.username?.charAt(0).toUpperCase()}
              </div>
              <div style={{ color: 'white', fontSize: '0.85rem', fontWeight: '700' }}>
                {selectedPlatform === 'facebook' 
                  ? (connectedSettings?.connectedFacebookName || 'Facebook Page')
                  : (connectedSettings?.connectedInstagramName || user?.username || 'Instagram Account')
                }
              </div>
            </div>

            {/* Chat Area / Comment Area Wrapper */}
            <div style={{ position: 'relative', height: '620px', overflow: 'hidden' }}>
              
              {/* CONDITION: Switch between Comment View and DM View */}
              {previewMode === 'comment' && triggerOnComments ? (
                <div style={{ height: '100%', background: '#000', display: 'flex', flexDirection: 'column' }}>
                  {/* Post Header */}
                  <div style={{ padding: '10px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #1a1a1a' }}>
                    <ChevronLeft size={18} color="white" />
                    <span style={{ color: 'white', fontSize: '0.8rem', fontWeight: '700' }}>{triggerOnStories ? 'Story' : 'Posts'}</span>
                    <div style={{ width: '18px' }}></div>
                  </div>


                  {/* Post Content Area */}
                  <div style={{ flex: 1, position: 'relative', background: '#1a1a1a', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', overflow: 'hidden', paddingTop: '40px' }}>
                    <div style={{ 
                      width: '100%', 
                      aspectRatio: triggerOnStories ? '9/16' : '1/1', 
                      background: '#262626', 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center',
                      position: 'relative'
                    }}>
                      {triggerOnStories ? (
                        <div style={{ width: '100%', height: '100%', background: 'linear-gradient(135deg, #f59e0b, #d97706)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: '800', fontSize: '1.5rem' }}>
                          Story
                        </div>
                      ) : (!anyStory && selectedMedia) ? (
                        <img referrerPolicy="no-referrer" 
                          src={getSafeImageUrl(selectedMedia.thumbnail_url || selectedMedia.media_url)} 
                          alt="Selected Post" 
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                        />
                      ) : (
                        <div style={{ 
                          width: '60px', height: '60px', borderRadius: '15px', 
                          background: 'linear-gradient(135deg, #7c3aed, #4f46e5)', 
                          display: 'flex', alignItems: 'center', justifyContent: 'center' 
                        }}>
                          <Zap size={30} fill="white" color="white" />
                        </div>
                      )}
                    </div>

                    {/* Comments Overlay (Bottom Sheet) - Moderation preview OR Keyword preview */}
                    {isCommentModeration ? (
                      <div style={{
                        position: 'absolute', bottom: 0, left: 0, right: 0,
                        height: '68%', background: '#121212',
                        borderRadius: '24px 24px 0 0', padding: '16px 18px',
                        boxShadow: '0 -10px 30px rgba(0,0,0,0.5)',
                        zIndex: 5, display: 'flex', flexDirection: 'column', gap: '14px'
                      }}>
                        <div style={{ width: '36px', height: '4px', background: '#333', borderRadius: '2px', margin: '0 auto 2px' }}></div>
                        <div style={{ color: 'white', fontSize: '0.85rem', fontWeight: '800', textAlign: 'center' }}>Comments Moderation</div>

                        <div style={{ padding: '10px', borderRadius: '12px', background: 'rgba(239, 68, 68, 0.12)', border: '1px dashed rgba(248, 113, 113, 0.5)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                            <span style={{ color: '#fca5a5', fontSize: '0.7rem', fontWeight: '800' }}>@spammer_99</span>
                            <span style={{ background: '#dc2626', color: 'white', fontSize: '0.58rem', fontWeight: '800', padding: '2px 6px', borderRadius: '999px' }}>
                              {modAction === 'delete' ? 'DELETED BY AI SHIELD' : 'HIDDEN BY AI SHIELD'}
                            </span>
                          </div>
                          <div style={{ color: '#9ca3af', fontSize: '0.72rem', textDecoration: 'line-through', opacity: 0.7 }}>
                            Total scam!! Visit bit.ly/free-gift now
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', padding: '4px' }}>
                          <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'linear-gradient(135deg, #10b981, #3b82f6)', flexShrink: 0 }}></div>
                          <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span style={{ color: 'white', fontSize: '0.72rem', fontWeight: '800' }}>@happy_fan</span>
                              <span style={{ color: '#10b981', fontSize: '0.6rem', fontWeight: '800' }}>• VISIBLE</span>
                            </div>
                            <div style={{ color: 'white', fontSize: '0.73rem', marginTop: '3px' }}>
                              Love this reel! Price please? 🔥
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : keywords.length > 0 && (
                      <div style={{ 
                        position: 'absolute', bottom: 0, left: 0, right: 0, 
                        height: '65%', background: '#121212', 
                        borderRadius: '24px 24px 0 0', padding: '16px 20px',
                        boxShadow: '0 -10px 30px rgba(0,0,0,0.5)',
                        zIndex: 5
                      }}>
                      <div style={{ width: '36px', height: '4px', background: '#333', borderRadius: '2px', margin: '0 auto 16px' }}></div>
                      <div style={{ color: 'white', fontSize: '0.85rem', fontWeight: '800', textAlign: 'center', marginBottom: '24px' }}>Comments</div>
                      
                      <div style={{ display: 'flex', gap: '12px' }}>
                        <div style={{ width: '34px', height: '34px', borderRadius: '50%', background: '#262626', border: '1px solid #333' }}></div>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ color: 'white', fontSize: '0.75rem', fontWeight: '800' }}>User</span>
                            <span style={{ color: '#8e8e8e', fontSize: '0.7rem' }}>2m</span>
                          </div>
                          <p style={{ margin: '8px 0 0 0', fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: '500' }}>
                            {triggerOnStories ? 'When someone replies to this story...' : (triggerOnComments ? 'When someone comments on this post...' : 'When someone comments this...')}
                          </p>
                          <div style={{ color: 'white', fontSize: '0.75rem', marginTop: '3px', fontWeight: '500' }}>
                            {keywords.length > 0 ? keywords[0] : "Keyword"}
                          </div>
                          <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
                            <span style={{ color: '#a8a8a8', fontSize: '0.65rem', fontWeight: '700' }}>Reply</span>
                          </div>
                        </div>
                      </div>

                      {/* Bot's Public Reply */}
                      {triggerOnComments && publicReply && (
                        <div style={{ display: 'flex', gap: '12px', marginTop: '16px', marginLeft: '30px' }}>
                          <div style={{ width: '28px', height: '28px', borderRadius: '50%', background: 'linear-gradient(135deg, #7c3aed, #4f46e5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Zap size={14} color="white" />
                          </div>
                          <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span style={{ color: 'white', fontSize: '0.75rem', fontWeight: '800' }}>Your Page</span>
                              <span style={{ color: '#8e8e8e', fontSize: '0.7rem' }}>Just now</span>
                            </div>
                            <div style={{ color: 'white', fontSize: '0.75rem', marginTop: '4px', fontWeight: '500' }}>
                              {publicReply}
                            </div>
                            <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
                              <span style={{ color: '#a8a8a8', fontSize: '0.65rem', fontWeight: '700' }}>Reply</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ) : selectedPlatform === 'whatsapp' ? (
                <>
                  {/* WhatsApp View */}
                  <div style={{ 
                    height: '100%', 
                    background: '#efeae2', 
                    display: 'flex', 
                    flexDirection: 'column' 
                  }}>
                    {/* Header */}
                    <div style={{ padding: '12px 16px', background: '#008069', display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <ArrowLeft size={20} color="white" />
                      <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#ccc', overflow: 'hidden' }}>
                        <div style={{ width: '100%', height: '100%', background: 'var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <span style={{ color: 'white', fontWeight: '800', fontSize: '1rem' }}>B</span>
                        </div>
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ color: 'white', fontWeight: 'bold', fontSize: '0.9rem' }}>Business Name</div>
                        <div style={{ color: 'rgba(255,255,255,0.8)', fontSize: '0.7rem' }}>online</div>
                      </div>
                      <Video size={20} color="white" />
                      <Phone size={18} color="white" style={{ margin: '0 10px' }} />
                      <MoreVertical size={20} color="white" />
                    </div>

                    {/* Chat Messages */}
                    <div style={{ 
                      flex: 1, 
                      padding: '20px', 
                      display: 'flex', 
                      flexDirection: 'column', 
                      gap: '16px', 
                      overflowY: 'auto',
                      backgroundImage: 'url("https://user-images.githubusercontent.com/15075759/28719144-86dc0f70-73b1-11e7-911d-60d70fcded21.png")',
                      backgroundSize: 'cover',
                      backgroundBlendMode: 'multiply',
                      backgroundColor: 'rgba(239, 234, 226, 0.95)'
                    }}>
                      {/* Date Badge */}
                      <div style={{ alignSelf: 'center', background: 'var(--bg-card)', padding: '4px 10px', borderRadius: '8px', fontSize: '0.7rem', color: 'var(--text-muted)', boxShadow: '0 1px 1px rgba(0,0,0,0.1)' }}>
                        TODAY
                      </div>

                      {/* User Message */}
                      {(keywords.length > 0 || anyKeyword) && (
                        <div style={{ alignSelf: 'flex-end', maxWidth: '80%', background: '#dcf8c6', padding: '6px 8px 6px 12px', borderRadius: '8px 0 8px 8px', fontSize: '0.85rem', color: '#111b21', boxShadow: '0 1px 1px rgba(0,0,0,0.1)', position: 'relative' }}>
                          <span style={{ paddingRight: '45px', display: 'inline-block' }}>{anyKeyword ? "Hello!" : keywords[0]}</span>
                          <span style={{ fontSize: '0.65rem', color: '#667781', position: 'absolute', bottom: '4px', right: '8px', display: 'flex', alignItems: 'center', gap: '2px' }}>
                            9:41 am <Check size={14} color="#53bdeb" style={{ marginLeft: '2px' }} />
                          </span>
                        </div>
                      )}

                      {/* Follow Verification Gate Preview */}
                  {requireFollow && !isCommentModeration && (
                    <div style={{ alignSelf: 'flex-start', maxWidth: '88%' }}>
                      <div style={{ background: '#1f2937', border: '1px solid #10b981', borderRadius: '18px 18px 18px 4px', overflow: 'hidden' }}>
                        <div style={{ padding: '6px 12px', background: 'rgba(16, 185, 129, 0.18)', color: '#34d399', fontSize: '0.65rem', fontWeight: '800', letterSpacing: '0.04em' }}>
                          FOLLOW VERIFICATION GATE
                        </div>
                        <div style={{ padding: '10px 14px', color: 'white', fontSize: '0.76rem', lineHeight: '1.4', borderBottom: '1px solid #374151' }}>
                          {unfollowedMessage || "Please follow our profile first to unlock your link!"}
                        </div>
                        <div style={{ padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <div style={{ background: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa', padding: '5px 12px', borderRadius: '12px', fontSize: '0.7rem', fontWeight: '800', textAlign: 'center' }}>
                            View Profile ↗
                          </div>
                          <div style={{ background: 'rgba(16, 185, 129, 0.18)', color: '#34d399', padding: '5px 12px', borderRadius: '12px', fontSize: '0.7rem', fontWeight: '800', textAlign: 'center' }}>
                            I've Followed! ✅
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Opening Message Flow */}
                      {openingMessage && (
                        <div style={{ alignSelf: 'flex-start', maxWidth: '80%', background: 'var(--bg-card)', padding: '6px 8px 6px 12px', borderRadius: '0 8px 8px 8px', fontSize: '0.85rem', color: '#111b21', boxShadow: '0 1px 1px rgba(0,0,0,0.1)', position: 'relative' }}>
                          <span style={{ paddingRight: '45px', display: 'inline-block', whiteSpace: 'pre-line' }}>{openingMessageText}</span>
                          <span style={{ fontSize: '0.65rem', color: '#667781', position: 'absolute', bottom: '4px', right: '8px' }}>9:41 am</span>
                          <div style={{ marginTop: '8px', borderTop: '1px solid #f0f2f5', paddingTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                            <div style={{ color: '#00a884', fontWeight: 'bold', textAlign: 'center', padding: '4px 0', background: 'var(--bg-dark)', borderRadius: '8px', fontSize: '0.8rem' }}>
                              {openingMessageButton}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Affiliate Products Carousel Preview (WhatsApp) */}
                      {template === 'send_affiliate_links' && carouselItems.length > 0 && (
                        <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '8px', maxWidth: '100%' }}>
                          {carouselItems.map((item, idx) => (
                            <div key={idx} style={{ 
                              minWidth: '200px', 
                              background: 'var(--bg-card)', 
                              borderRadius: '12px', 
                              overflow: 'hidden',
                              flexShrink: 0,
                              boxShadow: '0 1px 1px rgba(0,0,0,0.1)'
                            }}>
                              {item.imageUrl ? (
                                <div style={{ width: '100%', height: '120px', backgroundImage: `url(${item.imageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }}></div>
                              ) : (
                                <div style={{ width: '100%', height: '120px', background: '#e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>No Image</div>
                              )}
                              <div style={{ padding: '12px' }}>
                                <div style={{ color: '#111b21', fontWeight: '800', fontSize: '0.85rem', marginBottom: '12px' }}>{item.title || 'Product Title'}</div>
                                <div style={{ 
                                  background: '#f0f2f5', 
                                  color: '#00a884', 
                                  padding: '8px', 
                                  borderRadius: '8px', 
                                  fontSize: '0.75rem', 
                                  fontWeight: '800',
                                  textAlign: 'center'
                                }}>
                                  {item.buttonText || 'Buy Now'}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* AI Response Card */}
                      {isAI ? (
                        <div style={{ alignSelf: 'flex-start', maxWidth: '80%', background: 'var(--bg-card)', padding: '6px 8px 6px 12px', borderRadius: '0 8px 8px 8px', fontSize: '0.85rem', color: '#111b21', boxShadow: '0 1px 1px rgba(0,0,0,0.1)', position: 'relative' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                            <Sparkles size={12} color="#c084fc" />
                            <span style={{ color: '#c084fc', fontSize: '0.7rem', fontWeight: '800' }}>AI Reply</span>
                          </div>
                          <span style={{ paddingRight: '45px', display: 'inline-block', whiteSpace: 'pre-line' }}>{message && message !== "[AI Agent will generate a custom neural reply here]" ? message : "Generates neural reply..."}</span>
                          <span style={{ fontSize: '0.65rem', color: '#667781', position: 'absolute', bottom: '4px', right: '8px' }}>9:42 am</span>
                          
                          {buttons.length > 0 && (
                            <div style={{ marginTop: '8px', borderTop: '1px solid #f0f2f5', paddingTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                              {buttons.map((btn, idx) => (
                                <div key={idx} style={{ color: '#00a884', fontWeight: 'bold', textAlign: 'center', padding: '4px 0', background: 'var(--bg-dark)', borderRadius: '8px', fontSize: '0.8rem' }}>
                                  {btn.text || "Visit Link"}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : message && (
                        <div style={{ alignSelf: 'flex-start', maxWidth: '80%', background: 'var(--bg-card)', padding: '6px 8px 6px 12px', borderRadius: '0 8px 8px 8px', fontSize: '0.85rem', color: '#111b21', boxShadow: '0 1px 1px rgba(0,0,0,0.1)', position: 'relative' }}>
                          <span style={{ paddingRight: '45px', display: 'inline-block', whiteSpace: 'pre-line' }}>{message}</span>
                          <span style={{ fontSize: '0.65rem', color: '#667781', position: 'absolute', bottom: '4px', right: '8px' }}>9:42 am</span>
                          
                          {buttons.length > 0 && (
                            <div style={{ marginTop: '8px', borderTop: '1px solid #f0f2f5', paddingTop: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                              {buttons.map((btn, idx) => (
                                <div key={idx} style={{ color: '#00a884', fontWeight: 'bold', textAlign: 'center', padding: '4px 0', background: 'var(--bg-dark)', borderRadius: '8px', fontSize: '0.8rem' }}>
                                  {btn.text || "Visit Link"}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Bottom Input Area */}
                    <div style={{ padding: '8px', display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--bg-dark)' }}>
                      <div style={{ flex: 1, background: 'var(--bg-card)', borderRadius: '24px', padding: '10px 16px', display: 'flex', alignItems: 'center', gap: '12px', boxShadow: '0 1px 1px rgba(0,0,0,0.1)' }}>
                        <Smile size={24} color="#858e93" />
                        <span style={{ flex: 1, color: '#858e93', fontSize: '0.9rem' }}>Message</span>
                        <Paperclip size={20} color="#858e93" style={{ transform: 'rotate(-45deg)' }} />
                        <Camera size={20} color="#858e93" />
                      </div>
                      <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#00a884', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 1px rgba(0,0,0,0.1)', flexShrink: 0 }}>
                        <Mic size={24} color="white" />
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* IG/FB DM View */}
                  <div style={{ 
                    height: '100%', 
                    background: 'linear-gradient(to bottom, #000000, #1a1a1a)', 
                    display: 'flex', 
                    flexDirection: 'column' 
                  }}>


                {/* Chat Messages */}
                <div style={{ 
                  flex: 1, 
                  padding: '20px', 
                  display: 'flex', 
                  flexDirection: 'column', 
                  gap: '16px',
                  overflowY: 'auto'
                }}>
                  {/* User Keyword Message */}
                  {(keywords.length > 0 || anyKeyword) && (
                    <div style={{ 
                      alignSelf: 'flex-end', 
                      maxWidth: '75%', 
                      background: '#0095f6', 
                      color: 'white', 
                      padding: '10px 16px', 
                      borderRadius: '18px 18px 4px 18px', 
                      fontSize: '0.85rem', 
                      lineHeight: '1.4' 
                    }}>
                      {triggerOnStories 
                        ? (anyKeyword ? 'Replied to your story' : `Replied to your story: ${keywords[0]}`) 
                        : (anyKeyword ? "Hey, I saw your post!" : keywords[0])}
                    </div>
                  )}

                  {/* Follow Verification Gate Preview */}
                  {requireFollow && !isCommentModeration && (
                    <div style={{ alignSelf: 'flex-start', maxWidth: '88%' }}>
                      <div style={{ background: '#1f2937', border: '1px solid #10b981', borderRadius: '18px 18px 18px 4px', overflow: 'hidden' }}>
                        <div style={{ padding: '6px 12px', background: 'rgba(16, 185, 129, 0.18)', color: '#34d399', fontSize: '0.65rem', fontWeight: '800', letterSpacing: '0.04em' }}>
                          FOLLOW VERIFICATION GATE
                        </div>
                        <div style={{ padding: '10px 14px', color: 'white', fontSize: '0.76rem', lineHeight: '1.4', borderBottom: '1px solid #374151' }}>
                          {unfollowedMessage || "Please follow our profile first to unlock your link!"}
                        </div>
                        <div style={{ padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          <div style={{ background: 'rgba(59, 130, 246, 0.15)', color: '#60a5fa', padding: '5px 12px', borderRadius: '12px', fontSize: '0.7rem', fontWeight: '800', textAlign: 'center' }}>
                            View Profile ↗
                          </div>
                          <div style={{ background: 'rgba(16, 185, 129, 0.18)', color: '#34d399', padding: '5px 12px', borderRadius: '12px', fontSize: '0.7rem', fontWeight: '800', textAlign: 'center' }}>
                            I've Followed! ✅
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Opening Message Flow */}
                  {openingMessage && (
                    <>
                      <div style={{ alignSelf: 'flex-start', maxWidth: '85%' }}>
                        <div style={{ background: '#262626', borderRadius: '18px 18px 18px 4px', overflow: 'hidden' }}>
                          <div style={{ padding: '12px 16px', borderBottom: '1px solid #333' }}>
                            <span style={{ whiteSpace: 'pre-line', color: 'white', fontSize: '0.8rem', lineHeight: '1.4' }}>{openingMessageText}</span>
                          </div>
                          <div style={{ padding: '8px 12px', display: 'flex', justifyContent: 'center' }}>
                            <div style={{ 
                              background: 'rgba(59, 130, 246, 0.12)', 
                              color: '#3b82f6', 
                              padding: '6px 16px', 
                              borderRadius: '16px', 
                              fontSize: '0.72rem', 
                              fontWeight: '800',
                              display: 'inline-block',
                              textAlign: 'center',
                              maxWidth: '85%',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap'
                            }}>
                              {openingMessageButton}
                            </div>
                          </div>
                        </div>
                      </div>
                      <div style={{ 
                        alignSelf: 'flex-end', 
                        maxWidth: '75%', 
                        background: '#0095f6', 
                        color: 'white', 
                        padding: '10px 16px', 
                        borderRadius: '18px 18px 4px 18px', 
                        fontSize: '0.85rem', 
                        lineHeight: '1.4' 
                      }}>
                        {openingMessageButton}
                      </div>
                    </>
                  )}

                  {/* Affiliate Products Carousel Preview */}
                  {template === 'send_affiliate_links' && carouselItems.length > 0 ? (
                    <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '8px', maxWidth: '100%' }}>
                      {carouselItems.map((item, idx) => (
                        <div key={idx} style={{ 
                          minWidth: '200px', 
                          background: '#262626', 
                          borderRadius: '12px', 
                          overflow: 'hidden',
                          flexShrink: 0
                        }}>
                          {item.imageUrl ? (
                            <div style={{ width: '100%', height: '120px', backgroundImage: `url(${item.imageUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }}></div>
                          ) : (
                            <div style={{ width: '100%', height: '120px', background: '#333', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#666' }}>No Image</div>
                          )}
                          <div style={{ padding: '12px' }}>
                            <div style={{ color: 'white', fontWeight: '800', fontSize: '0.85rem', marginBottom: '12px' }}>{item.title || 'Product Title'}</div>
                            <div style={{ 
                              background: '#333', 
                              color: 'white', 
                              padding: '8px', 
                              borderRadius: '8px', 
                              fontSize: '0.75rem', 
                              fontWeight: '800',
                              textAlign: 'center'
                            }}>
                              {item.buttonText || 'Buy Now'}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : isAI ? (
                    <div style={{ alignSelf: 'flex-start', maxWidth: '85%' }}>
                      <div style={{ 
                        background: 'linear-gradient(135deg, #1e1b4b, #2e1065)', 
                        border: '1.5px solid #c084fc',
                        borderRadius: '18px 18px 18px 4px',
                        overflow: 'hidden',
                        boxShadow: '0 0 15px rgba(168, 85, 247, 0.4)'
                      }}>
                        <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '6px', borderBottom: buttons.length > 0 ? '1px solid rgba(192, 132, 252, 0.2)' : 'none' }}>
                          <Sparkles size={12} color="#c084fc" className="animate-pulse" />
                          <span style={{ color: '#c084fc', fontSize: '0.7rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.05em' }}>AI Neural Studio Reply</span>
                        </div>
                        <div style={{ padding: '12px 16px', color: 'white', fontSize: '0.8rem', lineHeight: '1.4' }}>
                          {message && message !== "[AI Agent will generate a custom neural reply here]" ? message : "Generates high-fidelity reply using your business custom AI knowledge base profile..."}
                        </div>
                        <div style={{ padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'center', borderTop: buttons.length > 0 ? '1px solid rgba(192, 132, 252, 0.2)' : 'none' }}>
                          {buttons.map((btn, idx) => (
                            <div key={idx} style={{ 
                              background: 'rgba(192, 132, 252, 0.15)', 
                              color: '#c084fc', 
                              padding: '6px 16px', 
                              borderRadius: '16px', 
                              fontSize: '0.72rem', 
                              fontWeight: '800',
                              textAlign: 'center',
                              width: 'fit-content',
                              maxWidth: '90%',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap'
                            }}>
                              {btn.text || "Visit Link"}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : message && (
                    <div style={{ alignSelf: 'flex-start', maxWidth: '85%' }}>
                      <div style={{ 
                        background: '#262626', 
                        borderRadius: '18px 18px 18px 4px',
                        overflow: 'hidden'
                      }}>
                        <div style={{ padding: '12px 16px', borderBottom: buttons.length > 0 ? '1px solid #333' : 'none' }}>
                          <div style={{ color: 'white', fontSize: '0.8rem', lineHeight: '1.4' }}>
                            {message}
                          </div>
                        </div>
                        <div style={{ padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'center', borderTop: buttons.length > 0 ? '1px solid #333' : 'none' }}>
                          {buttons.map((btn, idx) => (
                            <div key={idx} style={{ 
                              background: 'rgba(59, 130, 246, 0.12)', 
                              color: '#3b82f6', 
                              padding: '6px 16px', 
                              borderRadius: '16px', 
                              fontSize: '0.72rem', 
                              fontWeight: '800',
                              textAlign: 'center',
                              width: 'fit-content',
                              maxWidth: '90%',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap'
                            }}>
                              {btn.text || "Visit Link"}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* DM Bottom Bar (From Pic) */}
                <div style={{ 
                  padding: '12px 16px 30px', 
                  background: '#000', 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '12px',
                  borderTop: '1px solid #1a1a1a'
                }}>
                  <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: '#0095f6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Camera size={18} color="white" />
                  </div>
                  <div style={{ flex: 1, background: '#121212', border: '1px solid #333', borderRadius: '20px', padding: '8px 16px', color: '#8e8e8e', fontSize: '0.85rem' }}>
                    Message...
                  </div>
                  <ImageIcon size={20} color="white" />
                  <Mic size={20} color="white" />
                  <PlusCircle size={20} color="white" />
                </div>
              </div>
              </>
            )}
          </div>
        </div>
      </div>

        <div className="editor-config">
          <div style={{ width: '100%', maxWidth: '100%', margin: '0 0' }}>
            
            {/* Navigation & Automation Name */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '24px', marginBottom: '32px', position: 'relative', zIndex: 1 }}>
              <input 
                type="text" 
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isUniversal ? "Universal Automation Name" : "Automation Name..."}
                style={{
                  fontSize: '1.8rem',
                  fontWeight: '800',
                  color: 'var(--text-main)',
                  border: 'none',
                  outline: 'none',
                  width: '100%',
                  background: 'transparent',
                  padding: 0
                }}
              />
            </div>

            {/* Step 0: Target Platform */}
            {!isUniversal && (
            <div style={{ position: 'relative', zIndex: 1, marginBottom: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                 <div style={{ width: '24px', height: '24px', borderRadius: '6px', background: '#f59e0b', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: '800' }}>0</div>
                 <h3 style={{ fontSize: '0.95rem', fontWeight: '800', color: 'var(--text-main)', margin: 0 }}>Target Platform</h3>
              </div>
              <div style={{ padding: '16px 20px', borderRadius: '12px', background: 'var(--sidebar-bg)', border: '1px solid var(--border-subtle)', boxShadow: '0 2px 6px rgba(0,0,0,0.02)' }}>
                  {channel && channel !== 'all' ? (
                    <div style={{
                      width: '100%',
                      padding: '12px 16px',
                      borderRadius: '12px',
                      border: '1.5px solid #e2e8f0',
                      background: 'var(--bg-dark)',
                      fontSize: '0.95rem',
                      fontWeight: '700',
                      color: 'var(--text-muted)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}>
                      {channel === 'facebook' ? '💬 Facebook Messenger' : 
                       channel === 'youtube' ? '▶️ YouTube' :
                       channel === 'linkedin' ? '💼 LinkedIn' :
                       channel === 'threads' ? '🧵 Threads' :
                       channel === 'telegram' ? '✈️ Telegram' :
                       channel === 'whatsapp' ? '📱 WhatsApp' :
                       '📸 Instagram'}
                    </div>
                  ) : (
                    <select 
                      value={selectedPlatform}
                      onChange={(e) => {
                        setSelectedPlatform(e.target.value);
                        setSelectedContentId(null); // Reset content selection on platform change
                      }}
                      style={{
                        width: '100%',
                        padding: '12px 16px',
                        borderRadius: '12px',
                        border: '1.5px solid var(--border-subtle)',
                        outline: 'none',
                        fontSize: '0.95rem',
                        fontWeight: '700',
                        color: 'var(--text-main)',
                        background: 'var(--bg-card)',
                        cursor: 'pointer'
                      }}
                   >
                      {(!triggerOnComments && !triggerOnStories) && <option value="all">🌐 All Connected Platforms</option>}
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
                  )}
                  {!channel && <p style={{ margin: '8px 0 0 0', color: 'var(--text-muted)', fontSize: '0.8rem', fontWeight: '500' }}>Only connected platforms are shown here.</p>}
              </div>
           </div>
           )}



            {/* Step 1: Follower Growth Gating (Hidden in Moderation mode) */}
            {!isCommentModeration && (
            <div style={{ marginBottom: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                <div style={{ width: '24px', height: '24px', borderRadius: '6px', background: '#10b981', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: '800' }}>1</div>
                <h3 style={{ fontSize: '0.95rem', fontWeight: '800', color: 'var(--text-main)', margin: 0 }}>Follower Growth Gating</h3>
              </div>
              
              <div style={{ 
                padding: '16px 20px', 
                borderRadius: '12px', 
                background: '#ecfdf5', 
                border: '1px solid #10b981',
                boxShadow: '0 2px 6px rgba(16, 185, 129, 0.05)',
                marginBottom: '12px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <div style={{ fontWeight: '800', color: '#065f46', fontSize: '0.85rem' }}>Require Follow to Trigger</div>
                  <div 
                    onClick={() => setRequireFollow(!requireFollow)}
                    style={{ 
                      width: '40px', height: '22px', borderRadius: '11px', background: requireFollow ? '#10b981' : 'var(--border-subtle)', 
                      position: 'relative', cursor: 'pointer', transition: 'all 0.3s' 
                    }}
                  >
                    <div style={{ 
                      width: '16px', height: '16px', borderRadius: '50%', background: 'var(--bg-card)', 
                      position: 'absolute', top: '3px', left: requireFollow ? '21px' : '3px', transition: 'all 0.3s' 
                    }}></div>
                  </div>
                </div>
                <p style={{ fontSize: '0.75rem', color: '#047857', marginBottom: '12px', lineHeight: '1.4' }}>
                  Only people who follow you will receive your link. Non-followers will get a request to follow you first. 🚀
                </p>
                
                {requireFollow && (
                  <div>
                    <div style={{ fontSize: '0.75rem', fontWeight: '800', color: '#065f46', marginBottom: '6px' }}>Follow Request Message</div>
                    <textarea 
                      value={unfollowedMessage}
                      onChange={(e) => setUnfollowedMessage(e.target.value)}
                      placeholder="E.g. Please follow us first!"
                      style={{ 
                        width: '100%', height: '50px', padding: '10px', borderRadius: '8px', border: '1px solid #10b981', 
                        outline: 'none', fontSize: '0.8rem', resize: 'none', lineHeight: '1.4', background: 'var(--bg-card)', color: 'var(--text-main)'
                      }}
                    ></textarea>
                  </div>
                )}
              </div>
            </div>
            )}
            {/* Step 2: Select a Post (Restored) */}
            {(triggerOnComments || triggerOnStories) && !isUniversal && (
              <div style={{ marginBottom: '18px' }} onClick={() => setPreviewMode('comment')}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <div style={{ width: '24px', height: '24px', borderRadius: '6px', background: '#1e1b4b', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: '800' }}>2</div>
                  <h3 style={{ fontSize: '0.95rem', fontWeight: '800', color: 'var(--text-main)', margin: 0 }}>{triggerOnStories ? 'Select a Story' : 'Select a Post'}</h3>
                </div>
              <div style={{ padding: '14px 18px', borderRadius: '12px', background: 'var(--sidebar-bg)', border: '1px solid var(--border-subtle)' }}>
                {triggerOnStories && selectedPlatform === 'facebook' ? (
                   <div style={{ padding: '10px', color: 'var(--text-muted)', fontSize: '0.9rem', fontWeight: '500' }}>
                     This automation will trigger for ANY of your active Facebook Stories. 
                     <br/><span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>(Facebook does not support selecting specific stories)</span>
                   </div>
                ) : triggerOnStories ? (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: !anyStory ? '10px' : '0' }}>
                      <span style={{ fontWeight: '700', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Any story</span>
                      <div 
                        onClick={() => setAnyStory(!anyStory)}
                        style={{ 
                          width: '40px', height: '22px', borderRadius: '11px', background: anyStory ? 'var(--accent-color)' : 'var(--border-subtle)', 
                          position: 'relative', cursor: 'pointer', transition: 'all 0.3s' 
                        }}
                      >
                        <div style={{ 
                          width: '16px', height: '16px', borderRadius: '50%', background: 'var(--bg-card)', 
                          position: 'absolute', top: '3px', left: anyStory ? '21px' : '3px', transition: 'all 0.3s' 
                        }}></div>
                      </div>
                    </div>
                    {!anyStory && (
                      <div style={{ marginTop: '12px' }}>
                        {loadingMedia ? (
                          <div style={{ textAlign: 'center', padding: '10px', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                            <Loader2 className="animate-spin" style={{ margin: '0 auto 4px' }} />
                            Fetching your stories...
                          </div>
                        ) : realMedia.length === 0 ? (
                          <div style={{ textAlign: 'center', padding: '10px', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                            No stories found.
                          </div>
                        ) : (
                          <div style={{ 
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fill, minmax(70px, 1fr))',
                            gap: '8px'
                          }}>
                            {realMedia.map((item) => (
                              <div 
                                key={item.id} 
                                onClick={() => setSelectedContentId(item.id)}
                                style={{ 
                                  aspectRatio: '1/1',
                                  background: 'var(--border-subtle)',
                                  borderRadius: '8px',
                                  border: selectedContentId === item.id ? '2px solid #7c3aed' : '2px solid transparent',
                                  cursor: 'pointer',
                                  transition: 'all 0.2s',
                                  overflow: 'hidden',
                                  position: 'relative'
                                }}
                              >
                                <img referrerPolicy="no-referrer" 
                                  src={getSafeImageUrl(item.thumbnail_url || item.media_url)} 
                                  alt="IG Media" 
                                  style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                                />
                                {selectedContentId === item.id && (
                                  <div style={{ 
                                    position: 'absolute', top: '2px', right: '2px', 
                                    background: 'var(--accent-color)', borderRadius: '50%', padding: '1px' 
                                  }}>
                                    <CheckCircle2 size={10} color="white" />
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: !anyStory ? '10px' : '0' }}>
                      <span style={{ fontWeight: '700', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Any post</span>
                      <div 
                        onClick={() => setAnyStory(!anyStory)}
                        style={{ 
                          width: '40px', height: '22px', borderRadius: '11px', background: anyStory ? 'var(--accent-color)' : 'var(--border-subtle)', 
                          position: 'relative', cursor: 'pointer', transition: 'all 0.3s' 
                        }}
                      >
                        <div style={{ 
                          width: '16px', height: '16px', borderRadius: '50%', background: 'var(--bg-card)', 
                          position: 'absolute', top: '3px', left: anyStory ? '21px' : '3px', transition: 'all 0.3s' 
                        }}></div>
                      </div>
                    </div>
                    {!anyStory && (
                      <div style={{ marginTop: '12px' }}>
                        {loadingMedia ? (
                          <div style={{ textAlign: 'center', padding: '10px', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                            <Loader2 className="animate-spin" style={{ margin: '0 auto 4px' }} />
                            Fetching your posts...
                          </div>
                        ) : mediaError ? (
                          <div style={{ 
                            textAlign: 'center', 
                            padding: '16px', 
                            color: '#e11d48', 
                            fontSize: '0.8rem',
                            background: '#fff1f2',
                            border: '1px solid #ffe4e6',
                            borderRadius: '12px',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '8px'
                          }}>
                            <AlertTriangle size={20} color="#e11d48" />
                            <div style={{ fontWeight: '600' }}>Meta Connection Error</div>
                            <div style={{ color: '#f43f5e', lineHeight: '1.4' }}>{mediaError}</div>
                            <button
                              onClick={() => navigate('/connections')}
                              style={{
                                marginTop: '4px',
                                background: '#e11d48',
                                color: 'white',
                                border: 'none',
                                borderRadius: '8px',
                                padding: '6px 12px',
                                fontSize: '0.75rem',
                                fontWeight: '600',
                                cursor: 'pointer',
                                transition: 'background 0.2s'
                              }}
                              onMouseOver={e => e.currentTarget.style.background = '#be123c'}
                              onMouseOut={e => e.currentTarget.style.background = '#e11d48'}
                            >
                              Reconnect Account
                            </button>
                          </div>
                        ) : realMedia.length === 0 ? (
                          <div style={{ textAlign: 'center', padding: '10px', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                            No posts found.
                          </div>
                        ) : (
                          <div style={{ 
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fill, minmax(70px, 1fr))',
                            gap: '8px'
                          }}>
                            {realMedia.map((item) => (
                              <div 
                                key={item.id} 
                                onClick={() => setSelectedContentId(item.id)}
                                style={{ 
                                  aspectRatio: '1/1',
                                  background: 'var(--border-subtle)',
                                  borderRadius: '8px',
                                  border: selectedContentId === item.id ? '2px solid #7c3aed' : '2px solid transparent',
                                  cursor: 'pointer',
                                  transition: 'all 0.2s',
                                  overflow: 'hidden',
                                  position: 'relative'
                                }}
                              >
                                <img referrerPolicy="no-referrer" 
                                  src={getSafeImageUrl(item.thumbnail_url || item.media_url)} 
                                  alt="IG Media" 
                                  style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                                />
                                {selectedContentId === item.id && (
                                  <div style={{ 
                                    position: 'absolute', top: '2px', right: '2px', 
                                    background: 'var(--accent-color)', borderRadius: '50%', padding: '1px' 
                                  }}>
                                    <CheckCircle2 size={10} color="white" />
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
            )}



            {isCommentModeration ? (
              <>
                {/* Moderation Step: AI Sentiment & Spam Filter Config */}
                <div style={{ marginBottom: '18px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <div style={{ width: '24px', height: '24px', borderRadius: '6px', background: '#7c3aed', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: '800' }}>3</div>
                    <h3 style={{ fontSize: '0.95rem', fontWeight: '800', color: 'var(--text-main)', margin: 0 }}>AI Sentiment & Spam Filter</h3>
                  </div>

                  <div style={{ padding: '18px 20px', borderRadius: '14px', background: 'var(--bg-card)', border: '1px solid #ddd6fe', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase' }}>Filter Sensitivity</label>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                        {[
                          { id: 'lenient', label: 'Lenient', sub: 'Only extreme spam/abuse' },
                          { id: 'balanced', label: 'Balanced', sub: 'Toxic, scams & spam' },
                          { id: 'strict', label: 'Strict', sub: 'All negative complaints' }
                        ].map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setModSensitivity(s.id)}
                            style={{
                              padding: '10px 8px', borderRadius: '10px', cursor: 'pointer', textAlign: 'left',
                              border: `1.5px solid ${modSensitivity === s.id ? '#7c3aed' : 'var(--border-subtle)'}`,
                              background: modSensitivity === s.id ? '#f5f3ff' : 'var(--sidebar-bg)'
                            }}
                          >
                            <div style={{ fontSize: '0.8rem', fontWeight: '800', color: modSensitivity === s.id ? '#6d28d9' : 'var(--text-main)' }}>{s.label}</div>
                            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '2px' }}>{s.sub}</div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase' }}>Auto-Hide Categories</label>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        {[
                          { id: 'negative', label: 'Negative Sentiment' },
                          { id: 'toxic', label: 'Toxic / Profanity' },
                          { id: 'spam', label: 'Promotional Spam' },
                          { id: 'links', label: 'External Links' }
                        ].map((cat) => {
                          const enabled = modCategories.includes(cat.id);
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => setModCategories(enabled ? modCategories.filter(x => x !== cat.id) : [...modCategories, cat.id])}
                              style={{
                                padding: '7px 12px', borderRadius: '999px', fontSize: '0.78rem', fontWeight: '700', cursor: 'pointer',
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

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px', borderRadius: '10px', background: '#faf5ff', border: '1px solid #e9d5ff' }}>
                      <div>
                        <div style={{ fontSize: '0.82rem', fontWeight: '800', color: '#6b21a8', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <Sparkles size={14} /> AI Semantic Detection
                        </div>
                        <div style={{ fontSize: '0.72rem', color: '#7e22ce' }}>Understands sarcasm & nuanced toxicity without blocking fans</div>
                      </div>
                      <div
                        onClick={() => setModUseAiFilter(!modUseAiFilter)}
                        style={{ width: '40px', height: '22px', borderRadius: '11px', background: modUseAiFilter ? '#7c3aed' : 'var(--border-subtle)', position: 'relative', cursor: 'pointer', transition: 'all 0.3s' }}
                      >
                        <div style={{ width: '16px', height: '16px', borderRadius: '50%', background: 'var(--bg-card)', position: 'absolute', top: '3px', left: modUseAiFilter ? '21px' : '3px', transition: 'all 0.3s' }} />
                      </div>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase' }}>Custom Blocked Words (Comma Separated)</label>
                      <textarea
                        value={modBlockedKeywords}
                        onChange={(e) => setModBlockedKeywords(e.target.value)}
                        placeholder="fake, scam, fraud, phishing, spam"
                        style={{ width: '100%', height: '58px', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--sidebar-bg)', fontSize: '0.82rem', resize: 'none', outline: 'none' }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: 'var(--text-muted)', marginBottom: '6px', textTransform: 'uppercase' }}>Safe Allowlist Phrases (Never Hide)</label>
                      <input
                        type="text"
                        value={modAllowKeywords}
                        onChange={(e) => setModAllowKeywords(e.target.value)}
                        placeholder="love, fire, sick edit, price, info, link"
                        style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--sidebar-bg)', fontSize: '0.82rem', outline: 'none', boxSizing: 'border-box' }}
                      />
                    </div>

                    {/* Live Test Bench inside Editor */}
                    <div style={{ padding: '12px', borderRadius: '10px', background: 'var(--sidebar-bg)', border: '1px solid var(--border-subtle)' }}>
                      <div style={{ fontSize: '0.76rem', fontWeight: '800', color: 'var(--text-main)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <ShieldAlert size={14} color="#e11d48" /> Test Comment Against Filter
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <input
                          type="text"
                          value={modTestInput}
                          onChange={(e) => setModTestInput(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleTestModerationFilter()}
                          placeholder="Try: Total scam bit.ly/xyz or Love this reel!"
                          style={{ flex: 1, padding: '9px 12px', borderRadius: '8px', border: '1px solid var(--border-subtle)', background: 'var(--bg-card)', fontSize: '0.8rem', outline: 'none' }}
                        />
                        <button
                          type="button"
                          disabled={testingModFilter || !modTestInput.trim()}
                          onClick={handleTestModerationFilter}
                          style={{ padding: '9px 14px', borderRadius: '8px', border: 'none', background: '#7c3aed', color: 'white', fontWeight: '700', fontSize: '0.78rem', cursor: 'pointer' }}
                        >
                          {testingModFilter ? 'Testing...' : 'Test'}
                        </button>
                      </div>
                      {modTestResult && (
                        <div style={{ marginTop: '8px', padding: '8px 10px', borderRadius: '8px', fontSize: '0.76rem', background: modTestResult.shouldHide ? '#fef2f2' : '#ecfdf5', color: modTestResult.shouldHide ? '#991b1b' : '#065f46', border: `1px solid ${modTestResult.shouldHide ? '#fecaca' : '#a7f3d0'}` }}>
                          <strong>{modTestResult.shouldHide ? 'WOULD HIDE' : 'WOULD ALLOW'}</strong> [{modTestResult.category}] — {modTestResult.reason}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Moderation Step 4: Shield Action */}
                <div style={{ marginBottom: '24px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <div style={{ width: '24px', height: '24px', borderRadius: '6px', background: '#e11d48', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: '800' }}>4</div>
                    <h3 style={{ fontSize: '0.95rem', fontWeight: '800', color: 'var(--text-main)', margin: 0 }}>Shield Action</h3>
                  </div>

                  <div style={{ padding: '18px 20px', borderRadius: '14px', background: '#fff1f2', border: '1px solid #fecdd3', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: '800', color: '#881337', marginBottom: '6px', textTransform: 'uppercase' }}>When Toxic / Spam Detected</label>
                      <select
                        value={modAction}
                        onChange={(e) => setModAction(e.target.value)}
                        style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #fda4af', background: 'var(--bg-card)', fontSize: '0.84rem', fontWeight: '700', color: '#881337', outline: 'none' }}
                      >
                        <option value="hide">👁️‍🗨️ Hide Comment Instantly (Recommended)</option>
                        <option value="delete">🗑️ Delete Comment Permanently</option>
                      </select>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontSize: '0.8rem', fontWeight: '800', color: '#881337' }}>Tag Offending User in CRM</div>
                        <div style={{ fontSize: '0.7rem', color: '#9f1239' }}>Save commenter with tag "{modTagValue || 'Spam / Negative'}"</div>
                      </div>
                      <input type="checkbox" checked={modTagSpammer} onChange={(e) => setModTagSpammer(e.target.checked)} style={{ width: '16px', height: '16px', accentColor: '#e11d48', cursor: 'pointer' }} />
                    </div>

                    {modTagSpammer && (
                      <input
                        type="text"
                        value={modTagValue}
                        onChange={(e) => setModTagValue(e.target.value)}
                        placeholder="Spam / Negative"
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #fda4af', background: 'var(--bg-card)', fontSize: '0.8rem', outline: 'none', boxSizing: 'border-box' }}
                      />
                    )}

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontSize: '0.8rem', fontWeight: '800', color: '#881337' }}>Mute Auto-DM Replies for Spammers</div>
                        <div style={{ fontSize: '0.7rem', color: '#9f1239' }}>Prevent DM automations from messaging flagged trolls</div>
                      </div>
                      <input type="checkbox" checked={modMuteOffender} onChange={(e) => setModMuteOffender(e.target.checked)} style={{ width: '16px', height: '16px', accentColor: '#e11d48', cursor: 'pointer' }} />
                    </div>
                  </div>
                </div>
              </>
            ) : (
            <>
            <div 
              onClick={() => setPreviewMode('comment')}
              style={{ marginBottom: '18px', cursor: 'pointer' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                <div style={{ width: '24px', height: '24px', borderRadius: '6px', background: '#1e1b4b', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: '800' }}>3</div>
                <h3 style={{ fontSize: '0.95rem', fontWeight: '800', color: 'var(--text-main)', margin: 0 }}>
                  {triggerOnStories ? 'Reply Trigger' : (triggerOnComments ? 'Comment Trigger' : 'Keyword Trigger')}
                </h3>
              </div>
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <span style={{ fontWeight: '700', color: 'var(--text-muted)', fontSize: '0.85rem' }}>Any keyword</span>
                <div 
                  onClick={() => setAnyKeyword(!anyKeyword)}
                  style={{ 
                    width: '40px', height: '22px', borderRadius: '11px', background: anyKeyword ? '#ef4444' : 'var(--border-subtle)', 
                    position: 'relative', cursor: 'pointer', transition: 'all 0.3s' 
                  }}
                >
                  <div style={{ 
                    width: '16px', height: '16px', borderRadius: '50%', background: 'var(--bg-card)', 
                    position: 'absolute', top: '3px', left: anyKeyword ? '21px' : '3px', transition: 'all 0.3s' 
                  }}></div>
                </div>
              </div>

              {!anyKeyword && (
                <div>
                  <div style={{ position: 'relative', marginBottom: '8px' }}>
                    <input 
                      type="text" 
                      placeholder="Type & Hit ↵ Enter to add Keyword"
                      value={keywordInput}
                      onChange={(e) => setKeywordInput(e.target.value)}
                      onKeyDown={handleAddKeyword}
                      style={{ 
                        width: '100%', padding: '10px 45px 10px 14px', borderRadius: '10px', border: '1.5px solid #cbd5e1', 
                        outline: 'none', fontSize: '0.85rem', fontWeight: '500'
                      }}
                    />
                    <div 
                      onClick={() => {
                        if (keywordInput.trim() && !keywords.includes(keywordInput.trim())) {
                          setKeywords([...keywords, keywordInput.trim()]);
                          setKeywordInput('');
                        }
                      }}
                      style={{ 
                        position: 'absolute', right: '6px', top: '50%', transform: 'translateY(-50%)',
                        width: '28px', height: '28px', borderRadius: '6px', background: 'var(--accent-color)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white',
                        cursor: 'pointer', zIndex: 5
                      }}
                    >
                      <Plus size={16} />
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {keywords.map(kw => (
                      <span key={kw} style={{ 
                        background: 'var(--bg-dark)', color: 'var(--text-muted)', padding: '4px 10px', 
                        borderRadius: '6px', fontSize: '0.8rem', fontWeight: '700', 
                        display: 'flex', alignItems: 'center', gap: '6px' 
                      }}>
                        {kw} <X size={12} onClick={() => removeKeyword(kw)} style={{ cursor: 'pointer', color: 'var(--text-muted)' }} />
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Step 3: Send a DM (Modern Design) */}
            <div 
              onClick={() => setPreviewMode('dm')}
              style={{ marginBottom: '24px', cursor: 'pointer' }}
            >
              {template !== 'send_affiliate_links' && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                    <div style={{ width: '24px', height: '24px', borderRadius: '6px', background: '#1e1b4b', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: '800' }}>4</div>
                    <h3 style={{ fontSize: '0.95rem', fontWeight: '800', color: 'var(--text-main)', margin: 0 }}>Send a DM</h3>
                  </div>
                  
                  <div style={{ 
                    padding: '18px 22px', 
                    borderRadius: '12px', 
                    background: 'var(--bg-card)', 
                    border: '1px solid #7c3aed',
                    boxShadow: '0 2px 10px rgba(124, 58, 237, 0.05)',
                    marginBottom: '12px'
                  }}>
                    {/* AI Toggle Section */}
                    <div style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between', 
                      alignItems: 'center', 
                      marginBottom: '18px', 
                      paddingBottom: '14px', 
                      borderBottom: '1px solid var(--border-subtle)' 
                    }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '800', color: 'var(--accent-color)', fontSize: '0.85rem' }}>
                          <Sparkles size={14} style={{ color: 'var(--accent-color)' }} />
                          <span>AI Neural Studio Reply</span>
                        </div>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Let our AI Agent reply dynamically to DMs</span>
                      </div>
                      <div 
                        onClick={() => {
                          const nextIsAi = !isAI;
                          setIsAI(nextIsAi);
                          if (nextIsAi && !message) {
                            setMessage("[AI Agent will generate a custom neural reply here]");
                          } else if (!nextIsAi && message === "[AI Agent will generate a custom neural reply here]") {
                            setMessage("");
                          }
                        }}
                        style={{ 
                          width: '40px', height: '22px', borderRadius: '11px', background: isAI ? 'linear-gradient(135deg, #7c3aed, #0ea5e9)' : 'var(--border-subtle)', 
                          position: 'relative', cursor: 'pointer', transition: 'all 0.3s' 
                        }}
                      >
                        <div style={{ 
                          width: '16px', height: '16px', borderRadius: '50%', background: 'var(--bg-card)', 
                          position: 'absolute', top: '3px', left: isAI ? '21px' : '3px', transition: 'all 0.3s' 
                        }}></div>
                      </div>
                    </div>

                    {!isAI ? (
                      <>
                        <div style={{ fontSize: '0.8rem', fontWeight: '800', color: '#4338ca', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                           <Send size={12} /> DM Response Text
                        </div>
                        <textarea 
                          placeholder="Enter your final message here... (e.g. Here is your link!)"
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                          style={{ 
                            width: '100%', height: '80px', padding: '12px', borderRadius: '10px', border: '1px solid var(--border-subtle)', 
                            outline: 'none', fontSize: '0.85rem', resize: 'none', marginBottom: '4px', lineHeight: '1.4',
                            background: 'var(--sidebar-bg)', color: 'var(--text-main)'
                          }}
                        ></textarea>
                        <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textAlign: 'right', marginBottom: '12px' }}>{message.length}/1000 characters</div>
                      </>
                    ) : (
                      <div style={{ 
                        padding: '14px', 
                        borderRadius: '10px', 
                        background: 'linear-gradient(135deg, rgba(124, 58, 237, 0.04), rgba(14, 165, 233, 0.04))', 
                        border: '1px dashed #7c3aed', 
                        marginBottom: '16px' 
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                          <Brain size={16} color='var(--accent-color)' />
                          <span style={{ fontSize: '0.8rem', fontWeight: '800', color: 'var(--accent-color)' }}>AI Neural Responder Active</span>
                        </div>
                        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0, lineHeight: '1.4' }}>
                          The AI Agent will use your AI Neural Studio profile/knowledge base to reply dynamically. 
                          If AI is offline, it will fall back to:
                        </p>
                        <textarea 
                          placeholder="Enter fallback message..."
                          value={message === "[AI Agent will generate a custom neural reply here]" ? "" : message}
                          onChange={(e) => setMessage(e.target.value || "[AI Agent will generate a custom neural reply here]")}
                          style={{ 
                            width: '100%', height: '60px', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)', 
                            outline: 'none', fontSize: '0.8rem', resize: 'none', marginTop: '8px', lineHeight: '1.4', background: 'var(--bg-card)', color: 'var(--text-main)'
                          }}
                        ></textarea>
                      </div>
                    )}

                    {/* Link Section Inside Box */}
                    <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '14px' }}>
                      <div style={{ fontSize: '0.8rem', fontWeight: '800', color: '#4338ca', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <LinkIcon size={12} /> Link & Call to Action
                      </div>
                      
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {buttons.map((btn, idx) => (
                          <div key={idx} style={{ 
                            display: 'flex', 
                            alignItems: 'center', 
                            justifyContent: 'space-between',
                            padding: '10px 14px',
                            background: 'var(--sidebar-bg)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: '10px'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                              <LinkIcon size={14} color='var(--accent-color)' />
                              <span style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--text-main)' }}>{btn.text}</span>
                            </div>
                            <div style={{ display: 'flex', gap: '10px' }}>
                              <Pencil size={14} color="#64748b" style={{ cursor: 'pointer' }} onClick={() => openEditLinkModal(idx)} />
                              <Trash2 size={14} color="#ef4444" style={{ cursor: 'pointer' }} onClick={() => removeLink(idx)} />
                            </div>
                          </div>
                        ))}

                        {buttons.length < 3 && (
                          <button 
                            onClick={openAddLinkModal}
                            style={{ 
                              width: '100%',
                              padding: '10px',
                              background: 'var(--bg-card)',
                              border: '1.5px dashed #cbd5e1',
                              borderRadius: '10px',
                              color: 'var(--text-muted)',
                              fontSize: '0.8rem',
                              fontWeight: '700',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px',
                              cursor: 'pointer',
                              transition: 'all 0.2s'
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.borderColor = 'var(--accent-color)'}
                            onMouseLeave={(e) => e.currentTarget.style.borderColor = 'var(--border-subtle)'}
                          >
                            <Plus size={18} /> Add Link
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Collect Email & CRM Sync */}
                    <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '14px', marginTop: '14px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: collectEmail ? '12px' : '0' }}>
                        <div>
                          <div style={{ fontSize: '0.8rem', fontWeight: '800', color: '#065f46' }}>Collect Email & Sync CRM</div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Wait for user email reply and save to Contacts CRM</div>
                        </div>
                        <div
                          onClick={() => setCollectEmail(!collectEmail)}
                          style={{
                            width: '40px', height: '22px', borderRadius: '11px',
                            background: collectEmail ? '#10b981' : 'var(--border-subtle)',
                            position: 'relative', cursor: 'pointer', transition: 'all 0.3s'
                          }}
                        >
                          <div style={{
                            width: '16px', height: '16px', borderRadius: '50%', background: 'var(--bg-card)',
                            position: 'absolute', top: '3px', left: collectEmail ? '21px' : '3px', transition: 'all 0.3s'
                          }}></div>
                        </div>
                      </div>
                      {collectEmail && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '12px', borderRadius: '10px', background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#065f46', marginBottom: '4px' }}>CONFIRMATION MESSAGE (SENT AFTER EMAIL IS SAVED)</label>
                            <textarea
                              value={emailSuccessResponse}
                              onChange={(e) => setEmailSuccessResponse(e.target.value)}
                              placeholder="Awesome! Your email {{email}} has been saved to our CRM 🎉"
                              style={{ width: '100%', height: '56px', padding: '8px', borderRadius: '8px', border: '1px solid #86efac', outline: 'none', fontSize: '0.8rem', resize: 'none', background: 'var(--bg-card)' }}
                            />
                          </div>
                          <div style={{ display: 'flex', gap: '8px' }}>
                            <div style={{ flex: 1 }}>
                              <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#065f46', marginBottom: '4px' }}>CRM TAG</label>
                              <input
                                type="text"
                                value={crmTag}
                                onChange={(e) => setCrmTag(e.target.value)}
                                placeholder="Email Lead"
                                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #86efac', outline: 'none', fontSize: '0.8rem', background: 'var(--bg-card)', boxSizing: 'border-box' }}
                              />
                            </div>
                            <div style={{ flex: 2 }}>
                              <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: '800', color: '#065f46', marginBottom: '4px' }}>EXTERNAL CRM WEBHOOK (OPTIONAL)</label>
                              <input
                                type="url"
                                value={crmWebhookUrl}
                                onChange={(e) => setCrmWebhookUrl(e.target.value)}
                                placeholder="https://hooks.zapier.com/..."
                                style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #86efac', outline: 'none', fontSize: '0.8rem', background: 'var(--bg-card)', boxSizing: 'border-box' }}
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Advanced Automations (Matching Photo) */}
            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '16px', paddingBottom: '30px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <h4 style={{ fontSize: '0.85rem', fontWeight: '800', color: 'var(--text-main)', margin: 0 }}>Advanced Automations</h4>
                <div 
                  onClick={() => setOpeningMessage(!openingMessage)}
                  style={{ 
                    width: '40px', height: '22px', borderRadius: '11px', background: openingMessage ? 'var(--accent-color)' : 'var(--border-subtle)', 
                    position: 'relative', cursor: 'pointer', transition: 'all 0.3s' 
                  }}
                >
                  <div style={{ 
                    width: '16px', height: '16px', borderRadius: '50%', background: 'var(--bg-card)', 
                    position: 'absolute', top: '3px', left: openingMessage ? '21px' : '3px', transition: 'all 0.3s' 
                  }}></div>
                </div>
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '14px', margin: '4px 0 12px' }}>Grow your audience faster — with smart, hands-free engagement.</p>
              
              {openingMessage && (
                <div style={{ 
                  padding: '14px 18px', 
                  borderRadius: '12px', 
                  background: 'var(--bg-card)', 
                  border: '1px solid #7c3aed',
                  boxShadow: '0 2px 10px rgba(124, 58, 237, 0.03)',
                  marginBottom: '16px'
                }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: '800', color: 'var(--text-main)', marginBottom: '8px' }}>Opening Message</div>
                  <textarea 
                    value={openingMessageText}
                    onChange={(e) => setOpeningMessageText(e.target.value)}
                    placeholder="Enter opening message..."
                    style={{ 
                      width: '100%', height: '70px', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)', 
                      outline: 'none', fontSize: '0.85rem', resize: 'none', marginBottom: '12px', lineHeight: '1.4',
                      background: 'var(--sidebar-bg)', color: 'var(--text-main)'
                    }}
                  ></textarea>
                  <div style={{ position: 'relative' }}>
                    <input 
                      type="text" 
                      value={openingMessageButton}
                      onChange={(e) => setOpeningMessageButton(e.target.value)}
                      placeholder="Button Label (e.g. Send me the link)"
                      style={{ 
                        width: '100%', padding: '10px 10px 10px 36px', borderRadius: '8px', border: '1px solid var(--border-subtle)', 
                        outline: 'none', fontSize: '0.85rem', fontWeight: '700',
                        background: 'var(--sidebar-bg)', color: 'var(--text-main)'
                      }}
                    />
                    <CheckCircle2 size={16} color='var(--accent-color)' style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
                  </div>
                </div>
              )}

              {/* Affiliate Product Carousel Builder (Only for send_affiliate_links) */}
              {template === 'send_affiliate_links' && (
                <div style={{ marginTop: '24px', padding: '16px', background: '#faf5ff', borderRadius: '16px', border: '1px solid #e9d5ff' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <div style={{ fontWeight: '900', color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Affiliate Products (Carousel)</div>
                    <button
                      onClick={() => setCarouselItems([...carouselItems, { imageUrl: '', title: '', subtitle: '', url: '', buttonText: 'Buy Now' }])}
                      style={{ background: '#f5f3ff', color: 'var(--accent-color)', border: 'none', padding: '6px 12px', borderRadius: '8px', fontWeight: '800', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem' }}
                    >
                      <PlusSquare size={16} /> Add Product
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {carouselItems.map((item, idx) => (
                      <div key={idx} style={{ background: 'var(--bg-card)', padding: '16px', borderRadius: '12px', border: '1.5px solid #e2e8f0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                          <span style={{ fontWeight: '800', fontSize: '0.85rem' }}>Card {idx + 1}</span>
                          <Trash2 size={16} onClick={() => setCarouselItems(carouselItems.filter((_, i) => i !== idx))} style={{ cursor: 'pointer', color: '#ef4444' }} />
                        </div>
                        <label style={{ 
                          display: 'block', 
                          width: '100%', 
                          height: '160px', 
                          border: '2px dashed #cbd5e1', 
                          borderRadius: '8px', 
                          marginBottom: '12px', 
                          cursor: 'pointer',
                          background: item.imageUrl ? `url(${item.imageUrl}) center/cover` : '#f8fafc',
                          position: 'relative',
                          overflow: 'hidden'
                        }}>
                          {!item.imageUrl && (
                            <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', textAlign: 'center', color: '#64748b' }}>
                              <ImageIcon size={32} style={{ margin: '0 auto 8px', opacity: 0.5, display: 'block' }} />
                              <div style={{ fontSize: '0.85rem', fontWeight: '600' }}>Click to select image</div>
                            </div>
                          )}
                          <input type="file" accept="image/*" style={{ display: 'none' }} onChange={e => {
                            const file = e.target.files[0];
                            if (file) {
                              const reader = new FileReader();
                              reader.onload = (ev) => {
                                const newItems = [...carouselItems];
                                newItems[idx].imageUrl = ev.target.result;
                                newItems[idx].file = file;
                                setCarouselItems(newItems);
                              };
                              reader.readAsDataURL(file);
                            }
                          }} />
                        </label>
                        <input placeholder="Product Title (e.g. Wireless Headphones)" value={item.title} onChange={e => { const newItems = [...carouselItems]; newItems[idx].title = e.target.value; setCarouselItems(newItems); }} style={{ width: '100%', padding: '10px', marginBottom: '8px', borderRadius: '6px', border: '1px solid #ccc', outline: 'none', fontSize: '0.85rem' }} />
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <input placeholder="Button Text" value={item.buttonText} onChange={e => { const newItems = [...carouselItems]; newItems[idx].buttonText = e.target.value; setCarouselItems(newItems); }} style={{ flex: 1, padding: '8px', borderRadius: '6px', border: '1px solid #ccc', outline: 'none' }} />
                          <input placeholder="Affiliate URL (e.g. https://amazon.com/...)" value={item.url} onChange={e => { const newItems = [...carouselItems]; newItems[idx].url = e.target.value; setCarouselItems(newItems); }} style={{ flex: 2, padding: '8px', borderRadius: '6px', border: '1px solid #ccc', outline: 'none' }} />
                        </div>
                      </div>
                    ))}
                    {carouselItems.length === 0 && (
                      <div style={{ padding: '24px', textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem', background: 'var(--bg-card)', borderRadius: '12px', border: '1.5px dashed #cbd5e1' }}>
                        No products added yet.<br />Click "Add Product" to build your carousel.
                      </div>
                    )}
                  </div>
                </div>
              )}


              {/* Public Comment Reply (Now shown if triggerOnComments is true and not moderation) */}
              {triggerOnComments && !isCommentModeration && (
                <div style={{ marginTop: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                    <h4 style={{ fontSize: '0.85rem', fontWeight: '800', color: 'var(--text-main)', margin: 0 }}>Public Comment Reply</h4>
                    <span style={{ background: '#f5f3ff', color: 'var(--accent-color)', padding: '2px 6px', borderRadius: '4px', fontSize: '0.6rem', fontWeight: '800' }}>RECOMMENDED</span>
                  </div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Trigger on ANY {triggerOnStories ? 'Story interaction' : (triggerOnComments ? 'Comment' : 'DM message')}
                  </span>
                  
                  <div style={{ 
                    padding: '10px 14px', 
                    borderRadius: '10px', 
                    background: 'var(--sidebar-bg)', 
                    border: '1px solid var(--border-subtle)',
                    marginTop: '6px'
                  }}>
                    <input 
                      type="text" 
                      value={publicReply}
                      onChange={(e) => setPublicReply(e.target.value)}
                      placeholder="Check your DMs! 🚀"
                      style={{ 
                        width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-subtle)', 
                        outline: 'none', fontSize: '0.85rem', background: 'var(--bg-card)'
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
            </>
            )}

            <button
              onClick={handleCreate}
              disabled={submitting}
              style={{
                width: '100%',
                padding: '14px',
                borderRadius: '12px',
                background: 'var(--accent-color)',
                color: 'white',
                border: 'none',
                fontWeight: '800',
                fontSize: '1rem',
                cursor: submitting ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                marginTop: '6px',
                boxShadow: '0 8px 12px -3px rgba(124, 58, 237, 0.25)',
                transition: 'all 0.3s'
              }}
              onMouseEnter={(e) => {
                if (!submitting) e.currentTarget.style.transform = 'translateY(-2px)';
              }}
              onMouseLeave={(e) => {
                if (!submitting) e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              {submitting ? <Loader2 className="animate-spin" size={20} /> : <><Zap size={20} fill="white" /> {isEditMode ? 'Update Automation' : 'Create Automation'}</>}
            </button>
          </div>
        </div>
      </div>
      
      <style>{`
        .config-panel::-webkit-scrollbar {
          width: 6px;
        }
        .config-panel::-webkit-scrollbar-track {
          background: var(--sidebar-bg);
        }
        .config-panel::-webkit-scrollbar-thumb {
          background: var(--border-subtle);
          border-radius: 10px;
        }
        .config-panel::-webkit-scrollbar-thumb:hover {
          background: #94a3b8;
        }
      `}</style>

      {/* Add/Edit Link Modal */}
      {showLinkModal && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          backdropFilter: 'blur(4px)'
        }}>
          <div style={{
            background: 'var(--bg-card)',
            width: '90%',
            maxWidth: '450px',
            borderRadius: '24px',
            padding: '32px',
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
            position: 'relative'
          }}>
            <button 
              onClick={() => setShowLinkModal(false)}
              style={{ position: 'absolute', top: '20px', right: '20px', border: 'none', background: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
            >
              <X size={20} />
            </button>

            <h3 style={{ fontSize: '1.25rem', fontWeight: '800', color: 'var(--text-main)', marginBottom: '24px' }}>Add Link</h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div>
                <div style={{ fontSize: '0.8rem', fontWeight: '800', color: 'var(--text-muted)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <ImageIcon size={14} /> Enter Title
                </div>
                <input 
                  type="text"
                  value={tempLinkTitle}
                  onChange={(e) => setTempLinkTitle(e.target.value)}
                  placeholder="e.g. Open Link"
                  style={{ 
                    width: '100%', padding: '14px', borderRadius: '12px', border: '1px solid var(--border-subtle)', 
                    outline: 'none', fontSize: '0.95rem', fontWeight: '600'
                  }}
                />
              </div>

              <div>
                <div style={{ fontSize: '0.8rem', fontWeight: '800', color: 'var(--text-muted)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <LinkIcon size={14} /> Enter Link
                </div>
                <input 
                  type="text"
                  value={tempLinkUrl}
                  onChange={(e) => setTempLinkUrl(e.target.value)}
                  placeholder="https://example.com"
                  style={{ 
                    width: '100%', padding: '14px', borderRadius: '12px', border: '1px solid var(--border-subtle)', 
                    outline: 'none', fontSize: '0.95rem', fontWeight: '600'
                  }}
                />
              </div>

              <button 
                onClick={handleSaveLink}
                style={{ 
                  marginTop: '10px',
                  width: '100%',
                  padding: '16px',
                  borderRadius: '16px',
                  background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
                  color: 'white',
                  border: 'none',
                  fontWeight: '800',
                  fontSize: '1rem',
                  cursor: 'pointer',
                  boxShadow: '0 10px 15px -3px rgba(124, 58, 237, 0.3)'
                }}
              >
                Add Link
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
