'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Navbar from '@/components/Navbar';
import LoginGate from '@/components/LoginGate';
import ChangePasswordModal from '@/components/ChangePasswordModal';
import { 
  Key, 
  Send, 
  FileText, 
  RotateCcw, 
  CheckCircle2, 
  AlertCircle, 
  ShieldCheck, 
  Radio, 
  Eye, 
  Plus, 
  Trash2,
  Users, 
  FolderPlus,
  ArrowRight, 
  Upload,
  Download,
  Filter,
  Sparkles, 
  Clock,
  Layers,
  ChevronRight,
  Sliders,
  Flame,
  Search,
  Tag,
  Globe,
  PhoneCall,
  ExternalLink,
  PlusCircle,
  Image as ImageIcon,
  Video as VideoIcon,
  FileSpreadsheet,
  Info,
  X
} from 'lucide-react';
import * as XLSX from 'xlsx';

export interface TemplateButtonConfig {
  id: string;
  type: 'QUICK_REPLY' | 'URL' | 'PHONE_NUMBER';
  text: string;
  url?: string;
  phoneNumber?: string;
}
import { 
  MetaCredentials, 
  WhatsAppTemplate, 
  Campaign, 
  CampaignRecipient, 
  TemplateComponent,
  ContactGroup,
  Contact 
} from '@/lib/types';
import { 
  getStoredCredentials, 
  saveStoredCredentials, 
  getStoredTemplates, 
  saveStoredTemplates, 
  getStoredCampaigns, 
  saveStoredCampaigns,
  getStoredContactGroups,
  saveStoredContactGroups,
  getStoredContacts,
  saveStoredContacts 
} from '@/lib/storage';
import { 
  testMetaConnection, 
  submitTemplateToMeta, 
  sendWhatsAppTemplateMessage,
  fetchTemplatesFromMeta,
  uploadMediaToMeta,
  HeaderMediaParam
} from '@/lib/meta-client';
import { isPortalAuthenticated, logoutPortal, useInactivityTracker } from '@/lib/auth';
import { 
  dbGetCampaigns, 
  dbUpsertCampaign, 
  dbDeleteCampaign,
  dbGetTemplates, 
  dbUpsertTemplate, 
  dbDeleteTemplate,
  dbGetContactGroups, 
  dbUpsertContactGroup, 
  dbDeleteContactGroup, 
  dbGetContacts, 
  dbUpsertContacts, 
  dbDeleteContact,
  dbGetCredentials,
  dbUpsertCredentials,
  supabase
} from '@/lib/supabase';

export default function DeveloperCampaignHQ() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  // 1-Hour Inactivity Auto-Logout Tracker
  useInactivityTracker('developer', () => {
    setIsAuthenticated(false);
  });
  const [activeTab, setActiveTab] = useState<'campaigns' | 'history' | 'contacts' | 'templates' | 'resend' | 'credentials'>('campaigns');
  const [isChangePassOpen, setIsChangePassOpen] = useState(false);

  // Data states
  const [creds, setCreds] = useState<MetaCredentials>(getStoredCredentials());
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [groups, setGroups] = useState<ContactGroup[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);

  // Credential testing state
  const [testingCreds, setTestingCreds] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; data?: any } | null>(null);

  // Contact Groups & Import state
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [selectedGroupFilter, setSelectedGroupFilter] = useState('all');
  const [contactSearchQuery, setContactSearchQuery] = useState('');

  // Single Contact Add form
  const [singleName, setSingleName] = useState('');
  const [singlePhone, setSinglePhone] = useState('');
  const [singleEmail, setSingleEmail] = useState('');
  const [singleCity, setSingleCity] = useState('');
  const [singleTag, setSingleTag] = useState('');
  const [singleGroupId, setSingleGroupId] = useState('');

  // Bulk Import textarea
  const [bulkCsvText, setBulkCsvText] = useState('');
  const [bulkGroupId, setBulkGroupId] = useState('');
  const [contactFeedback, setContactFeedback] = useState('');

  // Template Studio state
  const [tmplName, setTmplName] = useState('');
  const [tmplCategory, setTmplCategory] = useState<'MARKETING' | 'UTILITY' | 'AUTHENTICATION'>('MARKETING');
  const [tmplLanguage, setTmplLanguage] = useState('en_US');
  const [headerType, setHeaderType] = useState<'TEXT' | 'IMAGE' | 'VIDEO' | 'NONE'>('TEXT');
  const [headerText, setHeaderText] = useState('Exclusive Privilege for {{1}}');
  const [headerImageUrl, setHeaderImageUrl] = useState('https://a5automation.com/wp-content/uploads/2026/04/A5A-Automation-Industrial-Training-logo.png');
  const [headerVideoUrl, setHeaderVideoUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const videoFileInputRef = React.useRef<HTMLInputElement | null>(null);

  const handleVideoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 4 * 1024 * 1024) {
      alert('Direct hosting in Template Studio supports videos up to 4MB. For larger videos (up to 16MB), paste a public .mp4 URL or upload directly to Meta in the Broadcast Engine.');
      return;
    }

    setUploadingImage(true);
    setUploadedFileName(file.name);

    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result as string;
      setHeaderVideoUrl(base64);

      try {
        const res = await fetch('/api/media', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            data: base64,
            mimeType: file.type || 'video/mp4',
            fileName: file.name,
          }),
        });
        const data = await res.json();
        if (data.success && data.url) {
          setHeaderVideoUrl(data.url);
        }
      } catch (err) {
        console.warn('Video upload failed:', err);
      } finally {
        setUploadingImage(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert('File size must be under 5MB');
      return;
    }

    setUploadingImage(true);
    setUploadedFileName(file.name);

    const reader = new FileReader();
    reader.onload = async () => {
      const base64 = reader.result as string;
      // Show immediately in phone mockup
      setHeaderImageUrl(base64);

      try {
        const res = await fetch('/api/media', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            data: base64,
            mimeType: file.type || 'image/jpeg',
            fileName: file.name,
          }),
        });
        const data = await res.json();
        if (data.success && data.url) {
          setHeaderImageUrl(data.url);
        }
      } catch (err) {
        console.warn('Media upload failed:', err);
      } finally {
        setUploadingImage(false);
      }
    };
    reader.readAsDataURL(file);
  };
  const [bodyText, setBodyText] = useState('Hello {{1}}, we are pleased to offer you special access to {{2}}.\n\nTap below if you are interested.');
  const [footerText, setFooterText] = useState('A5 Automation');
  const [sampleVars, setSampleVars] = useState<Record<string, string>>({
    '1': 'John Doe',
    '2': 'VIP Launch Package',
  });
  const [templateButtons, setTemplateButtons] = useState<TemplateButtonConfig[]>([
    { id: 'btn-1', type: 'QUICK_REPLY', text: '🔥 I am Interested' },
    { id: 'btn-2', type: 'QUICK_REPLY', text: '📞 Request Call Back' },
    { id: 'btn-3', type: 'URL', text: '🌐 Visit Website', url: 'https://a5automation.com' },
  ]);
  const [templateStatusToast, setTemplateStatusToast] = useState('');

  const handleAddButton = (type: 'QUICK_REPLY' | 'URL' | 'PHONE_NUMBER') => {
    if (templateButtons.length >= 5) return;
    const defaultText =
      type === 'URL'
        ? '🌐 Visit Website'
        : type === 'PHONE_NUMBER'
        ? '📞 Call Sales Team'
        : '🔥 Interested';
    const newBtn: TemplateButtonConfig = {
      id: `btn-${Date.now()}`,
      type,
      text: defaultText,
      url: type === 'URL' ? 'https://a5ameta.com' : undefined,
      phoneNumber: type === 'PHONE_NUMBER' ? '+919876543210' : undefined,
    };
    setTemplateButtons([...templateButtons, newBtn]);
  };

  const handleRemoveButton = (id: string) => {
    setTemplateButtons(templateButtons.filter((b) => b.id !== id));
  };

  const handleUpdateButton = (id: string, updates: Partial<TemplateButtonConfig>) => {
    setTemplateButtons(templateButtons.map((b) => (b.id === id ? { ...b, ...updates } : b)));
  };

  // New Campaign state
  const [newCampName, setNewCampName] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [campHeaderMediaUrl, setCampHeaderMediaUrl] = useState('');
  const [campHeaderMediaId, setCampHeaderMediaId] = useState('');
  const [uploadingCampMedia, setUploadingCampMedia] = useState(false);
  const [campMediaFileName, setCampMediaFileName] = useState('');
  const campMediaInputRef = React.useRef<HTMLInputElement | null>(null);

  const handleSelectCampaignTemplate = (tmplId: string) => {
    setSelectedTemplateId(tmplId);
    const tmpl = templates.find((t) => t.id === tmplId);
    setCampHeaderMediaId(tmpl?.sampleVariables?._headerMediaId || '');
    setCampHeaderMediaUrl(tmpl?.sampleVariables?._headerMediaUrl || '');
    setCampMediaFileName(tmpl?.sampleVariables?._headerMediaName || '');
  };

  const handleCampaignVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 16 * 1024 * 1024) {
      alert('Meta WhatsApp Cloud API supports videos up to 16MB.');
      return;
    }

    if (!creds.phoneNumberId || !creds.accessToken) {
      alert('Please connect your Meta Phone Number ID & Access Token in the Meta API tab before uploading media to Meta.');
      return;
    }

    setUploadingCampMedia(true);
    try {
      const uploadRes = await uploadMediaToMeta(creds, file);
      if (!uploadRes.success || !uploadRes.mediaId) {
        alert(`Meta video upload failed: ${uploadRes.error || 'Unknown error'}`);
        return;
      }

      setCampHeaderMediaId(uploadRes.mediaId);
      setCampHeaderMediaUrl('');
      setCampMediaFileName(file.name);

      // Persist onto the selected template so 1-Click Resend also uses this Meta Media ID
      const tmpl = templates.find((t) => t.id === selectedTemplateId);
      if (tmpl) {
        const updatedTmpl: WhatsAppTemplate = {
          ...tmpl,
          sampleVariables: {
            ...(tmpl.sampleVariables || {}),
            _headerMediaId: uploadRes.mediaId,
            _headerMediaName: file.name,
            _headerMediaUrl: '',
          },
        };
        const updatedList = templates.map((t) => (t.id === tmpl.id ? updatedTmpl : t));
        setTemplates(updatedList);
        saveStoredTemplates(updatedList);
        await dbUpsertTemplate(updatedTmpl);
      }
    } finally {
      setUploadingCampMedia(false);
      if (campMediaInputRef.current) campMediaInputRef.current.value = '';
    }
  };

  /**
   * Resolves header media parameters for IMAGE, VIDEO, and DOCUMENT templates.
   * Preserves existing IMAGE template behavior while adding full VIDEO/DOCUMENT support.
   */
  const resolveTemplateHeaderMedia = (
    template?: WhatsAppTemplate,
    overrideUrl?: string,
    overrideMediaId?: string
  ): { headerImageUrl?: string; headerMedia?: HeaderMediaParam } => {
    if (!template) return {};
    const headerComp = template.components?.find((c) => c.type === 'HEADER');
    if (!headerComp) return {};

    if (headerComp.format === 'IMAGE') {
      const savedId = overrideMediaId?.trim() || template.sampleVariables?._headerMediaId;
      if (savedId) {
        return { headerMedia: { type: 'image', id: savedId } };
      }
      const savedUrl = overrideUrl?.trim() || template.sampleVariables?._headerMediaUrl;
      if (savedUrl) {
        return { headerImageUrl: savedUrl };
      }
      const handle = headerComp.example?.header_handle?.[0];
      let headerImgUrl: string;
      if (handle && !handle.includes('scontent.whatsapp.net') && !handle.startsWith('4:')) {
        headerImgUrl = handle;
      } else if (template.name === 'a5a_campaign_1' || template.id === '1656740342749388') {
        headerImgUrl = 'https://leads.a5automation.com/api/media?id=tmpl_media_1656740342749388';
      } else {
        headerImgUrl = `https://leads.a5automation.com/api/media?id=tmpl_media_${template.id}`;
      }
      return { headerImageUrl: headerImgUrl };
    }

    if (headerComp.format === 'VIDEO' || headerComp.format === 'DOCUMENT') {
      const mediaType = headerComp.format === 'VIDEO' ? 'video' : 'document';
      const savedId = overrideMediaId?.trim() || template.sampleVariables?._headerMediaId;
      if (savedId) {
        return { headerMedia: { type: mediaType, id: savedId } };
      }
      const savedUrl = overrideUrl?.trim() || template.sampleVariables?._headerMediaUrl;
      if (savedUrl) {
        return { headerMedia: { type: mediaType, link: savedUrl } };
      }
      const handle = headerComp.example?.header_handle?.[0];
      if (handle && /^https?:\/\//i.test(handle) && !handle.includes('scontent.whatsapp.net')) {
        return { headerMedia: { type: mediaType, link: handle } };
      }
      return {
        headerMedia: {
          type: mediaType,
          link: `https://leads.a5automation.com/api/media?id=tmpl_media_${template.id}`,
        },
      };
    }

    return {};
  };
  const [audienceMode, setAudienceMode] = useState<'group' | 'custom'>('custom');
  const [targetGroupId, setTargetGroupId] = useState('');
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);
  const [groupSelectMode, setGroupSelectMode] = useState<'dropdown' | 'multiselect'>('dropdown');
  const [contactListInput, setContactListInput] = useState('');
  const [launchingCamp, setLaunchingCamp] = useState(false);
  const [campFeedback, setCampFeedback] = useState('');

  // Resend state
  const [resending, setResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState('');

  // Campaign Delivery Breakdown Modal state
  const [breakdownCampaign, setBreakdownCampaign] = useState<Campaign | null>(null);
  const [breakdownFilter, setBreakdownFilter] = useState<'all' | 'delivered' | 'read' | 'failed' | 'sent' | 'replied'>('all');
  const [breakdownSearch, setBreakdownSearch] = useState('');

  // Live Pacing & Progress State
  const [broadcastProgress, setBroadcastProgress] = useState<{ current: number; total: number; percent: number; currentContact?: string } | null>(null);

  const warmMediaCacheIfNeeded = async (mediaUrl?: string) => {
    if (!mediaUrl || !mediaUrl.includes('/api/media?id=')) return;
    try {
      const parsed = new URL(mediaUrl);
      await fetch(`${parsed.pathname}${parsed.search}`);
    } catch {
      // Best-effort pre-warm so recipient #1 hits warm cache
    }
  };

  const explainMetaError = (errStr?: string) => {
    if (!errStr) return 'Unknown error occurred during delivery.';
    if (errStr.includes('131053') || errStr.toLowerCase().includes('media upload error')) {
      return 'Meta rejected the header media (#131053): for videos, Meta Cloud API requires MP4 (H.264/AAC) strictly under 16 MB. Compress under 16 MB and upload via "Upload MP4 to Meta" in Broadcast Engine.';
    }
    if (errStr.includes('132012') || errStr.toLowerCase().includes('parameter format')) {
      return 'Parameter format mismatch (#132012): Header media type (Video/Image/Document) or template variables did not match the created template in Meta.';
    }
    if (errStr.includes('132000') || errStr.toLowerCase().includes('number of parameters')) {
      return 'Parameter mismatch: template expected static text with 0 variables, but parameters were supplied.';
    }
    if (errStr.includes('131042') || errStr.toLowerCase().includes('payment')) {
      return 'Payment issue: WhatsApp Messaging Account balance needs funds or verification in Meta Business Suite.';
    }
    if (errStr.includes('131047') || errStr.toLowerCase().includes('re-engagement')) {
      return 'Outside 24-hour window: recipient requires an approved template message to open conversation.';
    }
    if (errStr.includes('131026') || errStr.toLowerCase().includes('undeliverable')) {
      return 'Recipient phone number is not registered on WhatsApp or is unable to receive messages.';
    }
    return errStr;
  };

  // Lead simulation test
  const [simulatingLead, setSimulatingLead] = useState(false);
  const [simFeedback, setSimFeedback] = useState('');

  const handleSimulateInboundLead = async () => {
    setSimulatingLead(true);
    setSimFeedback('');
    try {
      const activeCamp = campaigns[0];
      const targetRecipient = activeCamp?.recipients?.[0];
      const testPhone = targetRecipient?.phone || '+919566671183';
      const testName = targetRecipient?.name || 'Ragul (Test User)';
      const btnText = templateButtons[0]?.text || 'I am Interested';

      const res = await fetch('/api/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          object: 'whatsapp_business_account',
          entry: [
            {
              id: creds.wabaId || '1146427701074556',
              changes: [
                {
                  value: {
                    messaging_product: 'whatsapp',
                    metadata: {
                      display_phone_number: creds.phoneDetails?.display_phone_number || '6381270978',
                      phone_number_id: creds.phoneNumberId || '1432860753238628'
                    },
                    contacts: [{ profile: { name: testName }, wa_id: testPhone.replace(/[^0-9]/g, '') }],
                    messages: [
                      {
                        from: testPhone.replace(/[^0-9]/g, ''),
                        id: `wamid.sim_${Date.now()}`,
                        timestamp: String(Math.floor(Date.now() / 1000)),
                        type: 'button',
                        button: { text: btnText, payload: btnText }
                      }
                    ]
                  },
                  field: 'messages'
                }
              ]
            }
          ]
        })
      });

      if (res.ok) {
        setSimFeedback(`✅ Test Lead Captured! Synced to Leads Portal and Campaign "${activeCamp?.name || 'Inbound'}".`);
        const updatedCamps = await dbGetCampaigns();
        if (updatedCamps && updatedCamps.length > 0) {
          setCampaigns(updatedCamps);
          saveStoredCampaigns(updatedCamps);
        }
      } else {
        setSimFeedback('Failed to simulate lead response.');
      }
    } catch (e: any) {
      setSimFeedback(`Error: ${e.message}`);
    } finally {
      setSimulatingLead(false);
    }
  };

  // Load fresh developer records from Supabase Cloud
  const fetchAllDeveloperData = async () => {
    try {
      const [cloudCreds, cloudTmpls, cloudCamps, cloudGroups, cloudContacts] = await Promise.all([
        dbGetCredentials(),
        dbGetTemplates(),
        dbGetCampaigns(),
        dbGetContactGroups(),
        dbGetContacts(),
      ]);

      if (cloudCreds && (cloudCreds.phoneNumberId || cloudCreds.accessToken)) {
        setCreds(cloudCreds);
        saveStoredCredentials(cloudCreds);
      }
      if (cloudTmpls && cloudTmpls.length > 0) {
        setTemplates(cloudTmpls);
        saveStoredTemplates(cloudTmpls);
      }
      if (cloudCamps && Array.isArray(cloudCamps)) {
        setCampaigns(cloudCamps);
        saveStoredCampaigns(cloudCamps);
      }
      if (cloudGroups && cloudGroups.length > 0) {
        setGroups(cloudGroups);
        saveStoredContactGroups(cloudGroups);
        setSelectedGroupIds((prev) => (prev.length > 0 ? prev : cloudGroups.map((g) => g.id)));
      }
      if (cloudContacts && cloudContacts.length > 0) {
        setContacts(cloudContacts);
        saveStoredContacts(cloudContacts);
      }
    } catch (err) {
      console.warn('[DeveloperHQ Fetch Error]', err);
    } finally {
      setLoading(false);
    }
  };

  // 1. Initial auth check & seed from local storage on mount
  useEffect(() => {
    const authed = isPortalAuthenticated('developer');
    setIsAuthenticated(authed);
    setCreds(getStoredCredentials());

    const loadedTemplates = getStoredTemplates();
    setTemplates(loadedTemplates);
    setCampaigns(getStoredCampaigns());
    const loadedGroups = getStoredContactGroups();
    setGroups(loadedGroups);
    if (loadedGroups.length > 0) {
      setSelectedGroupIds((prev) => (prev.length > 0 ? prev : loadedGroups.map((g) => g.id)));
    }
    setContacts(getStoredContacts());

    if (!authed) {
      setLoading(false);
    }
  }, []);

  // 2. Realtime listener & auto-sync whenever authenticated (on mount OR right after LoginGate)
  useEffect(() => {
    if (!isAuthenticated) return;

    fetchAllDeveloperData();

    const loadCampaignsSilently = async () => {
      try {
        const cloudCamps = await dbGetCampaigns();
        if (cloudCamps && Array.isArray(cloudCamps)) {
          setCampaigns(cloudCamps);
          saveStoredCampaigns(cloudCamps);
        }
      } catch {}
    };

    // Realtime subscription for live campaign updates (delivery status & inbound leads)
    const campChannel = supabase
      .channel('realtime_developer_campaigns')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'campaigns' },
        () => {
          loadCampaignsSilently();
        }
      )
      .subscribe();

    const pollTimer = setInterval(() => {
      loadCampaignsSilently();
    }, 4000);

    return () => {
      supabase.removeChannel(campChannel);
      clearInterval(pollTimer);
    };
  }, [isAuthenticated]);

  // Variable detection from body text and header text
  const detectedVariables = React.useMemo(() => {
    const matches: string[] = [];
    const regex = /\{\{(\d+)\}\}/g;
    let match;
    const combined = `${headerType === 'TEXT' ? headerText : ''} ${bodyText}`;
    while ((match = regex.exec(combined)) !== null) {
      if (!matches.includes(match[1])) {
        matches.push(match[1]);
      }
    }
    return matches.sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
  }, [headerText, bodyText, headerType]);

  // Handle Save Credentials (saves to local cache & Supabase cloud)
  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    saveStoredCredentials(creds);
    await dbUpsertCredentials(creds);
    setTestResult({
      success: true,
      message: '✅ Credentials saved to cloud database and synced across all devices! Click "Test Connection" to ping Meta API.',
    });
  };

  // Test Meta Connection
  const handleTestConnection = async () => {
    setTestingCreds(true);
    setTestResult(null);

    const result = await testMetaConnection(creds);
    setTestResult(result);

    const updatedCreds: MetaCredentials = {
      ...creds,
      status: result.success ? 'connected' : 'error',
      lastChecked: new Date().toISOString(),
      phoneDetails: result.data ? {
        display_phone_number: result.data.display_phone_number || 'N/A',
        verified_name: result.data.verified_name || 'A5 Automation',
        quality_rating: result.data.quality_rating || 'GREEN',
        code_verification_status: result.data.code_verification_status || 'VERIFIED',
      } : undefined,
    };

    setCreds(updatedCreds);
    saveStoredCredentials(updatedCreds);
    await dbUpsertCredentials(updatedCreds);
    setTestingCreds(false);
  };

  // Create Contact Group
  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;

    const newGroup: ContactGroup = {
      id: `grp-${Date.now()}`,
      name: newGroupName.trim(),
      description: newGroupDesc.trim() || undefined,
      contactCount: 0,
      createdAt: new Date().toISOString(),
    };

    const nextGroups = [...groups, newGroup];
    setGroups(nextGroups);
    saveStoredContactGroups(nextGroups);
    dbUpsertContactGroup(newGroup);
    setNewGroupName('');
    setNewGroupDesc('');
    setContactFeedback(`Contact Group "${newGroup.name}" created successfully!`);
    setTimeout(() => setContactFeedback(''), 3000);
  };

  // Delete Contact Group
  const handleDeleteGroup = (groupId: string) => {
    const groupToDelete = groups.find((g) => g.id === groupId);
    if (!groupToDelete) return;
    if (!confirm(`Are you sure you want to delete the group "${groupToDelete.name}"?`)) return;

    const nextGroups = groups.filter((g) => g.id !== groupId);
    setGroups(nextGroups);
    saveStoredContactGroups(nextGroups);
    dbDeleteContactGroup(groupId);

    // Also unassign or remove contacts from this group
    const nextContacts = contacts.filter((c) => c.groupId !== groupId);
    setContacts(nextContacts);
    saveStoredContacts(nextContacts);

    setContactFeedback(`Deleted group "${groupToDelete.name}".`);
    setTimeout(() => setContactFeedback(''), 3000);
  };

  // Add Single Contact
  const handleAddSingleContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleGroupId) {
      alert('⚠️ Please select a Target Group before saving this contact!');
      return;
    }
    const assignedGroup = groups.find((g) => g.id === singleGroupId);
    if (!assignedGroup) {
      alert('⚠️ Selected Target Group was not found. Please choose a valid group.');
      return;
    }
    if (!singlePhone.trim()) return;

    const newContact: Contact = {
      id: `cnt-${Date.now()}`,
      name: singleName.trim() || 'Valued Customer',
      phone: singlePhone.trim(),
      email: singleEmail.trim() || undefined,
      city: singleCity.trim() || undefined,
      tags: singleTag ? [singleTag.trim()] : [],
      groupId: assignedGroup.id,
      groupName: assignedGroup.name,
      createdAt: new Date().toISOString(),
    };

    const nextContacts = [newContact, ...contacts];
    setContacts(nextContacts);
    saveStoredContacts(nextContacts);
    dbUpsertContacts([newContact]);

    // Update group count
    if (assignedGroup) {
      const updatedGroups = groups.map((g) =>
        g.id === assignedGroup.id ? { ...g, contactCount: g.contactCount + 1 } : g
      );
      setGroups(updatedGroups);
      saveStoredContactGroups(updatedGroups);
    }

    setSingleName('');
    setSinglePhone('');
    setSingleEmail('');
    setSingleCity('');
    setSingleTag('');
    setContactFeedback(`Contact added to "${newContact.groupName}"!`);
    setTimeout(() => setContactFeedback(''), 3000);
  };

  const excelFileRef = React.useRef<HTMLInputElement | null>(null);
  const [excelImporting, setExcelImporting] = useState(false);
  const [excelPreview, setExcelPreview] = useState<{
    fileName: string;
    contacts: Contact[];
  } | null>(null);

  const handleExcelFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!bulkGroupId) {
      alert('⚠️ Please select a Destination Group from the dropdown above before choosing an Excel file!');
      if (excelFileRef.current) excelFileRef.current.value = '';
      return;
    }
    const assignedGroup = groups.find((g) => g.id === bulkGroupId);
    if (!assignedGroup) {
      alert('⚠️ Selected Destination Group was not found. Please choose a valid group.');
      if (excelFileRef.current) excelFileRef.current.value = '';
      return;
    }

    setExcelImporting(true);
    const reader = new FileReader();

    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const firstSheetName = wb.SheetNames[0];
        const ws = wb.Sheets[firstSheetName];
        const rawRows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1 });

        if (!rawRows || rawRows.length === 0) {
          alert('The selected spreadsheet has no data rows.');
          setExcelImporting(false);
          return;
        }

        // Determine column mapping with high-priority matching
        let phoneCol = -1;
        let altPhoneCol = -1;
        let nameCol = -1;
        let emailCol = -1;
        let cityCol = -1;
        let collegeCol = -1;
        let branchCol = -1;
        let startRow = 0;

        const firstRow = rawRows[0].map((c) => String(c || '').toLowerCase().trim());
        const hasHeader = firstRow.some((col) =>
          col.includes('phone') || col.includes('mobile') || col.includes('number') ||
          col.includes('contact') || col.includes('name') || col.includes('email') || col.includes('s.no')
        );

        if (hasHeader) {
          startRow = 1;
          firstRow.forEach((col, idx) => {
            // Student Name (Do not let College Name / Company Name overwrite student name)
            if (col === 'student name' || col === 'full name' || col === 'candidate name' || col === 'name') {
              nameCol = idx;
            } else if (nameCol === -1 && col.includes('name') && !col.includes('college') && !col.includes('company') && !col.includes('school')) {
              nameCol = idx;
            } else if (col.includes('college') || col.includes('institute') || col.includes('university')) {
              collegeCol = idx;
            }

            // Primary Mobile / Phone (Do not let Alternate Mobile overwrite primary mobile)
            if (col === 'mobile' || col === 'phone' || col === 'whatsapp' || col === 'contact') {
              phoneCol = idx;
            } else if (phoneCol === -1 && (col.includes('mobile') || col.includes('phone') || col.includes('contact') || col.includes('whatsapp')) && !col.includes('alt') && !col.includes('secondary')) {
              phoneCol = idx;
            } else if (col.includes('alt') || col.includes('secondary')) {
              altPhoneCol = idx;
            }

            // Email
            if (col.includes('email') || col.includes('mail')) {
              if (emailCol === -1 || col === 'email') emailCol = idx;
            }

            // City
            if (col.includes('city') || col.includes('location') || col.includes('district') || col.includes('place')) {
              if (cityCol === -1 || col === 'city') cityCol = idx;
            }

            // Branch / Department
            if (col.includes('branch') || col.includes('dept') || col.includes('department') || col.includes('course')) {
              if (branchCol === -1) branchCol = idx;
            }
          });
        }

        // Fallbacks if not matched by headers
        if (phoneCol === -1) phoneCol = 0;
        if (nameCol === -1) nameCol = 1;
        if (emailCol === -1) emailCol = 2;
        if (cityCol === -1) cityCol = 3;

        const assignedGroup = groups.find((g) => g.id === bulkGroupId) || groups[0];
        const parsedList: Contact[] = [];

        for (let i = startRow; i < rawRows.length; i++) {
          const row = rawRows[i];
          if (!row || row.length === 0) continue;

          // Check primary phone, then alternate phone
          let rawPhone = phoneCol !== -1 && row[phoneCol] ? String(row[phoneCol]).trim() : '';
          if (!rawPhone && altPhoneCol !== -1 && row[altPhoneCol]) {
            rawPhone = String(row[altPhoneCol]).trim();
          }

          const cleanDigits = rawPhone.replace(/[^0-9]/g, '');
          if (!cleanDigits || cleanDigits.length < 10) continue; // Skip blank or invalid phone rows

          // Format clean Phone with country code
          const formattedPhone = cleanDigits.length === 10 ? `+91${cleanDigits}` : `+${cleanDigits}`;

          const name = nameCol !== -1 && row[nameCol] && String(row[nameCol]).toLowerCase() !== 'unspecified'
            ? String(row[nameCol]).trim()
            : `Student ${parsedList.length + 1}`;

          const email = emailCol !== -1 && row[emailCol] && String(row[emailCol]).toLowerCase() !== 'unspecified'
            ? String(row[emailCol]).trim()
            : undefined;

          const city = cityCol !== -1 && row[cityCol] && String(row[cityCol]).toLowerCase() !== 'unspecified'
            ? String(row[cityCol]).trim()
            : undefined;

          // Build tags from branch and college if present
          const tags: string[] = [];
          if (branchCol !== -1 && row[branchCol] && String(row[branchCol]).toLowerCase() !== 'unspecified') {
            tags.push(String(row[branchCol]).trim());
          }
          if (collegeCol !== -1 && row[collegeCol] && String(row[collegeCol]).toLowerCase() !== 'unspecified') {
            tags.push(String(row[collegeCol]).trim());
          }

          parsedList.push({
            id: `cnt-${Date.now()}-${parsedList.length}`,
            phone: formattedPhone,
            name,
            email,
            city,
            tags,
            groupId: assignedGroup ? assignedGroup.id : 'default',
            groupName: assignedGroup ? assignedGroup.name : 'General',
            createdAt: new Date().toISOString(),
          });
        }

        if (parsedList.length === 0) {
          alert('Could not detect valid phone numbers in this file. Please make sure there is a column with contact numbers.');
          setExcelImporting(false);
          return;
        }

        setExcelPreview({
          fileName: file.name,
          contacts: parsedList,
        });
      } catch (err: any) {
        alert('Failed to parse file: ' + (err?.message || 'Unknown error'));
      } finally {
        setExcelImporting(false);
      }
    };

    reader.readAsBinaryString(file);
  };

  const handleConfirmExcelImport = () => {
    if (!excelPreview || excelPreview.contacts.length === 0) return;

    if (!bulkGroupId) {
      alert('⚠️ Please select a Destination Group before confirming import!');
      return;
    }
    const assignedGroup = groups.find((g) => g.id === bulkGroupId);
    if (!assignedGroup) {
      alert('⚠️ Selected Destination Group was not found. Please choose a valid group.');
      return;
    }

    const updatedWithCurrentGroup = excelPreview.contacts.map((c) => ({
      ...c,
      groupId: assignedGroup.id,
      groupName: assignedGroup.name,
    }));

    const nextContacts = [...updatedWithCurrentGroup, ...contacts];
    setContacts(nextContacts);
    saveStoredContacts(nextContacts);
    dbUpsertContacts(updatedWithCurrentGroup);

    const updatedGroups = groups.map((g) =>
      g.id === assignedGroup.id
        ? { ...g, contactCount: g.contactCount + updatedWithCurrentGroup.length }
        : g
    );
    setGroups(updatedGroups);
    saveStoredContactGroups(updatedGroups);

    setContactFeedback(`🎉 Successfully imported ${updatedWithCurrentGroup.length} contacts into "${assignedGroup.name}" from ${excelPreview.fileName}!`);
    setExcelPreview(null);
    if (excelFileRef.current) excelFileRef.current.value = '';
    setTimeout(() => setContactFeedback(''), 4500);
  };

  // Bulk CSV / Multi-line Contact Import
  const handleBulkImportContacts = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkGroupId) {
      alert('⚠️ Please select an Assign Group before importing pasted numbers!');
      return;
    }
    const assignedGroup = groups.find((g) => g.id === bulkGroupId);
    if (!assignedGroup) {
      alert('⚠️ Selected Assign Group was not found. Please choose a valid group.');
      return;
    }
    if (!bulkCsvText.trim()) return;

    const lines = bulkCsvText.split('\n').filter((l) => l.trim().length > 0);
    const newContactsList: Contact[] = [];

    lines.forEach((line, idx) => {
      const parts = line.split(',').map((p) => p.trim());
      if (parts[0]) {
        newContactsList.push({
          id: `cnt-${Date.now()}-${idx}`,
          phone: parts[0],
          name: parts[1] || `Customer ${idx + 1}`,
          email: parts[2] || undefined,
          city: parts[3] || undefined,
          tags: parts[4] ? [parts[4]] : [],
          groupId: assignedGroup.id,
          groupName: assignedGroup.name,
          createdAt: new Date().toISOString(),
        });
      }
    });

    if (newContactsList.length === 0) return;

    const nextContacts = [...newContactsList, ...contacts];
    setContacts(nextContacts);
    saveStoredContacts(nextContacts);
    dbUpsertContacts(newContactsList);

    const updatedGroups = groups.map((g) =>
      g.id === assignedGroup.id
        ? { ...g, contactCount: g.contactCount + newContactsList.length }
        : g
    );
    setGroups(updatedGroups);
    saveStoredContactGroups(updatedGroups);

    setBulkCsvText('');
    setContactFeedback(`Successfully imported ${newContactsList.length} contacts into "${assignedGroup.name}"!`);
    setTimeout(() => setContactFeedback(''), 3500);
  };

  // Delete Single Contact
  const handleDeleteContact = (contactId: string) => {
    const contactToDelete = contacts.find((c) => c.id === contactId);
    if (!contactToDelete) return;

    const nextContacts = contacts.filter((c) => c.id !== contactId);
    setContacts(nextContacts);
    saveStoredContacts(nextContacts);
    dbDeleteContact(contactId);

    // Update group count
    const updatedGroups = groups.map((g) =>
      g.id === contactToDelete.groupId
        ? { ...g, contactCount: Math.max(0, g.contactCount - 1) }
        : g
    );
    setGroups(updatedGroups);
    saveStoredContactGroups(updatedGroups);
  };

  // Filtered contacts
  const filteredContacts = React.useMemo(() => {
    return contacts.filter((c) => {
      const matchesGroup = selectedGroupFilter === 'all' || c.groupId === selectedGroupFilter;
      const matchesSearch =
        c.name.toLowerCase().includes(contactSearchQuery.toLowerCase()) ||
        c.phone.includes(contactSearchQuery) ||
        (c.city && c.city.toLowerCase().includes(contactSearchQuery.toLowerCase()));
      return matchesGroup && matchesSearch;
    });
  }, [contacts, selectedGroupFilter, contactSearchQuery]);

  // Unique contacts calculation for audience targeting
  const totalUniqueContacts = useMemo(() => {
    const seen = new Set<string>();
    contacts.forEach((c) => {
      const clean = c.phone.replace(/[^0-9]/g, '');
      if (clean) seen.add(clean);
    });
    return seen.size;
  }, [contacts]);

  const targetedUniqueContacts = useMemo(() => {
    if (audienceMode !== 'group') return 0;
    if (groupSelectMode === 'dropdown' && !targetGroupId) return 0;
    let targetList: Contact[] = [];
    if (groupSelectMode === 'multiselect') {
      targetList = contacts.filter((c) => selectedGroupIds.includes(c.groupId));
    } else {
      if (targetGroupId === 'all') {
        targetList = contacts;
      } else {
        targetList = contacts.filter((c) => c.groupId === targetGroupId);
      }
    }
    const seen = new Set<string>();
    targetList.forEach((c) => {
      const clean = c.phone.replace(/[^0-9]/g, '');
      if (clean) seen.add(clean);
    });
    return seen.size;
  }, [audienceMode, groupSelectMode, selectedGroupIds, targetGroupId, contacts]);

  // Submit Template to Meta or Save
  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tmplName.trim()) return;
    const cleanName = tmplName.toLowerCase().replace(/[^a-z0-9_]/g, '_');

    // Build components
    const components: TemplateComponent[] = [];

    if (headerType === 'TEXT' && headerText) {
      components.push({
        type: 'HEADER',
        format: 'TEXT',
        text: headerText,
        example: {
          header_text: [sampleVars['1'] || 'Valued Client'],
        },
      });
    } else if (headerType === 'IMAGE') {
      components.push({
        type: 'HEADER',
        format: 'IMAGE',
        example: {
          header_handle: [headerImageUrl.trim() || 'https://a5automation.com/wp-content/uploads/2026/04/A5A-Automation-Industrial-Training-logo.png'],
        },
      });
    } else if (headerType === 'VIDEO' && headerVideoUrl.trim()) {
      components.push({
        type: 'HEADER',
        format: 'VIDEO',
        example: {
          header_handle: [headerVideoUrl.trim()],
        },
      });
    }

    // Body example
    const bodySampleArray = detectedVariables.map((v) => sampleVars[v] || `Sample_${v}`);
    components.push({
      type: 'BODY',
      text: bodyText,
      example: {
        body_text: [bodySampleArray],
      },
    });

    if (footerText) {
      components.push({
        type: 'FOOTER',
        text: footerText,
      });
    }

    const buttons: any[] = templateButtons
      .filter((b) => b.text.trim())
      .map((b) => {
        if (b.type === 'URL') {
          return {
            type: 'URL',
            text: b.text.trim(),
            url: b.url?.trim() || 'https://a5ameta.com',
          };
        }
        if (b.type === 'PHONE_NUMBER') {
          return {
            type: 'PHONE_NUMBER',
            text: b.text.trim(),
            phone_number: b.phoneNumber?.trim() || '+919876543210',
          };
        }
        return {
          type: 'QUICK_REPLY',
          text: b.text.trim(),
        };
      });

    if (buttons.length > 0) {
      components.push({
        type: 'BUTTONS',
        buttons,
      });
    }

    const newTemplate: WhatsAppTemplate = {
      id: `tmpl-${Date.now()}`,
      name: cleanName,
      category: tmplCategory,
      language: tmplLanguage,
      status: (creds.wabaId && creds.accessToken) ? 'PENDING' : 'DRAFT',
      sampleVariables: {
        ...sampleVars,
        ...(headerType === 'VIDEO' && headerVideoUrl.trim() ? { _headerMediaUrl: headerVideoUrl.trim() } : {}),
      },
      components,
      createdAt: new Date().toISOString(),
    };

    if (creds.wabaId && creds.accessToken) {
      try {
        setTemplateStatusToast('Submitting template payload to Meta Graph API...');
        await submitTemplateToMeta(creds, {
          name: cleanName,
          category: tmplCategory,
          language: tmplLanguage,
          components,
        });
        newTemplate.status = 'PENDING';
        setTemplateStatusToast('✅ Submitted to Meta Cloud API! Status is now PENDING review.');
      } catch (err: any) {
        newTemplate.status = 'DRAFT';
        newTemplate.rejectionReason = err.message;
        setTemplateStatusToast(`⚠️ Saved as Draft. Meta returned: ${err.message}`);
      }
    } else {
      newTemplate.status = 'DRAFT';
      setTemplateStatusToast('📝 Template saved as Local Draft (Meta Disconnected). Connect Meta API to submit for official WhatsApp approval.');
    }

    const updatedTemplates = [newTemplate, ...templates.filter(t => t.id !== newTemplate.id && t.name !== newTemplate.name)];
    setTemplates(updatedTemplates);
    saveStoredTemplates(updatedTemplates);
    dbUpsertTemplate(newTemplate);
    setTmplName('');
    setTimeout(() => setTemplateStatusToast(''), 4500);
  };

  // Delete Template
  const handleDeleteTemplate = async (templateId: string, templateName: string) => {
    if (!confirm(`Are you sure you want to delete template "${templateName}"?`)) return;

    const nextTemplates = templates.filter((t) => t.id !== templateId);
    setTemplates(nextTemplates);
    saveStoredTemplates(nextTemplates);
    await dbDeleteTemplate(templateId);

    setTemplateStatusToast(`🗑️ Template "${templateName}" deleted.`);
    setTimeout(() => setTemplateStatusToast(''), 3000);
  };

  // Load Template into Editor
  const handleLoadTemplate = (t: WhatsAppTemplate) => {
    setTmplName(t.name);
    setTmplCategory(t.category);
    setTmplLanguage(t.language);

    // Extract Header
    const headerComp = t.components?.find((c) => c.type === 'HEADER');
    if (headerComp) {
      if (headerComp.format === 'IMAGE') {
        setHeaderType('IMAGE');
        const imgUrl = headerComp.example?.header_handle?.[0];
        if (imgUrl) setHeaderImageUrl(imgUrl);
      } else if (headerComp.format === 'VIDEO') {
        setHeaderType('VIDEO');
        const vidUrl = t.sampleVariables?._headerMediaUrl || headerComp.example?.header_handle?.[0] || '';
        setHeaderVideoUrl(vidUrl);
      } else {
        setHeaderType('TEXT');
        setHeaderText(headerComp.text || '');
      }
    } else {
      setHeaderType('NONE');
    }

    // Extract Body
    const bodyComp = t.components?.find((c) => c.type === 'BODY');
    if (bodyComp?.text) setBodyText(bodyComp.text);

    // Extract Footer
    const footerComp = t.components?.find((c) => c.type === 'FOOTER');
    setFooterText(footerComp?.text || '');

    // Extract Buttons
    const btnComp = t.components?.find((c) => c.type === 'BUTTONS');
    if (btnComp?.buttons && btnComp.buttons.length > 0) {
      setTemplateButtons(
        btnComp.buttons.map((b, i) => ({
          id: `btn-${Date.now()}-${i}`,
          type: b.type,
          text: b.text,
          url: b.url,
          phoneNumber: b.phone_number,
        }))
      );
    }

    if (t.sampleVariables) {
      setSampleVars(t.sampleVariables);
    }

    setTemplateStatusToast(`Loaded "${t.name}" into builder. Check phone preview on the right!`);
    window.scrollTo({ top: 120, behavior: 'smooth' });
    setTimeout(() => setTemplateStatusToast(''), 3500);
  };

  // Sync Live Templates from Meta
  const [syncingMetaTemplates, setSyncingMetaTemplates] = useState(false);
  const handleSyncMetaTemplates = async () => {
    if (!creds.wabaId || !creds.accessToken) {
      alert('Please connect your Meta WABA ID and Access Token in the Meta API tab first.');
      return;
    }

    setSyncingMetaTemplates(true);
    try {
      const metaTmpls = await fetchTemplatesFromMeta(creds);
      if (Array.isArray(metaTmpls)) {
        const syncedList: WhatsAppTemplate[] = metaTmpls.map((mt: any) => {
          const existing = templates.find((t) => t.id === mt.id || t.name === mt.name);
          return {
            id: mt.id || `tmpl-${mt.name}`,
            name: mt.name,
            category: mt.category || 'UTILITY',
            language: mt.language || 'en_US',
            status: mt.status || 'APPROVED',
            rejectionReason: mt.rejected_reason || undefined,
            components: mt.components || [],
            sampleVariables: existing?.sampleVariables || {},
            createdAt: existing?.createdAt || new Date().toISOString(),
          };
        });

        setTemplates(syncedList);
        saveStoredTemplates(syncedList);
        for (const st of syncedList) {
          await dbUpsertTemplate(st);
          // Automatically pre-cache header image/video so broadcasts never experience media 404s
          const hasMediaHeader = st.components?.some(
            (c) => c.type === 'HEADER' && (c.format === 'IMAGE' || c.format === 'VIDEO')
          );
          if (hasMediaHeader && st.id) {
            fetch(`/api/media?id=tmpl_media_${st.id}`).catch(() => {});
          }
        }
        alert(`✅ Successfully synced ${syncedList.length} template(s) directly from Meta WhatsApp!`);
      }
    } catch (err: any) {
      alert('Meta Sync failed: ' + (err.message || 'Unknown error'));
    } finally {
      setSyncingMetaTemplates(false);
    }
  };

  // Launch New Campaign Broadcast
  const handleLaunchCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCampName.trim()) {
      setCampFeedback('⚠️ Please enter a Campaign Name before launching.');
      return;
    }
    if (!selectedTemplateId) {
      setCampFeedback('⚠️ Please select a Meta Approved Template before launching.');
      return;
    }
    const template = templates.find((t) => t.id === selectedTemplateId);
    if (!template) {
      setCampFeedback('⚠️ The selected Meta template was not found. Please choose an approved template.');
      return;
    }
    if (audienceMode === 'group' && groupSelectMode === 'dropdown' && !targetGroupId) {
      setCampFeedback('⚠️ Please select a Target Contact Group before launching.');
      return;
    }

    setLaunchingCamp(true);
    setCampFeedback('');

    let recipients: CampaignRecipient[] = [];

    if (audienceMode === 'group') {
      let candidateContacts: Contact[] = [];
      if (groupSelectMode === 'multiselect') {
        if (selectedGroupIds.length === 0) {
          setCampFeedback('Please select at least one contact group.');
          setLaunchingCamp(false);
          return;
        }
        candidateContacts = contacts.filter((c) => selectedGroupIds.includes(c.groupId));
      } else {
        if (targetGroupId === 'all') {
          candidateContacts = contacts;
        } else {
          candidateContacts = contacts.filter((c) => c.groupId === targetGroupId);
        }
      }

      // Deduplicate contacts by clean phone number
      const seenPhones = new Set<string>();
      const groupContacts: Contact[] = [];
      for (const c of candidateContacts) {
        const clean = c.phone.replace(/[^0-9]/g, '');
        if (clean && !seenPhones.has(clean)) {
          seenPhones.add(clean);
          groupContacts.push(c);
        }
      }

      if (groupContacts.length === 0) {
        setCampFeedback('Selected contact group(s) have 0 contacts. Please select groups with contacts.');
        setLaunchingCamp(false);
        return;
      }
      recipients = groupContacts.map((c, idx) => ({
        id: `rec-${Date.now()}-${idx}`,
        phone: c.phone,
        name: c.name,
        variables: { '1': c.name },
        status: 'sent',
        sentAt: new Date().toISOString(),
      }));
    } else {
      const lines = contactListInput.split('\n').filter((l) => l.trim().length > 0);
      recipients = lines.map((line, idx) => {
        const parts = line.split(',').map((p) => p.trim());
        const phone = parts[0];
        const name = parts[1] || `Customer ${idx + 1}`;
        return {
          id: `rec-${Date.now()}-${idx}`,
          phone,
          name,
          variables: { '1': name },
          status: 'sent',
          sentAt: new Date().toISOString(),
        };
      });
    }

    const totalCount = recipients.length;
    let sentCount = 0;
    let deliveredCount = 0;
    let failedCount = 0;

    // If Meta creds are active, broadcast to real numbers
    if (creds.phoneNumberId && creds.accessToken && template) {
      // Persist any custom header media URL/ID supplied in the launcher so Resend Hub reuses it too
      if (campHeaderMediaUrl.trim() || campHeaderMediaId.trim()) {
        const updatedTmpl: WhatsAppTemplate = {
          ...template,
          sampleVariables: {
            ...(template.sampleVariables || {}),
            ...(campHeaderMediaId.trim() ? { _headerMediaId: campHeaderMediaId.trim() } : {}),
            ...(campHeaderMediaUrl.trim() ? { _headerMediaUrl: campHeaderMediaUrl.trim(), _headerMediaId: '' } : {}),
            ...(campMediaFileName ? { _headerMediaName: campMediaFileName } : {}),
          },
        };
        const updatedTmpls = templates.map((t) => (t.id === template.id ? updatedTmpl : t));
        setTemplates(updatedTmpls);
        saveStoredTemplates(updatedTmpls);
        dbUpsertTemplate(updatedTmpl);
      }

      const { headerImageUrl: resolvedImgUrl, headerMedia: resolvedHeaderMedia } = resolveTemplateHeaderMedia(
        template,
        campHeaderMediaUrl,
        campHeaderMediaId
      );

      // Pre-warm /api/media cache once before recipient #1 so Meta doesn't time out fetching on cold cache
      await warmMediaCacheIfNeeded(resolvedHeaderMedia?.link || resolvedImgUrl);

      for (let i = 0; i < recipients.length; i++) {
        const r = recipients[i];
        setBroadcastProgress({
          current: i + 1,
          total: recipients.length,
          percent: Math.round(((i + 1) / recipients.length) * 100),
          currentContact: `${r.name} (${r.phone})`,
        });

        try {
          // Detect if template actually expects body parameters (e.g. {{1}}, {{2}}).
          // If the template has NO variables, passing parameters causes Meta Error #132000!
          const bodyComp = template.components?.find((c) => c.type === 'BODY');
          const varMatches = (bodyComp?.text || '').match(/\{\{\d+\}\}/g) || [];
          const varCount = varMatches.length;
          let paramsToSend: string[] = [];
          if (varCount > 0) {
            paramsToSend = [r.name];
            for (let v = 1; v < varCount; v++) {
              paramsToSend.push(r.variables?.[String(v + 1)] || r.name);
            }
          }

          const res = await sendWhatsAppTemplateMessage(
            creds,
            r.phone,
            template.name,
            template.language || 'en',
            paramsToSend,
            resolvedImgUrl,
            resolvedHeaderMedia
          );
          if (res.success) {
            r.status = 'sent';
            r.sentAt = new Date().toISOString();
            sentCount++;
          } else {
            r.status = 'failed';
            r.error = res.error;
            r.errorCode = String(res.code || '');
            failedCount++;
          }
        } catch (e: any) {
          r.status = 'failed';
          r.error = e.message;
          failedCount++;
        }

        // Pacing delay (250ms per contact to smoothly stay well within Meta limits and avoid socket exhaustion)
        if (i < recipients.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 250));
        }
      }
      setBroadcastProgress(null);
    } else {
      // Offline fallback
      sentCount = totalCount;
      deliveredCount = totalCount;
    }

    const newCampaign: Campaign = {
      id: `camp-${Date.now()}`,
      name: newCampName.trim(),
      templateId: template?.id || 'tmpl-custom',
      templateName: template?.name || 'Custom Broadcast',
      createdAt: new Date().toISOString(),
      status: failedCount === totalCount ? 'failed' : 'sent',
      totalCount,
      sentCount,
      deliveredCount: 0,
      readCount: 0,
      leadsCount: 0,
      failedCount,
      recipients,
    };

    const updated = [newCampaign, ...campaigns];
    setCampaigns(updated);
    saveStoredCampaigns(updated);
    dbUpsertCampaign(newCampaign);

    if (failedCount > 0) {
      setCampFeedback(`⚠️ Campaign dispatched with ${failedCount} errors. ${sentCount} messages accepted by Meta.`);
    } else {
      setCampFeedback(`🚀 Campaign "${newCampaign.name}" launched! ${sentCount} messages dispatched. Tracking delivery and leads in real-time below.`);
    }

    setLaunchingCamp(false);
    setNewCampName('');
    setActiveTab('history');
    setTimeout(() => setCampFeedback(''), 7000);
  };

  // Delete Campaign
  const handleDeleteCampaign = async (campaignId: string, campaignName: string) => {
    if (!confirm(`Are you sure you want to delete campaign "${campaignName}"?`)) return;

    const nextCampaigns = campaigns.filter((c) => c.id !== campaignId);
    setCampaigns(nextCampaigns);
    saveStoredCampaigns(nextCampaigns);
    await dbDeleteCampaign(campaignId);

    setCampFeedback(`🗑️ Campaign "${campaignName}" deleted.`);
    setTimeout(() => setCampFeedback(''), 3000);
  };

  // Resend to Failed (Real Meta Cloud API retry with pacing & Supabase sync)
  const handleResendToFailed = async (campaignId: string) => {
    const camp = campaigns.find((c) => c.id === campaignId);
    if (!camp) return;

    const failedRecipients = camp.recipients.filter((r) => r.status === 'failed');
    if (failedRecipients.length === 0) {
      setResendSuccess('No failed contacts to resend to.');
      return;
    }

    setResending(true);
    setResendSuccess('');

    let recoveredCount = 0;
    const template = templates.find((t) => t.id === camp.templateId || t.name === camp.templateName);
    const { headerImageUrl: resolvedImgUrl, headerMedia: resolvedHeaderMedia } = resolveTemplateHeaderMedia(template);

    await warmMediaCacheIfNeeded(resolvedHeaderMedia?.link || resolvedImgUrl);

    const bodyComp = template?.components?.find((c) => c.type === 'BODY');
    const varMatches = (bodyComp?.text || '').match(/\{\{\d+\}\}/g) || [];
    const varCount = varMatches.length;

    const updatedRecipients = [...camp.recipients];

    for (let i = 0; i < failedRecipients.length; i++) {
      const targetR = failedRecipients[i];
      const rIdx = updatedRecipients.findIndex((r) => r.phone === targetR.phone);

      setBroadcastProgress({
        current: i + 1,
        total: failedRecipients.length,
        percent: Math.round(((i + 1) / failedRecipients.length) * 100),
        currentContact: `${targetR.name} (${targetR.phone})`,
      });

      let paramsToSend: string[] = [];
      if (varCount > 0) {
        paramsToSend = [targetR.name];
        for (let v = 1; v < varCount; v++) {
          paramsToSend.push(targetR.variables?.[String(v + 1)] || targetR.name);
        }
      }

      try {
        const res = await sendWhatsAppTemplateMessage(
          creds,
          targetR.phone,
          template?.name || camp.templateName,
          template?.language || 'en',
          paramsToSend,
          resolvedImgUrl,
          resolvedHeaderMedia
        );

        if (res.success) {
          recoveredCount++;
          if (rIdx !== -1) {
            updatedRecipients[rIdx] = {
              ...updatedRecipients[rIdx],
              status: 'sent',
              sentAt: new Date().toISOString(),
              error: undefined,
              errorCode: undefined,
            };
          }
        } else {
          if (rIdx !== -1) {
            updatedRecipients[rIdx] = {
              ...updatedRecipients[rIdx],
              status: 'failed',
              error: res.error,
              errorCode: String(res.code || ''),
            };
          }
        }
      } catch (err: any) {
        if (rIdx !== -1) {
          updatedRecipients[rIdx] = {
            ...updatedRecipients[rIdx],
            status: 'failed',
            error: err.message,
          };
        }
      }

      if (i < failedRecipients.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }

    setBroadcastProgress(null);

    const newFailedCount = updatedRecipients.filter((r) => r.status === 'failed').length;
    const newSentCount = updatedRecipients.filter((r) => r.status === 'sent' || r.status === 'delivered' || r.status === 'read').length;

    const updatedCampaign: Campaign = {
      ...camp,
      sentCount: newSentCount,
      failedCount: newFailedCount,
      recipients: updatedRecipients,
      status: newFailedCount === camp.totalCount ? 'failed' : 'sent',
    };

    const nextCampaigns = campaigns.map((c) => (c.id === campaignId ? updatedCampaign : c));
    setCampaigns(nextCampaigns);
    saveStoredCampaigns(nextCampaigns);
    await dbUpsertCampaign(updatedCampaign);

    if (breakdownCampaign?.id === campaignId) {
      setBreakdownCampaign(updatedCampaign);
    }

    setResending(false);
    setResendSuccess(`✅ Resend completed: ${recoveredCount} of ${failedRecipients.length} successfully delivered to Meta!`);
    setTimeout(() => setResendSuccess(''), 5000);
  };

  // Smartphone preview message text
  const previewBody = React.useMemo(() => {
    let text = bodyText || 'Message body preview...';
    detectedVariables.forEach((v) => {
      const val = sampleVars[v] || `[Variable {{${v}}}]`;
      text = text.replace(new RegExp(`\\{\\{${v}\\}\\}`, 'g'), val);
    });
    return text;
  }, [bodyText, detectedVariables, sampleVars]);

  const previewHeader = React.useMemo(() => {
    if (headerType !== 'TEXT') return '';
    let text = headerText;
    detectedVariables.forEach((v) => {
      const val = sampleVars[v] || `[${v}]`;
      text = text.replace(new RegExp(`\\{\\{${v}\\}\\}`, 'g'), val);
    });
    return text;
  }, [headerText, headerType, detectedVariables, sampleVars]);

  if (loading) {
    return <div style={{ minHeight: '100vh', background: 'var(--bg-primary)' }} />;
  }

  if (!isAuthenticated) {
    return (
      <LoginGate
        portal="developer"
        onSuccess={() => {
          setIsAuthenticated(true);
          setLoading(true);
          fetchAllDeveloperData();
        }}
      />
    );
  }

  return (
    <div style={{ minHeight: '100vh', paddingBottom: '60px' }}>
      <Navbar
        portal="developer"
        onOpenChangePassword={() => setIsChangePassOpen(true)}
        onLogout={() => {
          logoutPortal('developer');
          setIsAuthenticated(false);
        }}
      />

      <main className="container" style={{ marginTop: '24px' }}>
        {/* Top Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h1 style={{ fontSize: '1.75rem', fontWeight: '800', color: 'var(--text-main)', letterSpacing: '-0.02em' }}>
                Meta Campaign & Developer HQ
              </h1>
              <span className="badge badge-green">
                <Sparkles size={12} /> Meta Cloud API v21.0
              </span>
            </div>
            <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: '4px' }}>
              Manage audience contact groups, build Meta-approved templates with samples, and broadcast WhatsApp campaigns.
            </p>
          </div>

          <div className="tabs-nav">
            <button
              onClick={() => setActiveTab('campaigns')}
              className={`tab-btn ${activeTab === 'campaigns' ? 'active' : ''}`}
            >
              <Send size={16} />
              <span>Broadcast Engine</span>
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`tab-btn ${activeTab === 'history' ? 'active' : ''}`}
            >
              <Clock size={16} />
              <span>Broadcast History ({campaigns.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('contacts')}
              className={`tab-btn ${activeTab === 'contacts' ? 'active' : ''}`}
            >
              <Users size={16} />
              <span>Contact Groups ({contacts.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('templates')}
              className={`tab-btn ${activeTab === 'templates' ? 'active' : ''}`}
            >
              <FileText size={16} />
              <span>Template Studio ({templates.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('resend')}
              className={`tab-btn ${activeTab === 'resend' ? 'active' : ''}`}
            >
              <RotateCcw size={16} />
              <span>Resend Hub</span>
            </button>
            <button
              onClick={() => setActiveTab('credentials')}
              className={`tab-btn ${activeTab === 'credentials' ? 'active' : ''}`}
            >
              <Key size={16} />
              <span>Meta API</span>
            </button>
          </div>
        </div>

        {/* TAB 1: CAMPAIGNS & BROADCAST DISPATCHER */}
        {activeTab === 'campaigns' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
            {campFeedback && (
              <div style={{ padding: '14px 18px', background: 'var(--wa-light)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 'var(--radius-md)', color: 'var(--wa-green-dark)', fontSize: '0.9rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <CheckCircle2 size={18} />
                  <span>{campFeedback}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className="btn btn-sm btn-primary"
                  style={{ fontSize: '0.78rem', padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <Clock size={14} />
                  <span>View in Broadcast History &rarr;</span>
                </button>
              </div>
            )}

            {/* Create & Launch Campaign Form */}
            <div className="glass-panel" style={{ padding: '24px 28px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: 'var(--wa-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--wa-green-dark)' }}>
                  <Send size={20} />
                </div>
                <div>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: '800', color: 'var(--text-main)' }}>
                    Launch New WhatsApp Campaign Broadcast
                  </h2>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Send broadcasts to a saved Contact Group or custom audience with delivery tracking and instant lead capture.
                  </p>
                </div>
              </div>

              <div style={{
                marginBottom: '20px',
                padding: '14px 18px',
                borderRadius: '10px',
                background: 'rgba(239, 246, 255, 0.9)',
                border: '1px solid rgba(59, 130, 246, 0.3)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '12px',
                fontSize: '0.84rem',
                color: '#1e3a8a'
              }}>
                <Info size={18} style={{ flexShrink: 0, marginTop: '2px', color: '#2563eb' }} />
                <div>
                  <strong style={{ color: '#1e40af' }}>Meta WhatsApp Cloud API Broadcast Notice:</strong>
                  <div style={{ marginTop: '4px', lineHeight: '1.45' }}>
                    1. Outbound broadcasts are dispatched directly through Meta&apos;s Cloud API. Meta requires your payment method / prepaid balance to be added in <strong>Messaging accounts</strong> (not &ldquo;Ad accounts&rdquo;) under <a href="https://business.facebook.com/latest/billing_hub/accounts" target="_blank" rel="noreferrer" style={{ textDecoration: 'underline', fontWeight: 700, color: '#1d4ed8' }}>Meta Business Suite &gt; Billing &amp; Payments &gt; Messaging Accounts</a>.<br />
                    2. Once WhatsApp delivers the message to the recipient phone, delivery receipts and recipient button clicks (&ldquo;I am Interested&rdquo;) stream automatically to this table and the <a href="/" style={{ textDecoration: 'underline', fontWeight: 700, color: '#1d4ed8' }}>Leads CRM</a> in real-time.
                  </div>
                </div>
              </div>

              <form onSubmit={handleLaunchCampaign}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                  <div className="form-group">
                    <label className="form-label">Campaign Name</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Festive Special Launch, VIP Customer Invitation"
                      value={newCampName}
                      onChange={(e) => setNewCampName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">
                      <span>Select Meta Template</span>
                      <span style={{ color: '#ef4444', marginLeft: '4px' }}>*</span>
                    </label>
                    <select
                      className="form-select"
                      value={selectedTemplateId}
                      onChange={(e) => handleSelectCampaignTemplate(e.target.value)}
                      style={{
                        borderColor: !selectedTemplateId ? '#f59e0b' : '#10b981',
                        backgroundColor: !selectedTemplateId ? '#fffbeb' : '#ffffff',
                      }}
                      required
                    >
                      <option value="">-- ⚠️ Choose Meta Approved Template (Required) --</option>
                      {templates.length === 0 ? (
                        <option value="" disabled>No templates created yet (build one in Template Studio)</option>
                      ) : (
                        templates.map((t) => {
                          const statusBadge =
                            t.status === 'APPROVED' ? '✓ Meta Approved' :
                            t.status === 'PENDING' ? '⏳ Pending Meta Review' :
                            t.status === 'REJECTED' ? '❌ Rejected by Meta' :
                            '📝 Local Draft (Meta Disconnected)';
                          return (
                            <option key={t.id} value={t.id}>
                              {t.name} ({t.category}) • [{statusBadge}]
                            </option>
                          );
                        })
                      )}
                    </select>

                    {/* Dynamic Status Banner */}
                    {!selectedTemplateId ? (
                      <div style={{
                        marginTop: '8px',
                        padding: '8px 12px',
                        borderRadius: '8px',
                        background: '#fef3c7',
                        border: '1px solid #fde68a',
                        color: '#92400e',
                        fontSize: '0.78rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        fontWeight: 600
                      }}>
                        <AlertCircle size={15} style={{ flexShrink: 0, color: '#d97706' }} />
                        <span>⚠️ No template selected! Please manually choose an approved Meta template before launching.</span>
                      </div>
                    ) : (
                      (() => {
                        const sel = templates.find((t) => t.id === selectedTemplateId);
                        if (!sel) return null;
                        return (
                          <div style={{ marginTop: '8px' }}>
                            <div style={{
                              padding: '8px 12px',
                              borderRadius: '8px',
                              background: '#ecfdf5',
                              border: '1px solid #a7f3d0',
                              color: '#065f46',
                              fontSize: '0.8rem',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px',
                              fontWeight: 700
                            }}>
                              <CheckCircle2 size={16} style={{ flexShrink: 0, color: '#10b981' }} />
                              <span>✅ You are choosing template: <strong>{sel.name}</strong> ({sel.category} • {sel.status === 'APPROVED' ? '✓ Meta Approved' : sel.status})</span>
                            </div>
                            {sel.status !== 'APPROVED' && (
                              <div style={{ fontSize: '0.74rem', color: '#b45309', background: '#fffbeb', padding: '6px 10px', borderRadius: '6px', marginTop: '6px', border: '1px solid #fde68a' }}>
                                ℹ️ Note: <strong>{sel.name}</strong> is currently a <strong>{sel.status === 'DRAFT' ? 'Local Draft' : 'Pending Meta Review'}</strong>. Real WhatsApp broadcasts will deliver live once approved by Meta.
                              </div>
                            )}
                            {(() => {
                              const mediaHdr = sel.components?.find(
                                (c) => c.type === 'HEADER' && (c.format === 'VIDEO' || c.format === 'DOCUMENT')
                              );
                              if (!mediaHdr) return null;
                              const isVideo = mediaHdr.format === 'VIDEO';
                              return (
                                <div style={{
                                  marginTop: '10px',
                                  padding: '12px 14px',
                                  borderRadius: '10px',
                                  background: '#eff6ff',
                                  border: '1px solid #bfdbfe',
                                  fontSize: '0.78rem',
                                  color: '#1e3a8a',
                                }}>
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700 }}>
                                      <VideoIcon size={15} color="#2563eb" />
                                      <span>{isVideo ? 'Video Header Attachment (Required by Meta)' : 'Document Header Attachment (Required by Meta)'}</span>
                                    </div>
                                    {campHeaderMediaId && (
                                      <span style={{ background: '#dcfce7', color: '#166534', padding: '2px 8px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700 }}>
                                        ✓ Uploaded to Meta ({campMediaFileName || `ID: ${campHeaderMediaId}`})
                                      </span>
                                    )}
                                  </div>

                                  <input
                                    type="file"
                                    ref={campMediaInputRef}
                                    accept={isVideo ? 'video/mp4,video/3gpp' : 'application/pdf'}
                                    onChange={handleCampaignVideoUpload}
                                    style={{ display: 'none' }}
                                  />

                                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                                    <button
                                      type="button"
                                      onClick={() => campMediaInputRef.current?.click()}
                                      disabled={uploadingCampMedia}
                                      className="btn btn-sm btn-primary"
                                      style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', whiteSpace: 'nowrap' }}
                                    >
                                      <Upload size={13} />
                                      <span>{uploadingCampMedia ? 'Uploading to Meta...' : isVideo ? 'Upload MP4 to Meta (≤16MB)' : 'Upload PDF to Meta'}</span>
                                    </button>
                                    <input
                                      type="url"
                                      className="form-input"
                                      placeholder={isVideo ? 'Or paste public MP4 URL (https://.../video.mp4)' : 'Or paste public PDF URL'}
                                      value={campHeaderMediaUrl}
                                      onChange={(e) => {
                                        setCampHeaderMediaUrl(e.target.value);
                                        if (e.target.value.trim()) setCampHeaderMediaId('');
                                      }}
                                      style={{ flex: 1, minWidth: '220px', padding: '6px 10px', fontSize: '0.78rem' }}
                                    />
                                    {(campHeaderMediaId || campHeaderMediaUrl) && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setCampHeaderMediaId('');
                                          setCampHeaderMediaUrl('');
                                          setCampMediaFileName('');
                                        }}
                                        className="btn btn-secondary btn-sm"
                                        title="Clear custom media"
                                        style={{ padding: '6px 8px' }}
                                      >
                                        <X size={13} />
                                      </button>
                                    )}
                                  </div>

                                  <div style={{ fontSize: '0.72rem', color: '#3b82f6', marginTop: '6px', lineHeight: '1.4' }}>
                                    {campHeaderMediaId
                                      ? '✅ Using Meta-hosted Media ID — fastest & most reliable delivery (no external URL fetch needed).'
                                      : campHeaderMediaUrl
                                      ? '🔗 Using custom public media URL for this broadcast (must be MP4 H.264/AAC ≤ 16MB).'
                                      : '⚠️ Meta Cloud API strictly requires videos to be MP4 (H.264/AAC) under 16 MB. If your template sample video is >16 MB or fails with #131053, compress it under 16 MB and click "Upload MP4 to Meta (≤16MB)" above.'}
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        );
                      })()
                    )}
                  </div>
                </div>

                {/* Audience Selection Toggle */}
                <div style={{ marginBottom: '16px' }}>
                  <label className="form-label">Target Audience Source</label>
                  <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                    <button
                      type="button"
                      onClick={() => setAudienceMode('group')}
                      className={`btn btn-sm ${audienceMode === 'group' ? 'btn-primary' : 'btn-secondary'}`}
                    >
                      <Users size={15} />
                      <span>Use Saved Contact Group ({groups.length} groups)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAudienceMode('custom')}
                      className={`btn btn-sm ${audienceMode === 'custom' ? 'btn-primary' : 'btn-secondary'}`}
                    >
                      <Upload size={15} />
                      <span>Paste Custom Phone Numbers</span>
                    </button>
                  </div>
                </div>

                {audienceMode === 'group' ? (
                  <div className="form-group" style={{ padding: '18px 20px', background: '#f8fafc', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                      <label className="form-label" style={{ margin: 0, fontWeight: 700, fontSize: '0.92rem' }}>
                        Select Target Contact Group(s)
                      </label>

                      {/* Mode Switcher: Dropdown vs Multi-Select Checkboxes */}
                      <div style={{ display: 'inline-flex', background: '#e2e8f0', padding: '3px', borderRadius: '10px', gap: '4px' }}>
                        <button
                          type="button"
                          onClick={() => setGroupSelectMode('dropdown')}
                          style={{
                            padding: '4px 12px',
                            border: 'none',
                            borderRadius: '8px',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            background: groupSelectMode === 'dropdown' ? '#ffffff' : 'transparent',
                            color: groupSelectMode === 'dropdown' ? 'var(--text-main)' : 'var(--text-muted)',
                            boxShadow: groupSelectMode === 'dropdown' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          Dropdown View
                        </button>
                        <button
                          type="button"
                          onClick={() => setGroupSelectMode('multiselect')}
                          style={{
                            padding: '4px 12px',
                            border: 'none',
                            borderRadius: '8px',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            background: groupSelectMode === 'multiselect' ? 'var(--wa-green-dark)' : 'transparent',
                            color: groupSelectMode === 'multiselect' ? '#ffffff' : 'var(--text-muted)',
                            boxShadow: groupSelectMode === 'multiselect' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          ☑️ Multi-Select Checkboxes
                        </button>
                      </div>
                    </div>

                    {groups.length === 0 ? (
                      <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                        No contact groups created yet. Switch to the <strong>Contact Groups</strong> tab to create groups and import contacts!
                      </div>
                    ) : groupSelectMode === 'dropdown' ? (
                      <div>
                        <select
                          className="form-select"
                          value={targetGroupId}
                          onChange={(e) => setTargetGroupId(e.target.value)}
                          style={{
                            fontWeight: 600,
                            height: '44px',
                            borderColor: !targetGroupId ? '#f59e0b' : '#10b981',
                            backgroundColor: !targetGroupId ? '#fffbeb' : '#ffffff',
                          }}
                        >
                          <option value="">-- ⚠️ Choose Target Contact Group (Required) --</option>
                          <option value="all" style={{ fontWeight: 800, color: 'var(--wa-green-dark)' }}>
                            🌟 All Contact Groups (Select All • {totalUniqueContacts} unique contacts)
                          </option>
                          <optgroup label="Individual Contact Groups">
                            {groups.map((g) => {
                              const cnt = contacts.filter((c) => c.groupId === g.id).length;
                              return (
                                <option key={g.id} value={g.id}>
                                  {g.name} ({cnt} contacts)
                                </option>
                              );
                            })}
                          </optgroup>
                        </select>

                        {/* Dynamic Status Banner */}
                        {!targetGroupId ? (
                          <div style={{
                            marginTop: '8px',
                            padding: '8px 12px',
                            borderRadius: '8px',
                            background: '#fef3c7',
                            border: '1px solid #fde68a',
                            color: '#92400e',
                            fontSize: '0.78rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            fontWeight: 600
                          }}>
                            <AlertCircle size={15} style={{ flexShrink: 0, color: '#d97706' }} />
                            <span>⚠️ No audience group selected! Please choose which group to broadcast to.</span>
                          </div>
                        ) : (
                          <div style={{
                            marginTop: '8px',
                            padding: '8px 12px',
                            borderRadius: '8px',
                            background: '#ecfdf5',
                            border: '1px solid #a7f3d0',
                            color: '#065f46',
                            fontSize: '0.8rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            fontWeight: 700
                          }}>
                            <CheckCircle2 size={16} style={{ flexShrink: 0, color: '#10b981' }} />
                            <span>
                              ✅ You are choosing audience: <strong>{targetGroupId === 'all' ? 'All Contact Groups' : groups.find((g) => g.id === targetGroupId)?.name}</strong> ({targetedUniqueContacts} unique recipients)
                            </span>
                          </div>
                        )}

                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '10px', fontSize: '0.8rem', color: 'var(--text-muted)', flexWrap: 'wrap', gap: '8px' }}>
                          <span>
                            Targeting: <strong style={{ color: 'var(--wa-green-dark)' }}>{targetedUniqueContacts} unique recipients</strong>
                            {targetGroupId === 'all' ? ` across all ${groups.length} groups (duplicates auto-filtered)` : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() => setGroupSelectMode('multiselect')}
                            style={{ background: 'transparent', border: 'none', color: '#0284c7', cursor: 'pointer', fontWeight: 600, fontSize: '0.78rem' }}
                          >
                            + Select Multiple Specific Groups
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div>
                        {/* Multi-Select Action Bar */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                          <div style={{ display: 'flex', gap: '8px' }}>
                            <button
                              type="button"
                              onClick={() => setSelectedGroupIds(groups.map((g) => g.id))}
                              className="btn btn-secondary btn-sm"
                              style={{ fontSize: '0.76rem', padding: '4px 10px' }}
                            >
                              ✓ Select All ({groups.length} Groups)
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedGroupIds([])}
                              className="btn btn-secondary btn-sm"
                              style={{ fontSize: '0.76rem', padding: '4px 10px' }}
                            >
                              Clear Selection
                            </button>
                          </div>
                          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--wa-green-dark)' }}>
                            {selectedGroupIds.length} of {groups.length} groups selected • {targetedUniqueContacts} unique recipients
                          </span>
                        </div>

                        {/* Checkbox Cards Grid */}
                        <div style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
                          gap: '10px',
                          maxHeight: '220px',
                          overflowY: 'auto',
                          padding: '4px'
                        }}>
                          {groups.map((g) => {
                            const isChecked = selectedGroupIds.includes(g.id);
                            const cnt = contacts.filter((c) => c.groupId === g.id).length;
                            return (
                              <label
                                key={g.id}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  padding: '10px 12px',
                                  borderRadius: '10px',
                                  border: isChecked ? '1.5px solid var(--wa-green)' : '1px solid var(--border-subtle)',
                                  background: isChecked ? '#f0fdf4' : '#ffffff',
                                  cursor: 'pointer',
                                  transition: 'all 0.15s ease',
                                  userSelect: 'none'
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={(e) => {
                                      if (e.target.checked) {
                                        setSelectedGroupIds([...selectedGroupIds, g.id]);
                                      } else {
                                        setSelectedGroupIds(selectedGroupIds.filter((id) => id !== g.id));
                                      }
                                    }}
                                    style={{ width: '16px', height: '16px', accentColor: 'var(--wa-green)' }}
                                  />
                                  <span style={{
                                    fontSize: '0.84rem',
                                    fontWeight: isChecked ? 700 : 500,
                                    color: isChecked ? 'var(--wa-green-dark)' : 'var(--text-main)',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis'
                                  }}>
                                    {g.name}
                                  </span>
                                </div>
                                <span style={{
                                  fontSize: '0.72rem',
                                  fontWeight: 800,
                                  padding: '2px 7px',
                                  borderRadius: '999px',
                                  background: isChecked ? '#dcfce7' : '#f1f5f9',
                                  color: isChecked ? '#15803d' : '#64748b',
                                  marginLeft: '6px',
                                  flexShrink: 0
                                }}>
                                  {cnt}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="form-group">
                    <label className="form-label">
                      <span>Recipient Numbers (Phone Number, Name per line)</span>
                      <span style={{ fontSize: '0.74rem', color: 'var(--text-dim)' }}>
                        e.g. +919876543210, John Doe
                      </span>
                    </label>
                    <textarea
                      rows={4}
                      className="form-textarea"
                      value={contactListInput}
                      onChange={(e) => setContactListInput(e.target.value)}
                      placeholder="+919876543210, Customer Name&#10;+919812345678, Another Customer"
                      required={audienceMode === 'custom'}
                    />
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px' }}>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={launchingCamp || !newCampName.trim()}
                    style={{ padding: '12px 28px', fontSize: '0.95rem' }}
                  >
                    {launchingCamp ? (
                      <>
                        <Clock size={18} />
                        <span>Broadcasting to Meta API...</span>
                      </>
                    ) : (
                      <>
                        <Send size={18} />
                        <span>Launch Campaign Broadcast</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Live Pacing & Progress Visualizer */}
                {broadcastProgress && (
                  <div style={{ marginTop: '16px', padding: '14px 18px', background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 'var(--radius-md)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', fontSize: '0.85rem', fontWeight: 700, color: '#166534' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Clock size={16} />
                        Paced Cloud Broadcast Active (4 msgs/sec)...
                      </span>
                      <span>{broadcastProgress.current} / {broadcastProgress.total} ({broadcastProgress.percent}%)</span>
                    </div>
                    <div style={{ width: '100%', height: '8px', background: '#dcfce7', borderRadius: '4px', overflow: 'hidden' }}>
                      <div style={{ width: `${broadcastProgress.percent}%`, height: '100%', background: '#22c55e', transition: 'width 0.25s ease' }} />
                    </div>
                    {broadcastProgress.currentContact && (
                      <div style={{ fontSize: '0.78rem', color: '#15803d', marginTop: '6px' }}>
                        Currently sending to: <strong>{broadcastProgress.currentContact}</strong>
                      </div>
                    )}
                  </div>
                )}
              </form>
            </div>
          </div>
        )}

        {/* TAB 2: CAMPAIGN BROADCAST HISTORY & ANALYTICS */}
        {activeTab === 'history' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
            {campFeedback && (
              <div style={{ padding: '14px 18px', background: 'var(--wa-light)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 'var(--radius-md)', color: 'var(--wa-green-dark)', fontSize: '0.9rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <CheckCircle2 size={18} />
                  <span>{campFeedback}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('campaigns')}
                  className="btn btn-sm btn-primary"
                  style={{ fontSize: '0.78rem', padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <Send size={14} />
                  <span>Launch Another Broadcast &rarr;</span>
                </button>
              </div>
            )}

            {/* Campaign-Wide Analytics & Performance Table */}
            <div className="glass-panel" style={{ overflow: 'hidden' }}>
              <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: '800', color: 'var(--text-main)' }}>
                    Campaign Broadcast History & Analytics
                  </h3>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Track delivery rates, open receipts, and inbound leads generated per broadcast
                  </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => setActiveTab('campaigns')}
                    className="btn btn-primary btn-sm"
                    style={{ fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Send size={14} />
                    <span>Launch New Campaign</span>
                  </button>
                  <span className="badge badge-blue">
                    {campaigns.length} Campaigns Tracked
                  </span>
                </div>
              </div>

              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Campaign Name & Template</th>
                    <th>Targeted</th>
                    <th>Delivered</th>
                    <th>Queued in Meta</th>
                    <th>Leads Generated</th>
                    <th>Failed</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', padding: '36px 0', color: 'var(--text-dim)' }}>
                        No campaigns launched yet. Create and broadcast your first campaign above!
                      </td>
                    </tr>
                  ) : (
                    campaigns.map((camp) => {
                      const totalCount = camp.recipients?.length || camp.totalCount || 0;
                      const deliveredCount = camp.recipients?.filter(r => r.status === 'delivered' || r.status === 'read' || r.status === 'replied').length ?? (camp.deliveredCount || 0);
                      const leadsCount = camp.recipients?.filter(r => r.status === 'replied').length ?? (camp.leadsCount || 0);
                      const failedCount = camp.recipients?.filter(r => r.status === 'failed').length ?? (camp.failedCount || 0);
                      const queuedCount = camp.recipients?.filter(r => r.status === 'sent').length ?? Math.max(0, totalCount - deliveredCount - failedCount);

                      return (
                        <tr key={camp.id}>
                          <td>
                            <div style={{ fontWeight: 700, color: 'var(--text-main)', fontSize: '0.95rem' }}>{camp.name}</div>
                            <div style={{ fontSize: '0.76rem', color: 'var(--text-dim)', marginTop: '2px' }}>
                              Template: <code>{camp.templateName}</code> • {new Date(camp.createdAt).toLocaleDateString()}
                            </div>
                          </td>
                          <td>
                            <button
                              type="button"
                              onClick={() => {
                                setBreakdownCampaign(camp);
                                setBreakdownFilter('all');
                              }}
                              className="badge badge-secondary"
                              style={{ cursor: 'pointer', fontWeight: 700, background: '#f1f5f9', border: '1px solid #cbd5e1' }}
                              title="Click to view all recipients"
                            >
                              {totalCount} Contacts
                            </button>
                          </td>
                          <td>
                            {deliveredCount > 0 ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setBreakdownCampaign(camp);
                                  setBreakdownFilter('delivered');
                                }}
                                className="badge badge-green"
                                style={{ cursor: 'pointer', border: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                title="Click to view delivered recipients"
                              >
                                <span>✓ {deliveredCount} Delivered</span>
                                {totalCount > 0 && (
                                  <span style={{ fontSize: '0.7rem', opacity: 0.85 }}>({Math.round((deliveredCount / totalCount) * 100)}%)</span>
                                )}
                              </button>
                            ) : (
                              <span className="badge badge-secondary" style={{ opacity: 0.7 }}>
                                0 Delivered
                              </span>
                            )}
                          </td>
                          <td>
                            {queuedCount > 0 ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setBreakdownCampaign(camp);
                                  setBreakdownFilter('sent');
                                }}
                                className="badge"
                                style={{ background: '#e0f2fe', color: '#0369a1', border: '1px solid #bae6fd', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                title="Click to view queued messages in Meta (awaiting recipient device connection)"
                              >
                                <span>⏳ {queuedCount} Queued in Meta</span>
                                {totalCount > 0 && (
                                  <span style={{ fontSize: '0.68rem', opacity: 0.85 }}>({Math.round((queuedCount / totalCount) * 100)}%)</span>
                                )}
                              </button>
                            ) : (
                              <span className="badge badge-secondary" style={{ opacity: 0.7 }}>
                                0 Queued
                              </span>
                            )}
                          </td>
                          <td>
                            <span className="badge badge-purple" style={{ fontWeight: 700 }}>
                              {leadsCount} Inbound Leads
                            </span>
                          </td>
                          <td>
                            {failedCount > 0 ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setBreakdownCampaign(camp);
                                  setBreakdownFilter('failed');
                                }}
                                className="badge badge-red"
                                title={`Click to inspect Meta failure reasons: ${camp.recipients?.find(r => r.error)?.error || 'Delivery failed'}`}
                                style={{ cursor: 'pointer', border: 'none' }}
                              >
                                ✕ {failedCount} Failed
                              </button>
                            ) : (
                              <span className="badge badge-green">0 Failed</span>
                            )}
                          </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                            <button
                              type="button"
                              onClick={() => {
                                setBreakdownCampaign(camp);
                                setBreakdownFilter('all');
                              }}
                              className="btn btn-outline-wa btn-sm"
                              title="View individual recipient delivery status & Meta error reasons"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                            >
                              <Users size={13} />
                              <span>Recipients</span>
                            </button>
                            <a href="/" className="btn btn-secondary btn-sm" title="View Leads in CRM">
                              <span>Leads</span>
                              <ChevronRight size={13} />
                            </a>
                            <button
                              type="button"
                              onClick={() => handleDeleteCampaign(camp.id, camp.name)}
                              className="btn btn-secondary btn-sm"
                              title="Delete Campaign"
                              style={{ color: '#ef4444', padding: '5px 8px' }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: AUDIENCE CONTACT GROUPS & MULTI-FIELD IMPORT */}
        {activeTab === 'contacts' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
            {contactFeedback && (
              <div style={{ padding: '14px 18px', background: 'var(--wa-light)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 'var(--radius-md)', color: 'var(--wa-green-dark)', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '10px' }}>
                <CheckCircle2 size={18} />
                <span>{contactFeedback}</span>
              </div>
            )}

            {/* Groups Creation & Overview Bar */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '24px' }}>
              {/* Create Group Box */}
              <div className="glass-panel" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
                  <FolderPlus size={20} color="var(--wa-green-dark)" />
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-main)' }}>
                    Create Contact Group
                  </h3>
                </div>

                <form onSubmit={handleCreateGroup}>
                  <div className="form-group">
                    <label className="form-label">Group Name</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. VIP Customers, Real Estate Investors"
                      value={newGroupName}
                      onChange={(e) => setNewGroupName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Description (Optional)</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Leads from October trade expo"
                      value={newGroupDesc}
                      onChange={(e) => setNewGroupDesc(e.target.value)}
                    />
                  </div>

                  <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '8px' }}>
                    <Plus size={16} />
                    <span>Create Group</span>
                  </button>
                </form>
              </div>

              {/* Group Cards List */}
              <div className="glass-panel" style={{ padding: '24px' }}>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-main)', marginBottom: '14px' }}>
                  Existing Contact Groups ({groups.length})
                </h3>

                {groups.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '36px 12px', color: 'var(--text-dim)', fontSize: '0.85rem' }}>
                    No contact groups created yet. Create your first group on the left to organize your audience!
                  </div>
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
                    {groups.map((grp) => {
                      const count = contacts.filter((c) => c.groupId === grp.id).length;
                      return (
                        <div key={grp.id} style={{ padding: '16px', background: '#f8fafc', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                          <div>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                              <h4 style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-main)' }}>{grp.name}</h4>
                              <button
                                onClick={() => handleDeleteGroup(grp.id)}
                                style={{ background: 'transparent', border: 'none', color: '#e11d48', cursor: 'pointer', padding: '4px' }}
                                title="Delete Group"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                            {grp.description && (
                              <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginBottom: '10px' }}>
                                {grp.description}
                              </p>
                            )}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '10px', paddingTop: '8px', borderTop: '1px solid #e2e8f0' }}>
                            <span className="badge badge-green">{count} Contacts</span>
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>
                              {new Date(grp.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Import Contacts Section */}
            <div className="glass-panel" style={{ padding: '24px 28px' }}>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)', marginBottom: '6px' }}>
                Import Contacts into Groups (Multiple Fields Supported)
              </h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '20px' }}>
                Import contacts with Phone Number, Name, Email, City, and Custom Tags.
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
                {/* Single Contact Form */}
                <form onSubmit={handleAddSingleContact} style={{ padding: '20px', background: '#f8fafc', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                  <h4 style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '14px' }}>
                    Option 1: Add Single Contact
                  </h4>

                  <div className="form-group">
                    <label className="form-label">
                      <span>Target Group</span>
                      <span style={{ color: '#ef4444', marginLeft: '4px' }}>*</span>
                    </label>
                    <select
                      className="form-select"
                      value={singleGroupId}
                      onChange={(e) => setSingleGroupId(e.target.value)}
                      style={{
                        borderColor: !singleGroupId ? '#f59e0b' : '#10b981',
                        backgroundColor: !singleGroupId ? '#fffbeb' : '#ffffff',
                      }}
                      required
                    >
                      <option value="">-- ⚠️ Choose Target Group (Required) --</option>
                      {groups.map((g) => {
                        const cnt = contacts.filter((c) => c.groupId === g.id).length;
                        return (
                          <option key={g.id} value={g.id}>
                            {g.name} ({cnt} contacts)
                          </option>
                        );
                      })}
                    </select>

                    {/* Dynamic Status Banner */}
                    {!singleGroupId ? (
                      <div style={{
                        marginTop: '8px',
                        padding: '8px 12px',
                        borderRadius: '8px',
                        background: '#fef3c7',
                        border: '1px solid #fde68a',
                        color: '#92400e',
                        fontSize: '0.78rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        fontWeight: 600
                      }}>
                        <AlertCircle size={15} style={{ flexShrink: 0, color: '#d97706' }} />
                        <span>⚠️ No group selected! Please choose a target group before saving contact.</span>
                      </div>
                    ) : (
                      (() => {
                        const sel = groups.find((g) => g.id === singleGroupId);
                        const cnt = contacts.filter((c) => c.groupId === singleGroupId).length;
                        return (
                          <div style={{
                            marginTop: '8px',
                            padding: '8px 12px',
                            borderRadius: '8px',
                            background: '#ecfdf5',
                            border: '1px solid #a7f3d0',
                            color: '#065f46',
                            fontSize: '0.8rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            fontWeight: 700
                          }}>
                            <CheckCircle2 size={16} style={{ flexShrink: 0, color: '#10b981' }} />
                            <span>✅ You are choosing group: <strong>{sel?.name}</strong> ({cnt} existing contacts)</span>
                          </div>
                        );
                      })()
                    )}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div className="form-group">
                      <label className="form-label">Full Name</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="John Doe"
                        value={singleName}
                        onChange={(e) => setSingleName(e.target.value)}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Phone Number *</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="+919876543210"
                        value={singlePhone}
                        onChange={(e) => setSinglePhone(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div className="form-group">
                      <label className="form-label">Email (Optional)</label>
                      <input
                        type="email"
                        className="form-input"
                        placeholder="client@gmail.com"
                        value={singleEmail}
                        onChange={(e) => setSingleEmail(e.target.value)}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">City / Tag</label>
                      <input
                        type="text"
                        className="form-input"
                        placeholder="e.g. Mumbai, VIP"
                        value={singleCity}
                        onChange={(e) => setSingleCity(e.target.value)}
                      />
                    </div>
                  </div>

                  <button type="submit" className="btn btn-secondary" style={{ width: '100%', marginTop: '6px' }}>
                    <Plus size={16} />
                    <span>Save Contact</span>
                  </button>
                </form>

                {/* Bulk Excel / CSV File Import & Multi-Line Form */}
                <div style={{ padding: '20px', background: '#f8fafc', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)' }}>
                  <h4 style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <FileSpreadsheet size={18} color="var(--wa-green)" />
                    <span>Option 2: Import from Excel (.xlsx, .xls) or .CSV File</span>
                  </h4>

                  <div className="form-group">
                    <label className="form-label">
                      <span>Assign Imported Contacts to Group</span>
                      <span style={{ color: '#ef4444', marginLeft: '4px' }}>*</span>
                    </label>
                    <select
                      className="form-select"
                      value={bulkGroupId}
                      onChange={(e) => setBulkGroupId(e.target.value)}
                      style={{
                        borderColor: !bulkGroupId ? '#f59e0b' : '#10b981',
                        backgroundColor: !bulkGroupId ? '#fffbeb' : '#ffffff',
                      }}
                      required
                    >
                      <option value="">-- ⚠️ Choose Destination Group (Required) --</option>
                      {groups.map((g) => {
                        const cnt = contacts.filter((c) => c.groupId === g.id).length;
                        return (
                          <option key={g.id} value={g.id}>
                            {g.name} ({cnt} contacts)
                          </option>
                        );
                      })}
                    </select>

                    {/* Dynamic Status Banner */}
                    {!bulkGroupId ? (
                      <div style={{
                        marginTop: '8px',
                        padding: '8px 12px',
                        borderRadius: '8px',
                        background: '#fef3c7',
                        border: '1px solid #fde68a',
                        color: '#92400e',
                        fontSize: '0.78rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        fontWeight: 600
                      }}>
                        <AlertCircle size={15} style={{ flexShrink: 0, color: '#d97706' }} />
                        <span>⚠️ No group selected! Please choose an assignment group before selecting files.</span>
                      </div>
                    ) : (
                      (() => {
                        const sel = groups.find((g) => g.id === bulkGroupId);
                        const cnt = contacts.filter((c) => c.groupId === bulkGroupId).length;
                        return (
                          <div style={{
                            marginTop: '8px',
                            padding: '8px 12px',
                            borderRadius: '8px',
                            background: '#ecfdf5',
                            border: '1px solid #a7f3d0',
                            color: '#065f46',
                            fontSize: '0.8rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            fontWeight: 700
                          }}>
                            <CheckCircle2 size={16} style={{ flexShrink: 0, color: '#10b981' }} />
                            <span>✅ You are choosing group: <strong>{sel?.name}</strong> (Contacts will be imported here)</span>
                          </div>
                        );
                      })()
                    )}
                  </div>

                  {/* Hidden File Input for Excel/CSV */}
                  <input
                    type="file"
                    ref={excelFileRef}
                    accept=".xlsx, .xls, .csv"
                    onChange={handleExcelFileSelect}
                    style={{ display: 'none' }}
                  />

                  {/* Excel Upload Click Box */}
                  <div
                    onClick={() => {
                      if (!bulkGroupId) {
                        alert('⚠️ Please select an Assign Group from the dropdown above before choosing an Excel file!');
                        return;
                      }
                      excelFileRef.current?.click();
                    }}
                    style={{
                      border: '2px dashed #059669',
                      borderRadius: '12px',
                      padding: '20px 16px',
                      textAlign: 'center',
                      background: '#ecfdf5',
                      cursor: 'pointer',
                      marginBottom: '14px',
                      transition: 'all 0.2s',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                      <div style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '50%',
                        background: '#ffffff',
                        color: '#059669',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        boxShadow: '0 2px 6px rgba(5, 150, 105, 0.15)'
                      }}>
                        <FileSpreadsheet size={22} />
                      </div>
                      <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#065f46' }}>
                        {excelImporting ? 'Reading Excel Rows...' : 'Click to Select Excel (.xlsx, .xls) or .CSV File'}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#047857' }}>
                        Auto-detects columns: Phone, Name, Email, City, and Department / Tag
                      </div>
                    </div>
                  </div>

                  {/* Excel Preview & Confirmation Card */}
                  {excelPreview && (
                    <div style={{
                      background: '#ffffff',
                      borderRadius: '10px',
                      border: '1px solid #10b981',
                      padding: '14px',
                      marginBottom: '14px',
                      boxShadow: '0 4px 12px rgba(16, 185, 129, 0.1)'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                        <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#065f46' }}>
                          📄 {excelPreview.fileName}
                        </span>
                        <span className="badge badge-green">
                          {excelPreview.contacts.length} Contacts Found
                        </span>
                      </div>

                      <div style={{ fontSize: '0.76rem', color: '#64748b', marginBottom: '10px' }}>
                        Previewing first {Math.min(3, excelPreview.contacts.length)} rows:
                        <ul style={{ margin: '4px 0 0 16px', padding: 0 }}>
                          {excelPreview.contacts.slice(0, 3).map((c, i) => (
                            <li key={i}>
                              <strong>{c.name}</strong> • {c.phone} {c.city ? `(${c.city})` : ''} {c.tags?.[0] ? `[${c.tags[0]}]` : ''}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <button
                        type="button"
                        onClick={handleConfirmExcelImport}
                        className="btn btn-primary"
                        style={{ width: '100%', padding: '10px' }}
                      >
                        <CheckCircle2 size={16} />
                        <span>Confirm & Import {excelPreview.contacts.length} Contacts</span>
                      </button>
                    </div>
                  )}

                  {/* Collapsible / Alternative manual paste */}
                  <details style={{ marginTop: '8px' }}>
                    <summary style={{ fontSize: '0.78rem', color: '#64748b', cursor: 'pointer', fontWeight: 600 }}>
                      Or manually paste lines / CSV text
                    </summary>
                    <form onSubmit={handleBulkImportContacts} style={{ marginTop: '10px' }}>
                      <textarea
                        rows={4}
                        className="form-textarea"
                        placeholder="+919876543210, Arun Kumar, arun@mail.com, Chennai, VIP&#10;+919812345678, Priya Sharma, priya@mail.com, Delhi, Prime"
                        value={bulkCsvText}
                        onChange={(e) => setBulkCsvText(e.target.value)}
                        style={{ marginBottom: '8px' }}
                      />
                      <button type="submit" className="btn btn-secondary btn-sm" style={{ width: '100%' }}>
                        <Upload size={14} />
                        <span>Import Pasted Lines</span>
                      </button>
                    </form>
                  </details>
                </div>
              </div>
            </div>

            {/* Contacts Table with Search & Delete */}
            <div className="glass-panel" style={{ overflow: 'hidden' }}>
              <div style={{ padding: '18px 24px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: '260px' }}>
                  <div style={{ position: 'relative', flex: 1 }}>
                    <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Search contacts by name, phone, or city..."
                      value={contactSearchQuery}
                      onChange={(e) => setContactSearchQuery(e.target.value)}
                      style={{ paddingLeft: '38px', height: '38px' }}
                    />
                  </div>

                  <select
                    className="form-select"
                    value={selectedGroupFilter}
                    onChange={(e) => setSelectedGroupFilter(e.target.value)}
                    style={{ width: '200px', height: '38px' }}
                  >
                    <option value="all">All Groups ({contacts.length})</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                </div>

                <span className="badge badge-green">
                  {filteredContacts.length} Contacts Showing
                </span>
              </div>

              <table className="custom-table">
                <thead>
                  <tr>
                    <th>Contact Name</th>
                    <th>WhatsApp Phone</th>
                    <th>Group</th>
                    <th>Email</th>
                    <th>City / Tag</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredContacts.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: '36px 0', color: 'var(--text-dim)' }}>
                        No contacts found. Use the forms above to add or import your contact lists!
                      </td>
                    </tr>
                  ) : (
                    filteredContacts.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{c.name}</div>
                        </td>
                        <td>
                          <span style={{ fontFamily: 'monospace', fontWeight: 600, color: 'var(--wa-green-dark)' }}>
                            {c.phone}
                          </span>
                        </td>
                        <td>
                          <span className="badge badge-purple">{c.groupName}</span>
                        </td>
                        <td style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                          {c.email || '—'}
                        </td>
                        <td>
                          {c.city ? (
                            <span className="badge badge-blue">{c.city}</span>
                          ) : (
                            <span style={{ color: 'var(--text-dim)' }}>—</span>
                          )}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <button
                            onClick={() => handleDeleteContact(c.id)}
                            style={{ background: 'transparent', border: 'none', color: '#e11d48', cursor: 'pointer', padding: '6px' }}
                            title="Delete Contact"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: META TEMPLATE STUDIO */}
        {activeTab === 'templates' && (
          <>
            <div className="responsive-grid-split" style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '28px', alignItems: 'flex-start' }}>
            {/* Template Editor Form */}
            <div className="glass-panel" style={{ padding: '24px 28px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: 'var(--wa-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--wa-green-dark)' }}>
                    <FileText size={20} />
                  </div>
                  <div>
                    <h2 style={{ fontSize: '1.2rem', fontWeight: '800', color: 'var(--text-main)' }}>
                      Meta Template Builder & Approval Studio
                    </h2>
                    <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Design interactive templates, provide mandatory review samples, and sync directly with Meta.
                    </p>
                  </div>
                </div>
              </div>

              {templateStatusToast && (
                <div style={{ padding: '12px 16px', background: 'var(--wa-light)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 'var(--radius-md)', color: 'var(--wa-green-dark)', fontSize: '0.85rem', marginBottom: '20px' }}>
                  {templateStatusToast}
                </div>
              )}

              <form onSubmit={handleCreateTemplate}>
                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">Template Name (Lowercase)</label>
                    <input
                      type="text"
                      className="form-input"
                      value={tmplName}
                      onChange={(e) => setTmplName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_'))}
                      placeholder="e.g. festive_offer_v1"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Category</label>
                    <select
                      className="form-select"
                      value={tmplCategory}
                      onChange={(e) => setTmplCategory(e.target.value as any)}
                    >
                      <option value="MARKETING">MARKETING</option>
                      <option value="UTILITY">UTILITY</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Language</label>
                    <select
                      className="form-select"
                      value={tmplLanguage}
                      onChange={(e) => setTmplLanguage(e.target.value)}
                    >
                      <option value="en_US">English (US)</option>
                      <option value="en_GB">English (UK)</option>
                      <option value="hi">Hindi (India)</option>
                    </select>
                  </div>
                </div>

                {/* Header Config */}
                <div className="form-group">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <label className="form-label" style={{ marginBottom: 0 }}>Message Header</label>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={() => setHeaderType('TEXT')}
                        className={`btn btn-sm ${headerType === 'TEXT' ? 'btn-primary' : 'btn-secondary'}`}
                      >
                        Text Header
                      </button>
                      <button
                        type="button"
                        onClick={() => setHeaderType('IMAGE')}
                        className={`btn btn-sm ${headerType === 'IMAGE' ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                      >
                        <ImageIcon size={13} />
                        Image Header
                      </button>
                      <button
                        type="button"
                        onClick={() => setHeaderType('VIDEO')}
                        className={`btn btn-sm ${headerType === 'VIDEO' ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                      >
                        <VideoIcon size={13} />
                        Video Header
                      </button>
                      <button
                        type="button"
                        onClick={() => setHeaderType('NONE')}
                        className={`btn btn-sm ${headerType === 'NONE' ? 'btn-primary' : 'btn-secondary'}`}
                      >
                        None
                      </button>
                    </div>
                  </div>

                  {headerType === 'TEXT' && (
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Exclusive Offer for {{1}}"
                      value={headerText}
                      onChange={(e) => setHeaderText(e.target.value)}
                    />
                  )}

                  {headerType === 'IMAGE' && (
                    <div style={{
                      background: '#f8fafc',
                      padding: '14px',
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      marginTop: '4px'
                    }}>
                      {/* Hidden File Input */}
                      <input
                        type="file"
                        ref={fileInputRef}
                        accept="image/png, image/jpeg, image/webp"
                        onChange={handleFileUpload}
                        style={{ display: 'none' }}
                      />

                      {/* Local File Upload Button / Box */}
                      <div style={{
                        border: '2px dashed #cbd5e1',
                        borderRadius: '10px',
                        padding: '16px',
                        textAlign: 'center',
                        background: '#ffffff',
                        marginBottom: '12px',
                        cursor: 'pointer',
                        transition: 'border-color 0.2s',
                      }}
                      onClick={() => fileInputRef.current?.click()}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                          <div style={{
                            width: '40px',
                            height: '40px',
                            borderRadius: '50%',
                            background: '#ecfdf5',
                            color: '#059669',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}>
                            <Upload size={20} />
                          </div>
                          <div style={{ fontWeight: 700, fontSize: '0.86rem', color: '#1e293b' }}>
                            {uploadingImage ? 'Uploading & Preparing Image...' : 'Click to Upload Image from Your Computer'}
                          </div>
                          <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                            Supports PNG, JPG, or WebP (Brochures, course posters, banners up to 5MB)
                          </div>
                          {uploadedFileName && (
                            <div style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              background: '#ecfdf5',
                              color: '#059669',
                              padding: '3px 10px',
                              borderRadius: '999px',
                              fontSize: '0.75rem',
                              fontWeight: 600,
                              marginTop: '4px'
                            }}>
                              <CheckCircle2 size={13} /> Attached: {uploadedFileName}
                            </div>
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                        <div style={{ height: '1px', flex: 1, background: '#e2e8f0' }} />
                        <span style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase' }}>
                          OR Image URL / Web Link
                        </span>
                        <div style={{ height: '1px', flex: 1, background: '#e2e8f0' }} />
                      </div>

                      <input
                        type="url"
                        className="form-input"
                        placeholder="https://example.com/banner.jpg"
                        value={headerImageUrl}
                        onChange={(e) => setHeaderImageUrl(e.target.value)}
                        style={{ marginBottom: '8px' }}
                      />

                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>Presets:</span>
                        <button
                          type="button"
                          onClick={() => setHeaderImageUrl('https://a5automation.com/wp-content/uploads/2026/04/A5A-Automation-Industrial-Training-logo.png')}
                          className="btn btn-secondary btn-sm"
                          style={{ fontSize: '0.72rem', padding: '2px 8px' }}
                        >
                          A5 Logo
                        </button>
                        <button
                          type="button"
                          onClick={() => setHeaderImageUrl('https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=800&auto=format&fit=crop&q=80')}
                          className="btn btn-secondary btn-sm"
                          style={{ fontSize: '0.72rem', padding: '2px 8px' }}
                        >
                          Automation Lab
                        </button>
                        <button
                          type="button"
                          onClick={() => setHeaderImageUrl('https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=800&auto=format&fit=crop&q=80')}
                          className="btn btn-secondary btn-sm"
                          style={{ fontSize: '0.72rem', padding: '2px 8px' }}
                        >
                          Industrial PLC
                        </button>
                      </div>

                      <div style={{ fontSize: '0.71rem', color: '#059669', marginTop: '8px' }}>
                        💡 Any image selected from your computer is automatically hosted and previewed live on the phone mockup!
                      </div>
                    </div>
                  )}

                  {headerType === 'VIDEO' && (
                    <div style={{
                      background: '#f8fafc',
                      padding: '14px',
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      marginTop: '4px'
                    }}>
                      <input
                        type="file"
                        ref={videoFileInputRef}
                        accept="video/mp4,video/3gpp"
                        onChange={handleVideoFileUpload}
                        style={{ display: 'none' }}
                      />

                      <div style={{
                        border: '2px dashed #cbd5e1',
                        borderRadius: '10px',
                        padding: '16px',
                        textAlign: 'center',
                        background: '#ffffff',
                        marginBottom: '12px',
                        cursor: 'pointer',
                      }}
                      onClick={() => videoFileInputRef.current?.click()}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                          <div style={{
                            width: '40px',
                            height: '40px',
                            borderRadius: '50%',
                            background: '#eff6ff',
                            color: '#2563eb',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}>
                            <VideoIcon size={20} />
                          </div>
                          <div style={{ fontWeight: 700, fontSize: '0.86rem', color: '#1e293b' }}>
                            {uploadingImage ? 'Uploading & Preparing Video...' : 'Click to Upload MP4 Video (≤4MB) or Paste URL Below'}
                          </div>
                          <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                            Supports MP4 (H.264 / AAC). For larger videos (up to 16MB), upload in Broadcast Engine or paste a public MP4 link.
                          </div>
                        </div>
                      </div>

                      <input
                        type="url"
                        className="form-input"
                        placeholder="https://example.com/workshop-promo.mp4"
                        value={headerVideoUrl}
                        onChange={(e) => setHeaderVideoUrl(e.target.value)}
                      />
                    </div>
                  )}
                </div>

                {/* Body Text */}
                <div className="form-group">
                  <label className="form-label">
                    <span>Message Body (Use {"{{1}}"}, {"{{2}}"} for variables)</span>
                    <span style={{ color: 'var(--wa-green-dark)', fontSize: '0.75rem' }}>
                      {detectedVariables.length} variable(s) detected
                    </span>
                  </label>
                  <textarea
                    rows={4}
                    className="form-textarea"
                    value={bodyText}
                    onChange={(e) => setBodyText(e.target.value)}
                    placeholder="Hello {{1}}, we have a special promotion for {{2}}..."
                    required
                  />
                </div>

                {/* Dynamic Sample Values for Meta Approval */}
                {detectedVariables.length > 0 && (
                  <div style={{ padding: '16px', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 'var(--radius-md)', marginBottom: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                      <Sparkles size={16} color="#2563eb" />
                      <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#1d4ed8' }}>
                        Sample Variable Values (Strictly Required by Meta for Approval)
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                      {detectedVariables.map((v) => (
                        <div key={v}>
                          <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                            Sample for <code>{`{{${v}}}`}</code>
                          </label>
                          <input
                            type="text"
                            className="form-input"
                            value={sampleVars[v] || ''}
                            onChange={(e) => setSampleVars({ ...sampleVars, [v]: e.target.value })}
                            placeholder={`e.g. Sample Value ${v}`}
                            style={{ padding: '7px 10px', fontSize: '0.82rem' }}
                            required
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Footer Text */}
                <div className="form-group">
                  <label className="form-label">Footer Disclaimer (Optional)</label>
                  <input
                    type="text"
                    className="form-input"
                    value={footerText}
                    onChange={(e) => setFooterText(e.target.value)}
                    placeholder="e.g. Reply STOP to opt out"
                  />
                </div>

                {/* Interactive Action Buttons (Quick Reply, Visit Website, Direct Call) */}
                <div style={{ marginBottom: '20px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                    <div>
                      <label className="form-label" style={{ marginBottom: 0, fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-main)' }}>
                        Interactive Action Buttons ({templateButtons.length}/5)
                      </label>
                      <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        Add Quick-Reply (inbound leads), Website links, or direct 1-tap phone call buttons
                      </p>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => handleAddButton('URL')}
                        disabled={templateButtons.length >= 5}
                        className="btn btn-secondary btn-sm"
                        title="Add Visit Website Button"
                      >
                        <Globe size={13} color="#0284c7" />
                        <span>+ Visit Website</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddButton('PHONE_NUMBER')}
                        disabled={templateButtons.length >= 5}
                        className="btn btn-secondary btn-sm"
                        title="Add Direct Call Button"
                      >
                        <PhoneCall size={13} color="#059669" />
                        <span>+ Direct Call</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddButton('QUICK_REPLY')}
                        disabled={templateButtons.length >= 5}
                        className="btn btn-secondary btn-sm"
                        title="Add Quick Reply Button"
                      >
                        <Plus size={13} color="#d97706" />
                        <span>+ Quick Reply</span>
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {templateButtons.map((btn) => (
                      <div
                        key={btn.id}
                        style={{
                          padding: '12px 16px',
                          background: '#f8fafc',
                          borderRadius: 'var(--radius-md)',
                          border: '1px solid var(--border-subtle)',
                        }}
                      >
                        <div style={{ display: 'grid', gridTemplateColumns: '150px 1fr auto', gap: '10px', alignItems: 'center' }}>
                          <select
                            className="form-select"
                            value={btn.type}
                            onChange={(e) =>
                              handleUpdateButton(btn.id, {
                                type: e.target.value as any,
                                url: e.target.value === 'URL' ? (btn.url || 'https://') : undefined,
                                phoneNumber: e.target.value === 'PHONE_NUMBER' ? (btn.phoneNumber || '+91') : undefined,
                              })
                            }
                            style={{ padding: '7px 10px', fontSize: '0.82rem' }}
                          >
                            <option value="QUICK_REPLY">⚡ Quick Reply</option>
                            <option value="URL">🌐 Visit Website</option>
                            <option value="PHONE_NUMBER">📞 Direct Call</option>
                          </select>

                          <input
                            type="text"
                            className="form-input"
                            placeholder="Button Display Text"
                            value={btn.text}
                            onChange={(e) => handleUpdateButton(btn.id, { text: e.target.value })}
                            style={{ padding: '7px 12px', fontSize: '0.84rem' }}
                            required
                          />

                          <button
                            type="button"
                            onClick={() => handleRemoveButton(btn.id)}
                            style={{ background: 'transparent', border: 'none', color: '#e11d48', cursor: 'pointer', padding: '6px' }}
                            title="Remove Button"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>

                        {btn.type === 'URL' && (
                          <div style={{ marginTop: '8px' }}>
                            <label style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'block', marginBottom: '3px' }}>
                              Website Target URL (e.g. https://yourdomain.com)
                            </label>
                            <input
                              type="url"
                              className="form-input"
                              placeholder="https://example.com"
                              value={btn.url || ''}
                              onChange={(e) => handleUpdateButton(btn.id, { url: e.target.value })}
                              style={{ padding: '7px 10px', fontSize: '0.82rem' }}
                              required
                            />
                          </div>
                        )}

                        {btn.type === 'PHONE_NUMBER' && (
                          <div style={{ marginTop: '8px' }}>
                            <label style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'block', marginBottom: '3px' }}>
                              Phone Number with Country Code (e.g. +919876543210)
                            </label>
                            <input
                              type="tel"
                              className="form-input"
                              placeholder="+919876543210"
                              value={btn.phoneNumber || ''}
                              onChange={(e) => handleUpdateButton(btn.id, { phoneNumber: e.target.value })}
                              style={{ padding: '7px 10px', fontSize: '0.82rem' }}
                              required
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px', marginTop: '20px' }}>
                  <button type="submit" className="btn btn-primary" style={{ flex: 1, padding: '12px' }}>
                    <Sparkles size={16} />
                    <span>Submit Template for Meta Review</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Live WhatsApp Smartphone Mockup */}
            <div>
              <div style={{ textAlign: 'center', marginBottom: '12px' }}>
                <span className="badge badge-green">
                  <Eye size={12} /> Live WhatsApp Phone Preview
                </span>
              </div>

              <div className="phone-mockup">
                <div className="phone-notch">
                  <div className="phone-camera" />
                </div>

                <div className="phone-header">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/logo.jpg"
                    alt="A5 Automation Logo"
                    style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover' }}
                    onError={(e) => ((e.target as HTMLElement).style.display = 'none')}
                  />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '0.86rem', fontWeight: 700 }}>A5 Automation Verified</div>
                    <div style={{ fontSize: '0.68rem', color: '#8696a0' }}>Official WhatsApp Account</div>
                  </div>
                </div>

                <div className="phone-chat-body">
                  <div className="wa-message-bubble">
                    {headerType === 'IMAGE' && headerImageUrl && (
                      <div style={{
                        margin: '-8px -12px 10px -12px',
                        borderRadius: '10px 10px 0 0',
                        overflow: 'hidden',
                        maxHeight: '140px',
                        background: '#f1f5f9',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderBottom: '1px solid #e2e8f0'
                      }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={headerImageUrl}
                          alt="Header Media"
                          style={{ width: '100%', height: '100%', maxHeight: '140px', objectFit: 'cover', display: 'block' }}
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = 'none';
                          }}
                        />
                      </div>
                    )}

                    {headerType === 'VIDEO' && (
                      <div style={{
                        margin: '-8px -12px 10px -12px',
                        borderRadius: '10px 10px 0 0',
                        overflow: 'hidden',
                        maxHeight: '150px',
                        background: '#0f172a',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderBottom: '1px solid #e2e8f0'
                      }}>
                        {headerVideoUrl ? (
                          <video
                            src={headerVideoUrl}
                            controls
                            muted
                            style={{ width: '100%', maxHeight: '150px', display: 'block' }}
                          />
                        ) : (
                          <div style={{ padding: '24px', color: '#94a3b8', fontSize: '0.76rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <VideoIcon size={16} />
                            <span>Video Header Attached</span>
                          </div>
                        )}
                      </div>
                    )}

                    {previewHeader && (
                      <div className="wa-message-header">{previewHeader}</div>
                    )}

                    <div className="wa-message-body">{previewBody}</div>

                    {footerText && (
                      <div className="wa-message-footer">{footerText}</div>
                    )}

                    <div className="wa-message-time">
                      <span>12:00 PM</span>
                    </div>

                    <div className="wa-btn-container">
                      {templateButtons.map((btn) => (
                        <div key={btn.id} className="wa-btn-item">
                          {btn.type === 'URL' ? (
                            <>
                              <ExternalLink size={12} />
                              <span>{btn.text}</span>
                            </>
                          ) : btn.type === 'PHONE_NUMBER' ? (
                            <>
                              <PhoneCall size={12} />
                              <span>{btn.text}</span>
                            </>
                          ) : (
                            <span>{btn.text}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="wa-reply-bubble">
                    <p>{templateButtons[0]?.text || '🔥 I am Interested'}</p>
                    <div style={{ fontSize: '0.66rem', opacity: 0.8, textAlign: 'right', marginTop: '2px' }}>
                      12:02 PM • Read
                    </div>
                  </div>
                </div>
              </div>

              {/* Interactive Inbound Test Widget */}
              <div style={{
                marginTop: '16px',
                padding: '14px 16px',
                background: 'white',
                borderRadius: '12px',
                border: '1px solid var(--border-subtle)',
                boxShadow: 'var(--shadow-sm)',
                textAlign: 'center'
              }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                  <Sparkles size={14} color="var(--wa-green)" />
                  <span>Test Inbound Lead Capture Engine</span>
                </div>
                <button
                  type="button"
                  disabled={simulatingLead}
                  onClick={handleSimulateInboundLead}
                  className="btn btn-outline-wa btn-sm"
                  style={{ width: '100%', justifyContent: 'center', fontSize: '0.82rem', padding: '9px 14px' }}
                >
                  <Send size={13} />
                  <span>{simulatingLead ? 'Simulating Incoming Lead...' : '⚡ Simulate Customer Tap "I am Interested"'}</span>
                </button>
                {simFeedback && (
                  <div style={{ fontSize: '0.76rem', marginTop: '8px', fontWeight: 600, color: simFeedback.startsWith('✅') ? '#059669' : '#dc2626' }}>
                    {simFeedback}
                  </div>
                )}
                <p style={{ fontSize: '0.7rem', color: 'var(--text-dim)', marginTop: '6px', lineHeight: '1.35' }}>
                  Sends simulated button reply to webhook. Verifies real-time ingestion into Leads CRM & campaign counters.
                </p>
              </div>
            </div>
          </div>

          {/* Template Library Table (View, Status, Edit/Load, Delete) */}
          <div className="glass-panel" style={{ marginTop: '28px', padding: '24px 28px', overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <FileText size={18} color="var(--wa-green)" />
                  <span>Saved Templates Library ({templates.length})</span>
                </h3>
                <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  Review approval status in Meta, load into editor to preview or edit, or delete templates.
                </p>
              </div>

              <button
                type="button"
                onClick={handleSyncMetaTemplates}
                disabled={syncingMetaTemplates}
                className="btn btn-secondary btn-sm"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <RotateCcw size={14} className={syncingMetaTemplates ? 'spinner' : ''} />
                <span>{syncingMetaTemplates ? 'Syncing with Meta...' : '🔄 Sync Live Status from Meta'}</span>
              </button>
            </div>

            {templates.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '36px 0', color: 'var(--text-dim)' }}>
                <FileText size={32} style={{ color: '#cbd5e1', margin: '0 auto 8px' }} />
                <p style={{ fontWeight: 600 }}>No templates saved yet</p>
                <p style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Design a template using the builder above to get started.</p>
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table className="leads-table">
                  <thead>
                    <tr>
                      <th>Template Name</th>
                      <th>Category</th>
                      <th>Header Format</th>
                      <th>Approval Status</th>
                      <th>Created</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {templates.map((t) => {
                      const headerComp = t.components?.find((c) => c.type === 'HEADER');
                      const headerFormat = headerComp?.format || (headerComp ? 'TEXT' : 'NONE');

                      return (
                        <tr key={t.id}>
                          <td>
                            <div style={{ fontWeight: 700, color: 'var(--text-main)', fontFamily: 'monospace' }}>
                              {t.name}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>
                              Lang: {t.language}
                            </div>
                          </td>
                          <td>
                            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#475569' }}>
                              {t.category}
                            </span>
                          </td>
                          <td>
                            <span style={{
                              fontSize: '0.72rem',
                              padding: '3px 8px',
                              borderRadius: '6px',
                              background: headerFormat === 'IMAGE' ? '#ecfdf5' : headerFormat === 'VIDEO' ? '#eff6ff' : '#f1f5f9',
                              color: headerFormat === 'IMAGE' ? '#059669' : headerFormat === 'VIDEO' ? '#2563eb' : '#64748b',
                              fontWeight: 600
                            }}>
                              {headerFormat === 'IMAGE'
                                ? '🖼️ Image Banner'
                                : headerFormat === 'VIDEO'
                                ? '🎬 Video Header'
                                : headerFormat === 'DOCUMENT'
                                ? '📄 Document'
                                : headerFormat === 'TEXT'
                                ? '🔤 Text Header'
                                : '— None'}
                            </span>
                          </td>
                          <td>
                            {t.status === 'APPROVED' ? (
                              <span className="badge badge-green">✓ Meta Approved</span>
                            ) : t.status === 'PENDING' ? (
                              <span className="badge" style={{ background: '#fef3c7', color: '#b45309', fontWeight: 700 }}>
                                ⏳ Pending Meta Review
                              </span>
                            ) : t.status === 'REJECTED' ? (
                              <span className="badge" style={{ background: '#fee2e2', color: '#dc2626', fontWeight: 700 }}>
                                ❌ Meta Rejected
                              </span>
                            ) : (
                              <span className="badge" style={{ background: '#f1f5f9', color: '#475569', fontWeight: 600 }}>
                                📝 Local Draft (Not in Meta)
                              </span>
                            )}
                          </td>
                          <td style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>
                            {new Date(t.createdAt).toLocaleDateString()}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: '6px' }}>
                              <button
                                type="button"
                                onClick={() => handleLoadTemplate(t)}
                                className="btn btn-secondary btn-sm"
                                title="Load & Edit in Preview"
                                style={{ padding: '5px 12px', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                              >
                                <Eye size={13} />
                                <span>Edit / Preview</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteTemplate(t.id, t.name)}
                                className="btn btn-secondary btn-sm"
                                title="Delete Template"
                                style={{ color: '#ef4444', padding: '5px 8px' }}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

        {/* TAB 4: RESEND TO FAILED ENGINE */}
        {activeTab === 'resend' && (
          <div className="glass-panel" style={{ padding: '28px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
              <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: '#fff1f2', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#e11d48' }}>
                <RotateCcw size={22} />
              </div>
              <div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: '800', color: 'var(--text-main)' }}>
                  Smart Failed Delivery & Resend Engine
                </h2>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  Isolate undelivered recipients, analyze Meta error codes, and trigger 1-click retry broadcasts.
                </p>
              </div>
            </div>

            {resendSuccess && (
              <div style={{ padding: '14px 18px', background: 'var(--wa-light)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 'var(--radius-md)', color: 'var(--wa-green-dark)', fontSize: '0.9rem', marginBottom: '24px' }}>
                {resendSuccess}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {campaigns.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-dim)' }}>
                  No campaigns dispatched yet. Failed messages will automatically show up here with 1-click retry!
                </div>
              ) : (
                campaigns.map((camp) => (
                  <div key={camp.id} style={{ padding: '20px', background: '#f8fafc', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <h4 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)' }}>{camp.name}</h4>
                          <span className={`badge ${camp.failedCount > 0 ? 'badge-red' : 'badge-green'}`}>
                            {camp.failedCount} Failed
                          </span>
                        </div>
                        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                          Template: <code>{camp.templateName}</code> • Total audience: {camp.totalCount}
                        </p>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => {
                            setBreakdownCampaign(camp);
                            setBreakdownFilter(camp.failedCount > 0 ? 'failed' : 'all');
                          }}
                          className="btn btn-secondary btn-sm"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                        >
                          <Users size={14} />
                          <span>View Contacts & Logs</span>
                        </button>

                        {camp.failedCount > 0 && (
                          <button
                            onClick={() => handleResendToFailed(camp.id)}
                            disabled={resending}
                            className="btn btn-primary"
                          >
                            <RotateCcw size={16} />
                            <span>{resending ? 'Retrying Failed Contacts...' : `1-Click Resend to ${camp.failedCount} Failed`}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Failed Contacts Breakdown List */}
                    {camp.failedCount > 0 && camp.recipients && (
                      <div style={{ marginTop: '16px', borderTop: '1px solid #e2e8f0', paddingTop: '14px' }}>
                        <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#991b1b', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <AlertCircle size={14} />
                          <span>Failed Recipients ({camp.recipients.filter(r => r.status === 'failed').length}):</span>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {camp.recipients.filter(r => r.status === 'failed').map((r, i) => (
                            <div key={i} style={{ padding: '8px 12px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', fontSize: '0.8rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                              <div>
                                <strong style={{ color: '#1e293b' }}>{r.name || 'Recipient'}</strong>
                                <code style={{ marginLeft: '8px', color: '#64748b' }}>{r.phone}</code>
                              </div>
                              <div style={{ textAlign: 'right' }}>
                                <span style={{ color: '#b91c1c', fontWeight: 600 }}>{r.error || 'Meta API delivery error'}</span>
                                <div style={{ fontSize: '0.72rem', color: '#7f1d1d' }}>{explainMetaError(r.error)}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 5: META CREDENTIALS & WEBHOOK CONFIG */}
        {activeTab === 'credentials' && (
          <div className="responsive-grid-split" style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '28px' }}>
            <div className="glass-panel" style={{ padding: '24px 28px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: 'var(--wa-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--wa-green-dark)' }}>
                  <Key size={20} />
                </div>
                <div>
                  <h2 style={{ fontSize: '1.25rem', fontWeight: '800', color: 'var(--text-main)' }}>
                    Meta WhatsApp Cloud API Credentials
                  </h2>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Enter your Meta for Developers Cloud API credentials to enable live broadcasts.
                  </p>
                </div>
              </div>

              {testResult && (
                <div style={{
                  padding: '12px 16px',
                  background: testResult.success ? 'var(--wa-light)' : '#fff1f2',
                  border: `1px solid ${testResult.success ? 'rgba(16, 185, 129, 0.3)' : 'rgba(225, 29, 72, 0.3)'}`,
                  borderRadius: 'var(--radius-md)',
                  color: testResult.success ? 'var(--wa-green-dark)' : '#be123c',
                  fontSize: '0.85rem',
                  marginBottom: '20px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px'
                }}>
                  {testResult.success ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
                  <span>{testResult.message}</span>
                </div>
              )}

              <form onSubmit={handleSaveCredentials}>
                <div className="form-group">
                  <label className="form-label">Phone Number ID</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. 104829105829104"
                    value={creds.phoneNumberId}
                    onChange={(e) => setCreds({ ...creds, phoneNumberId: e.target.value.trim() })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">WhatsApp Business Account (WABA) ID</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. 192840192840192"
                    value={creds.wabaId}
                    onChange={(e) => setCreds({ ...creds, wabaId: e.target.value.trim() })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">
                    <span>System User Permanent Access Token</span>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Begins with EAAG...</span>
                  </label>
                  <textarea
                    rows={3}
                    className="form-textarea"
                    placeholder="Paste your Permanent System User Token from Meta Business Manager..."
                    value={creds.accessToken}
                    onChange={(e) => setCreds({ ...creds, accessToken: e.target.value.trim() })}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Webhook Verify Token</label>
                  <input
                    type="text"
                    className="form-input"
                    value={creds.verifyToken}
                    onChange={(e) => setCreds({ ...creds, verifyToken: e.target.value.trim() })}
                    placeholder="e.g. a5a_meta_webhook_secret_2026"
                  />
                </div>

                <div style={{ display: 'flex', gap: '12px', marginTop: '24px' }}>
                  <button type="submit" className="btn btn-secondary" style={{ flex: 1 }}>
                    Save Credentials
                  </button>
                  <button
                    type="button"
                    onClick={handleTestConnection}
                    disabled={testingCreds}
                    className="btn btn-primary"
                    style={{ flex: 1 }}
                  >
                    <Radio size={16} />
                    <span>{testingCreds ? 'Pinging Meta API...' : 'Ping Meta API Connection'}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Webhook & Phone Health Card */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div className="glass-panel" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '14px' }}>
                  <ShieldCheck size={20} color="var(--wa-green-dark)" />
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)' }}>
                    WhatsApp Phone Number Status
                  </h3>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.84rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Connection:</span>
                    <span className={`badge ${creds.status === 'connected' ? 'badge-green' : 'badge-amber'}`}>
                      {creds.status.toUpperCase()}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border-subtle)' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Quality Rating:</span>
                    <span style={{ color: 'var(--wa-green-dark)', fontWeight: 700 }}>
                      {creds.phoneDetails?.quality_rating || 'GREEN (High)'}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Verified Display Name:</span>
                    <span style={{ color: 'var(--text-main)', fontWeight: 600 }}>
                      {creds.phoneDetails?.verified_name || 'A5 Automation'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Vercel Webhook Endpoint Guide */}
              <div className="glass-panel" style={{ padding: '24px' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '8px' }}>
                  Vercel Webhook URL for Meta Dashboard
                </h3>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '14px' }}>
                  Paste this endpoint into your Meta App &gt; WhatsApp &gt; Configuration &gt; Webhook:
                </p>

                <div style={{ padding: '10px 12px', background: '#f8fafc', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)', fontFamily: 'monospace', fontSize: '0.78rem', color: 'var(--wa-green-dark)', wordBreak: 'break-all' }}>
                  {typeof window !== 'undefined' ? `${window.location.origin}/api/webhook` : 'https://leads.a5automation.com/api/webhook'}
                </div>

                <div style={{ marginTop: '12px', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  Verify Token: <code style={{ color: 'var(--text-main)', background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px' }}>{creds.verifyToken}</code>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* CAMPAIGN RECIPIENT BREAKDOWN & DELIVERY DIAGNOSTICS MODAL */}
      {breakdownCampaign && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '20px',
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '1060px',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            overflow: 'hidden',
          }}>
            {(() => {
              const totalRecipients = breakdownCampaign.recipients?.length || breakdownCampaign.totalCount || 0;
              const deliveredRecipients = breakdownCampaign.recipients ? breakdownCampaign.recipients.filter(r => r.status === 'delivered' || r.status === 'read' || r.status === 'replied').length : (breakdownCampaign.deliveredCount || 0);
              const readRecipients = breakdownCampaign.recipients ? breakdownCampaign.recipients.filter(r => r.status === 'read' || r.status === 'replied').length : (breakdownCampaign.readCount || 0);
              const repliedRecipients = breakdownCampaign.recipients ? breakdownCampaign.recipients.filter(r => r.status === 'replied').length : (breakdownCampaign.leadsCount || 0);
              const failedRecipients = breakdownCampaign.recipients ? breakdownCampaign.recipients.filter(r => r.status === 'failed').length : (breakdownCampaign.failedCount || 0);
              const queuedRecipients = breakdownCampaign.recipients ? breakdownCampaign.recipients.filter(r => r.status === 'sent').length : Math.max(0, totalRecipients - deliveredRecipients - failedRecipients);

              const deliveredPercent = totalRecipients > 0 ? Math.round((deliveredRecipients / totalRecipients) * 100) : 0;
              const queuedPercent = totalRecipients > 0 ? Math.round((queuedRecipients / totalRecipients) * 100) : 0;
              const readPercent = totalRecipients > 0 ? Math.round((readRecipients / totalRecipients) * 100) : 0;

              return (
                <>
                  {/* Modal Header */}
                  <div style={{
                    padding: '20px 24px',
                    borderBottom: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: '#f8fafc',
                  }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>
                          {breakdownCampaign.name}
                        </h3>
                        <span className="badge badge-secondary" style={{ fontSize: '0.75rem' }}>
                          Template: <code>{breakdownCampaign.templateName}</code>
                        </span>
                      </div>
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '4px 0 0 0' }}>
                        Real-time Meta Cloud API delivery lifecycle, device acknowledgements, and diagnostic logs
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setBreakdownCampaign(null)}
                      style={{
                        background: '#f1f5f9',
                        border: 'none',
                        borderRadius: '8px',
                        width: '32px',
                        height: '32px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        color: '#64748b',
                      }}
                    >
                      <X size={18} />
                    </button>
                  </div>

                  {/* Delivery Metrics Overview */}
                  <div style={{
                    padding: '16px 24px',
                    background: '#f8fafc',
                    borderBottom: '1px solid #e2e8f0',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(6, 1fr)',
                    gap: '12px',
                  }}>
                    {/* 1. Targeted */}
                    <div style={{
                      background: '#ffffff',
                      borderRadius: '12px',
                      padding: '12px 16px',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                    }}>
                      <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        Targeted
                      </div>
                      <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a', margin: '4px 0 2px 0' }}>
                        {totalRecipients}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 500 }}>
                        Total Audience
                      </div>
                    </div>

                    {/* 2. Queued in Meta */}
                    <div style={{
                      background: '#f0f9ff',
                      borderRadius: '12px',
                      padding: '12px 16px',
                      border: '1px solid #bae6fd',
                      boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                    }}>
                      <div style={{ fontSize: '0.72rem', color: '#0369a1', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        Queued in Meta
                      </div>
                      <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0284c7', margin: '4px 0 2px 0' }}>
                        {queuedRecipients}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#0369a1', fontWeight: 600 }}>
                        {queuedPercent}% in queue
                      </div>
                    </div>

                    {/* 3. Delivered */}
                    <div style={{
                      background: '#ecfdf5',
                      borderRadius: '12px',
                      padding: '12px 16px',
                      border: '1px solid #a7f3d0',
                      boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                    }}>
                      <div style={{ fontSize: '0.72rem', color: '#047857', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        Delivered
                      </div>
                      <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#059669', margin: '4px 0 2px 0' }}>
                        {deliveredRecipients}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#047857', fontWeight: 600 }}>
                        {deliveredPercent}% reached
                      </div>
                    </div>

                    {/* 4. Read */}
                    <div style={{
                      background: '#eff6ff',
                      borderRadius: '12px',
                      padding: '12px 16px',
                      border: '1px solid #bfdbfe',
                      boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                    }}>
                      <div style={{ fontSize: '0.72rem', color: '#1d4ed8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        Opened & Read
                      </div>
                      <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#2563eb', margin: '4px 0 2px 0' }}>
                        {readRecipients}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#1d4ed8', fontWeight: 600 }}>
                        {readPercent}% read
                      </div>
                    </div>

                    {/* 5. Inbound Leads */}
                    <div style={{
                      background: '#f5f3ff',
                      borderRadius: '12px',
                      padding: '12px 16px',
                      border: '1px solid #ddd6fe',
                      boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                    }}>
                      <div style={{ fontSize: '0.72rem', color: '#6d28d9', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        Inbound Leads
                      </div>
                      <div style={{ fontSize: '1.4rem', fontWeight: 800, color: '#7c3aed', margin: '4px 0 2px 0' }}>
                        {repliedRecipients}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#6d28d9', fontWeight: 600 }}>
                        {repliedRecipients} {repliedRecipients === 1 ? 'lead' : 'leads'}
                      </div>
                    </div>

                    {/* 6. Failed */}
                    <div style={{
                      background: failedRecipients > 0 ? '#fef2f2' : '#ffffff',
                      borderRadius: '12px',
                      padding: '12px 16px',
                      border: `1px solid ${failedRecipients > 0 ? '#fecaca' : '#e2e8f0'}`,
                      boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                    }}>
                      <div style={{ fontSize: '0.72rem', color: failedRecipients > 0 ? '#b91c1c' : '#64748b', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        Failed
                      </div>
                      <div style={{ fontSize: '1.4rem', fontWeight: 800, color: failedRecipients > 0 ? '#dc2626' : '#64748b', margin: '4px 0 2px 0' }}>
                        {failedRecipients}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: failedRecipients > 0 ? '#b91c1c' : '#94a3b8', fontWeight: 500 }}>
                        {failedRecipients > 0 ? `${failedRecipients} errors` : '0 errors'}
                      </div>
                    </div>
                  </div>

                  {/* Campaign Filter Tabs Bar & Search */}
                  <div style={{
                    padding: '14px 24px',
                    borderBottom: '1px solid var(--border-subtle)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    background: '#ffffff',
                  }}>
                    {/* Filter Pills */}
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => setBreakdownFilter('all')}
                        style={{
                          padding: '6px 14px',
                          borderRadius: '20px',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          border: '1px solid',
                          borderColor: breakdownFilter === 'all' ? 'var(--wa-green-dark)' : '#e2e8f0',
                          background: breakdownFilter === 'all' ? 'var(--wa-light)' : '#ffffff',
                          color: breakdownFilter === 'all' ? 'var(--wa-green-dark)' : 'var(--text-muted)',
                        }}
                      >
                        All ({totalRecipients})
                      </button>
                      <button
                        type="button"
                        onClick={() => setBreakdownFilter('replied')}
                        style={{
                          padding: '6px 14px',
                          borderRadius: '20px',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          border: '1px solid',
                          borderColor: breakdownFilter === 'replied' ? '#8b5cf6' : '#e2e8f0',
                          background: breakdownFilter === 'replied' ? '#f5f3ff' : '#ffffff',
                          color: breakdownFilter === 'replied' ? '#7c3aed' : 'var(--text-muted)',
                        }}
                      >
                        🎯 Replied / Leads ({repliedRecipients})
                      </button>
                      <button
                        type="button"
                        onClick={() => setBreakdownFilter('read')}
                        style={{
                          padding: '6px 14px',
                          borderRadius: '20px',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          border: '1px solid',
                          borderColor: breakdownFilter === 'read' ? '#3b82f6' : '#e2e8f0',
                          background: breakdownFilter === 'read' ? '#eff6ff' : '#ffffff',
                          color: breakdownFilter === 'read' ? '#1d4ed8' : 'var(--text-muted)',
                        }}
                      >
                        👁️ Read ({readRecipients})
                      </button>
                      <button
                        type="button"
                        onClick={() => setBreakdownFilter('delivered')}
                        style={{
                          padding: '6px 14px',
                          borderRadius: '20px',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          border: '1px solid',
                          borderColor: breakdownFilter === 'delivered' ? '#10b981' : '#e2e8f0',
                          background: breakdownFilter === 'delivered' ? '#ecfdf5' : '#ffffff',
                          color: breakdownFilter === 'delivered' ? '#047857' : 'var(--text-muted)',
                        }}
                      >
                        ✓ Delivered ({deliveredRecipients})
                      </button>
                      <button
                        type="button"
                        onClick={() => setBreakdownFilter('sent')}
                        style={{
                          padding: '6px 14px',
                          borderRadius: '20px',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          border: '1px solid',
                          borderColor: breakdownFilter === 'sent' ? '#0284c7' : '#e2e8f0',
                          background: breakdownFilter === 'sent' ? '#f0f9ff' : '#ffffff',
                          color: breakdownFilter === 'sent' ? '#0369a1' : 'var(--text-muted)',
                        }}
                        title="Messages dispatched to Meta Cloud API and awaiting device internet connection"
                      >
                        ⏳ Queued in Meta ({queuedRecipients})
                      </button>
                      <button
                        type="button"
                        onClick={() => setBreakdownFilter('failed')}
                        style={{
                          padding: '6px 14px',
                          borderRadius: '20px',
                          fontSize: '0.8rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          border: '1px solid',
                          borderColor: breakdownFilter === 'failed' ? '#ef4444' : '#e2e8f0',
                          background: breakdownFilter === 'failed' ? '#fef2f2' : '#ffffff',
                          color: breakdownFilter === 'failed' ? '#b91c1c' : 'var(--text-muted)',
                        }}
                      >
                        ✕ Failed ({failedRecipients})
                      </button>
                    </div>

                    {/* Search Box */}
                    <div style={{ position: 'relative', width: '220px' }}>
                      <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-dim)' }} />
                      <input
                        type="text"
                        placeholder="Search name or phone..."
                        value={breakdownSearch}
                        onChange={(e) => setBreakdownSearch(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '6px 10px 6px 30px',
                          fontSize: '0.78rem',
                          borderRadius: '6px',
                          border: '1px solid #cbd5e1',
                          outline: 'none',
                        }}
                      />
                    </div>
                  </div>
                </>
              );
            })()}

            {/* Recipients Scrollable Table */}
            <div style={{ overflowY: 'auto', flex: 1, padding: '0 24px' }}>
              {(() => {
                const list = (breakdownCampaign.recipients || []).filter((r) => {
                  if (breakdownFilter === 'replied') return r.status === 'replied';
                  if (breakdownFilter === 'read') return r.status === 'read' || r.status === 'replied';
                  if (breakdownFilter === 'delivered') return r.status === 'delivered' || r.status === 'read' || r.status === 'replied';
                  if (breakdownFilter === 'failed') return r.status === 'failed';
                  if (breakdownFilter === 'sent') return r.status === 'sent';
                  return true;
                }).filter((r) => {
                  if (!breakdownSearch.trim()) return true;
                  const q = breakdownSearch.toLowerCase();
                  return (r.name || '').toLowerCase().includes(q) || (r.phone || '').includes(q);
                });

                if (list.length === 0) {
                  return (
                    <div style={{ padding: '48px 0', textAlign: 'center', color: 'var(--text-dim)' }}>
                      No recipients matching this filter or search.
                    </div>
                  );
                }

                return (
                  <table className="custom-table" style={{ marginTop: '12px', marginBottom: '16px' }}>
                    <thead>
                      <tr>
                        <th>Recipient Contact</th>
                        <th>Phone Number</th>
                        <th>Delivery Status</th>
                        <th>Timestamp</th>
                        <th>Meta Cloud Diagnostics / Reason</th>
                      </tr>
                    </thead>
                    <tbody>
                      {list.map((r, idx) => (
                        <tr key={idx}>
                          <td>
                            <div style={{ fontWeight: 700, color: 'var(--text-main)', fontSize: '0.88rem' }}>
                              {r.name || 'Recipient'}
                            </div>
                          </td>
                          <td>
                            <code style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                              {r.phone}
                            </code>
                          </td>
                          <td>
                            {r.status === 'replied' ? (
                              <span className="badge badge-purple" style={{ fontSize: '0.74rem', background: '#f5f3ff', color: '#7c3aed', border: '1px solid #ddd6fe', fontWeight: 700 }}>
                                🎯 Replied &quot;{r.buttonClicked || 'Interested'}&quot;
                              </span>
                            ) : r.status === 'read' ? (
                              <span className="badge badge-purple" style={{ fontSize: '0.74rem' }}>
                                👁️ Read
                              </span>
                            ) : r.status === 'delivered' ? (
                              <span className="badge badge-green" style={{ fontSize: '0.74rem' }}>
                                ✓ Delivered
                              </span>
                            ) : r.status === 'sent' ? (
                              <span className="badge" style={{ background: '#e0f2fe', color: '#0369a1', border: '1px solid #bae6fd', fontSize: '0.74rem', fontWeight: 600 }}>
                                ⏳ Queued in Meta
                              </span>
                            ) : r.status === 'failed' ? (
                              <span className="badge badge-red" style={{ fontSize: '0.74rem' }}>
                                ✕ Failed
                              </span>
                            ) : (
                              <span className="badge badge-secondary" style={{ fontSize: '0.74rem' }}>
                                {r.status || 'Pending'}
                              </span>
                            )}
                          </td>
                          <td style={{ fontSize: '0.75rem', color: 'var(--text-dim)', whiteSpace: 'nowrap' }}>
                            {r.repliedAt ? `Replied: ${new Date(r.repliedAt).toLocaleTimeString()}` :
                             r.readAt ? `Read: ${new Date(r.readAt).toLocaleTimeString()}` :
                             r.deliveredAt ? `Delivered: ${new Date(r.deliveredAt).toLocaleTimeString()}` :
                             r.sentAt ? `Sent: ${new Date(r.sentAt).toLocaleTimeString()}` : '—'}
                          </td>
                          <td style={{ fontSize: '0.78rem' }}>
                            {r.status === 'replied' ? (
                              <span style={{ color: '#7c3aed', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                                <Sparkles size={13} />
                                Inbound Lead Generated! Recipient clicked &quot;{r.buttonClicked || 'I am Interested'}&quot;
                              </span>
                            ) : r.status === 'failed' ? (
                              <div style={{ padding: '6px 10px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px' }}>
                                <div style={{ fontWeight: 700, color: '#b91c1c', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                  <AlertCircle size={13} />
                                  <span>{r.error || 'Meta API delivery error'}</span>
                                  {r.errorCode && (
                                    <span style={{ fontSize: '0.7rem', background: '#fee2e2', padding: '1px 5px', borderRadius: '3px' }}>
                                      Code #{r.errorCode}
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontSize: '0.72rem', color: '#7f1d1d', marginTop: '3px' }}>
                                  💡 {explainMetaError(r.error)}
                                </div>
                              </div>
                            ) : r.status === 'delivered' || r.status === 'read' ? (
                              <span style={{ color: '#059669', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <CheckCircle2 size={13} />
                                Confirmed delivery to device via Meta Cloud API
                              </span>
                            ) : (
                              <span style={{ color: '#0284c7', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <Clock size={13} />
                                Accepted by Meta Cloud API (wamid assigned) • Waiting for phone to connect to internet
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                );
              })()}
            </div>

            {/* Modal Footer */}
            <div style={{
              padding: '16px 24px',
              borderTop: '1px solid var(--border-subtle)',
              background: '#f8fafc',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
              <div>
                {(breakdownCampaign.recipients ? breakdownCampaign.recipients.filter(r => r.status === 'failed').length : (breakdownCampaign.failedCount || 0)) > 0 && (
                  <button
                    type="button"
                    onClick={() => handleResendToFailed(breakdownCampaign.id)}
                    disabled={resending}
                    className="btn btn-primary btn-sm"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <RotateCcw size={14} />
                    <span>{resending ? 'Retrying Failed Contacts...' : `1-Click Resend to ${breakdownCampaign.recipients ? breakdownCampaign.recipients.filter(r => r.status === 'failed').length : breakdownCampaign.failedCount} Failed Contacts`}</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setBreakdownCampaign(null)}
                className="btn btn-secondary btn-sm"
              >
                Close Breakdown
              </button>
            </div>
          </div>
        </div>
      )}

      <ChangePasswordModal
        portal="developer"
        isOpen={isChangePassOpen}
        onClose={() => setIsChangePassOpen(false)}
      />
    </div>
  );
}
