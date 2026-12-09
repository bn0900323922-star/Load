import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  MoreHorizontal,
  Send,
  RotateCcw,
  Pencil,
  Trash2,
  Reply,
  Hand,
  CornerDownRight,
  X,
  Check,
  Users,
  Plus,
  ArrowLeftRight,
  Gift,
  ClipboardCheck,
  Clock,
  MapPin,
  Smile,
  Phone,
  Video,
  Smartphone,
  Lock,
  Headset,
  UserCog,
  Upload,
  Image as ImageIcon,
  Mic,
  Square,
  Tag,
  Aperture,
  MessageCircle,
  CloudSun,
  Heart,
  UserPlus,
  User,
  Volume2,
  VolumeX,
  Bell,
  BellOff,
  Loader2,
} from 'lucide-react';
import {
  AppLockInfo,
  BankServiceState,
  BubbleTheme,
  CharacterCard,
  ChatCardPayload,
  ChatMessage,
  CompanionDecor,
  CompanionOutfit,
  CustomStickerItem,
  EngineConfig,
  FamilyCardInfo,
  FixedRoutineItem,
  HeartVoiceState,
  MemoryItem,
  MessageQuote,
  MomentsPost,
  PhoneAppId,
  ScheduleItem,
  ShopOrder,
  UserLocationSnapshot,
  UserPersona,
  WalletTransaction,
  WeatherSnapshot,
  WishItem,
  WorldbookEntry,
} from '../../types';
import { BUILTIN_WECHAT_STICKERS, renderWeChatInlineText } from '../../data/wechatStickers';
import { generateRealtimeCheckinPhoto } from '../../utils/checkinCompositor';
import { buildRoleplayPrompt, cleanDialogueReply } from '../../utils/promptBuilder';
import { toCustomApiPayload } from '../../utils/apiClient';
import { playWechatSendChime } from '../../utils/sound';
import { compressImageFile } from '../../utils/imageCompress';
import { playLoadJapaneseVoice, stopLoadVoice, unlockVoicePlayback } from '../../utils/tts';
import { PhoneStatusBar } from '../PhoneStatusBar';
import { AvatarImg } from '../AvatarImg';
import { ChatCardRenderer } from './ChatCardRenderer';
import { ChatStickerPanel } from './ChatStickerPanel';
import { BankServicePanel, RechargeTarget } from './BankServicePanel';
import { MomentsPanel } from './MomentsPanel';
import {
  CheckinAskModal,
  DailyReportModal,
  LocationShareModal,
  PaymentTicketModal,
  TimedLetterModal,
} from './ChatInteractiveModals';

interface ChatAppProps {
  timeText: string;
  dateText: string;
  walletBalance: number;
  familyCard?: FamilyCardInfo;
  weatherSnapshot?: WeatherSnapshot;
  gpsLocation?: UserLocationSnapshot;
  companionOutfit?: CompanionOutfit;
  companionDecor?: CompanionDecor;
  schedules?: ScheduleItem[];
  fixedRoutines?: FixedRoutineItem[];
  pendingCheckinPrompt?: boolean;
  onClearPendingCheckinPrompt?: () => void;
  sentCheckinPhotoKeys?: string[];
  loadPhoneUnlocked?: boolean;
  characters: CharacterCard[];
  activeCharacter: CharacterCard;
  userPersona: UserPersona;
  worldbook: WorldbookEntry[];
  memories: MemoryItem[];
  allMessages: ChatMessage[];
  engine: EngineConfig;
  bubbleTheme: BubbleTheme;
  customStickers: CustomStickerItem[];
  onBack: () => void;
  onSelectCharacter: (id: string) => void;
  onCreateCharacter?: (char: CharacterCard) => void;
  onUpdateMessages: (nextAllMessages: ChatMessage[]) => void;
  onUpdateCustomStickers: (next: CustomStickerItem[]) => void;
  onUpdateBalance: (nextBalance: number) => void;
  onSpendFamilyCard?: (amount: number) => void;
  onRecordWalletTx?: (tx: Omit<WalletTransaction, 'id' | 'timestamp'>) => void;
  onAcceptProxyOrders?: (orderIds: string[]) => void;
  onOpenApp: (appId: 'character' | 'worldbook' | 'memory' | 'engine') => void;
  onStartCall?: (mode: 'video' | 'audio') => void;
  onLockApp?: (appId: PhoneAppId, reason: string) => void;
  onMarkPhotoSent?: (photoKey: string) => void;
  onCharBuyMallGift?: (query: string) => void;
  onCharRequestCheckinNotice?: (reason: string) => void;
  onCharIncomingCall?: (mode: 'video' | 'audio', openingLine: string) => void;
  onUnlockLoadPhone?: () => void;
  onOpenLoadPhone?: () => void;
  pendingUnlockAppId?: PhoneAppId | null;
  pendingUnlockLockInfo?: AppLockInfo | null;
  pendingUnlockAppLabel?: string;
  onClearPendingUnlock?: () => void;
  onUnlockApp?: (appId: PhoneAppId) => void;
  onConsumeHint?: (appId: PhoneAppId) => void;
  onMarkMessagesSeen?: () => void;
  onUserReplied?: () => void;
  onUpdateUserPersona: (next: UserPersona) => void;
  bankService: BankServiceState;
  walletTransactions: WalletTransaction[];
  onUpdateBankService: (next: BankServiceState) => void;
  onBankRecharge: (target: RechargeTarget, amount: number) => void;
  onBankUnbindFamilyCard: () => void;
  onBankRebindFamilyCard: () => void;
  chatWallpaper?: string;
  onUpdateChatWallpaper?: (next: string) => void;
  autoPlayVoice?: boolean;
  onToggleAutoPlayVoice?: () => void;
  shopOrders?: ShopOrder[];
  wishes?: WishItem[];
  disableLoadNotifications?: boolean;
  onToggleDisableLoadNotifications?: () => void;
  listeningMusic?: {
    title: string;
    artist: string;
    isPlaying: boolean;
    currentTimeSec?: number;
    durationSec?: number;
  };
  userRemarkByChar?: string;
  onUpdateCharacterRemark?: (charId: string, remark: string) => void;
  onUpdateUserRemarkByChar?: (charId: string, remark: string) => void;
  moments?: MomentsPost[];
  momentsCoverImage?: string;
  onUpdateMoments?: (next: MomentsPost[]) => void;
  onUpdateMomentsCoverImage?: (nextCover: string) => void;
  onOpenMoments?: () => void;
  heartVoice?: HeartVoiceState;
  onUpdateHeartVoice?: (next: HeartVoiceState) => void;
  usedMomentPhotoKeys?: string[];
  onMarkMomentPhotoUsed?: (photoKey: string) => void;
}

const CHAT_WALLPAPER_PRESETS: Array<{ id: string; label: string; value: string; thumb?: string }> = [
  { id: 'default', label: '纯黑极简', value: '' },
  {
    id: 'obsidian_silk',
    label: '深空碳黑',
    value: 'linear-gradient(180deg, #09090b 0%, #111115 100%)',
  },
  {
    id: 'midnight_blue',
    label: '微雨午夜',
    value: 'linear-gradient(180deg, #05070d 0%, #0d1322 100%)',
  },
  {
    id: 'home_kt1',
    label: '空盒子 · 客厅',
    value: '/assets/images/emptybox_home_kt1_1796621336561.jpg',
    thumb: '/assets/images/emptybox_home_kt1_1796621336561.jpg',
  },
  {
    id: 'bedroom',
    label: '空盒子 · 卧室',
    value: '/assets/images/emptybox_bedroom_quiet_1796621336088.jpg',
    thumb: '/assets/images/emptybox_bedroom_quiet_1796621336088.jpg',
  },
  {
    id: 'street_dusk',
    label: '空盒子 · 街道',
    value: '/assets/images/emptybox_street_dusk_1796621336324.jpg',
    thumb: '/assets/images/emptybox_street_dusk_1796621336324.jpg',
  },
  {
    id: 'sunlit_overpass',
    label: '空盒子 · 天桥',
    value: '/assets/images/emptybox_sunlit_overpass_1796621337218.jpg',
    thumb: '/assets/images/emptybox_sunlit_overpass_1796621337218.jpg',
  },
];

function formatMessageTime(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const now = new Date();
  const isToday =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (isToday) return `${hh}:${mm}`;
  return `${d.getMonth() + 1}月${d.getDate()}日 ${hh}:${mm}`;
}

function findBuiltinSticker(rawLabel: string) {
  const clean = rawLabel.trim();
  const exact = BUILTIN_WECHAT_STICKERS.find(
    (b) => b.label === clean || b.key === clean
  );
  if (exact) return exact;
  const fuzzy = BUILTIN_WECHAT_STICKERS.find(
    (b) => b.label.includes(clean) || clean.includes(b.label)
  );
  if (fuzzy) return fuzzy;
  if (clean.includes('盯')) return BUILTIN_WECHAT_STICKERS.find((b) => b.key === 'meme_stare')!;
  if (clean.includes('忍') || clean.includes('无语'))
    return BUILTIN_WECHAT_STICKERS.find((b) => b.key === 'meme_hold_back')!;
  if (clean.includes('委屈')) return BUILTIN_WECHAT_STICKERS.find((b) => b.key === 'wronged')!;
  if (clean.includes('摸')) return BUILTIN_WECHAT_STICKERS.find((b) => b.key === 'pat_head')!;
  if (clean.includes('猫')) return BUILTIN_WECHAT_STICKERS.find((b) => b.key === 'meme_cat_sigh')!;
  if (clean.includes('晚安') || clean.includes('睡'))
    return BUILTIN_WECHAT_STICKERS.find((b) => b.key === 'goodnight')!;
  if (clean.includes('观察') || clean.includes('偷看'))
    return BUILTIN_WECHAT_STICKERS.find((b) => b.key === 'meme_secret_watch')!;
  return BUILTIN_WECHAT_STICKERS[0];
}

const PRESET_IMPORT_CHARACTERS: Array<Omit<CharacterCard, 'id'>> = [
  {
    name: '林砚',
    nickname: '林砚',
    avatar: '',
    relationship: '合租室友 · 建筑设计师',
    statusText: '在画图，咖啡快凉了',
    lockQuote: '门没锁，回来记得带伞。',
    persona:
      '26岁青年建筑师，脾气温和细致，习惯把日常小事都记在心里，嘴上克制但行动力很强，喜欢留一盏玄关灯等你回家。',
    speechStyle: '温柔从容、口语自然，偶尔带点打趣，不浮夸不啰嗦。',
    exampleDialogue: '',
    tabooRules: '禁止出戏，不要自称AI；禁止输出括号（）或星号*动作描写，只用纯对话回复。',
    firstMessage: '',
  },
  {
    name: '顾知行',
    nickname: '顾知行',
    avatar: '',
    relationship: '清冷毒舌学长',
    statusText: '图书馆三楼靠窗',
    lockQuote: '少熬夜，别等头疼了才找我。',
    persona:
      '医学院研究生学长，外表冷静挑剔、说话简练毒舌，实际护短到骨子里，总默默替你兜底收拾烂摊子。',
    speechStyle: '干脆利落，略带调侃与隐晦关心，句子偏短。',
    exampleDialogue: '',
    tabooRules: '禁止出戏，不要自称AI；禁止输出括号（）或星号*动作描写，只用纯对话回复。',
    firstMessage: '',
  },
  {
    name: '陆寻',
    nickname: '陆寻',
    avatar: '',
    relationship: '直球邻家发小',
    statusText: '刚打完球路过便利店',
    lockQuote: '想吃什么直接说，我顺路买。',
    persona:
      '从小一起长大的邻家发小，性格坦率热忱、护着你几乎成了本能，藏不住情绪，高兴还是吃醋全写在脸上。',
    speechStyle: '直球自然、鲜活口语化，像平时随时发语音微信的好友。',
    exampleDialogue: '',
    tabooRules: '禁止出戏，不要自称AI；禁止输出括号（）或星号*动作描写，只用纯对话回复。',
    firstMessage: '',
  },
];

function splitBilingualWechatBubble(rawText: string, explicitJa?: string): {
  jaText?: string;
  zhText: string;
} {
  const cleanedRaw = cleanDialogueReply(rawText) || rawText.trim();
  const parts = cleanedRaw.split(/\r?\n\s*-{3,}\s*\r?\n|\s+-{3,}\s+/);
  const hasKana = (s: string) => /[\u3040-\u30ff]/.test(s);
  const hasHanzi = (s: string) => /[\u4e00-\u9fa5]/.test(s);

  const normalizePair = (first: string, second: string): { jaText?: string; zhText: string } => {
    const a = first.replace(/。+$/g, '').trim();
    const b = second.replace(/。+$/g, '').trim();
    if (!a) return { zhText: b };
    if (!b) return { zhText: a };
    // Identical or near-identical duplicate
    if (a.replace(/\s+/g, '') === b.replace(/\s+/g, '')) {
      return { zhText: a };
    }
    const aKana = hasKana(a);
    const bKana = hasKana(b);
    const aHanzi = hasHanzi(a);
    const bHanzi = hasHanzi(b);
    // Swapped order: Chinese on top, Japanese on bottom -> auto-fix to JP top, ZH bottom
    if (!aKana && aHanzi && bKana) {
      return { jaText: b, zhText: a };
    }
    // Normal order: Japanese on top, Chinese on bottom
    if (aKana && !bKana && bHanzi) {
      return { jaText: a, zhText: b };
    }
    // Double Chinese (neither contains kana) -> show single clean Chinese line, never duplicate
    if (!aKana && !bKana) {
      return { zhText: b.length >= a.length ? b : a };
    }
    // Double Japanese (both contain kana) -> only keep single line so we never render double-Japanese
    if (aKana && bKana) {
      return { zhText: a };
    }
    return { jaText: a, zhText: b };
  };

  if (explicitJa && explicitJa.trim()) {
    const exp = explicitJa.trim();
    if (parts.length >= 2) {
      const zhPart = parts.slice(1).join('\n').trim();
      if (zhPart) {
        return normalizePair(exp, zhPart);
      }
    }
    if (hasKana(exp)) {
      return normalizePair(exp, cleanedRaw);
    }
  }
  if (parts.length >= 2) {
    const jaPart = parts[0].trim();
    const zhPart = parts.slice(1).join('\n').trim();
    if (jaPart && zhPart) {
      return normalizePair(jaPart, zhPart);
    }
  }
  const lines = cleanedRaw
    .split(/\r?\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length >= 2) {
    const splitIdx = lines.findIndex((l) => hasHanzi(l) && !hasKana(l));
    if (splitIdx > 0 && lines.slice(0, splitIdx).some(hasKana)) {
      return normalizePair(lines.slice(0, splitIdx).join(' '), lines.slice(splitIdx).join('\n'));
    }
    // Check reversed lines (ZH top, JP bottom)
    const revIdx = lines.findIndex((l) => hasKana(l));
    if (revIdx > 0 && lines.slice(0, revIdx).every((l) => hasHanzi(l) && !hasKana(l))) {
      return normalizePair(lines.slice(revIdx).join(' '), lines.slice(0, revIdx).join('\n'));
    }
  }
  return { zhText: cleanedRaw };
}

function splitSingleSentences(text: string): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  const lines = normalized
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const results: string[] = [];
  for (const line of lines) {
    const matches = line.match(/(?:[^。！？!?]*[。！？!?]+[」』”）】~～…]*)|(?:[^。！？!?]+$)/g);
    if (matches && matches.length > 0) {
      for (const m of matches) {
        const trimmed = m.trim();
        if (trimmed) results.push(trimmed);
      }
    } else {
      results.push(line);
    }
  }
  return results;
}

function expandWechatTextToSingleSentenceBubbles(
  rawChunk: string
): Array<{ zhText: string; jaText?: string }> {
  const parsed = splitBilingualWechatBubble(rawChunk);
  const zhSents = splitSingleSentences(parsed.zhText);
  if (!parsed.jaText) {
    return (zhSents.length > 0 ? zhSents : [parsed.zhText])
      .map((zh) => zh.trim())
      .filter(Boolean)
      .map((zh) => ({ zhText: zh }));
  }
  const jaSents = splitSingleSentences(parsed.jaText);
  if (zhSents.length <= 1 && jaSents.length <= 1) {
    return [{ jaText: parsed.jaText, zhText: parsed.zhText }];
  }
  if (
    jaSents.length === zhSents.length &&
    jaSents.every(Boolean) &&
    zhSents.every(Boolean)
  ) {
    return zhSents.map((zh, idx) => ({ jaText: jaSents[idx], zhText: zh }));
  }
  if (jaSents.length < zhSents.length) {
    const commaParts = parsed.jaText
      .split(/、+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (commaParts.length === zhSents.length && commaParts.every(Boolean)) {
      return zhSents.map((zh, idx) => ({ jaText: commaParts[idx], zhText: zh }));
    }
  } else {
    const zhCommaParts = parsed.zhText
      .split(/[，,、]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (zhCommaParts.length === jaSents.length && zhCommaParts.every(Boolean)) {
      return jaSents.map((ja, idx) => ({ jaText: ja, zhText: zhCommaParts[idx] }));
    }
  }
  // Never split into separate bubbles if Japanese and Chinese sentences do not pair 1:1
  return [{ jaText: parsed.jaText, zhText: parsed.zhText }];
}

export const ChatApp: React.FC<ChatAppProps> = ({
  timeText,
  dateText,
  walletBalance,
  familyCard,
  weatherSnapshot,
  gpsLocation,
  companionOutfit = 'casual',
  companionDecor = 'pure_black',
  schedules = [],
  fixedRoutines = [],
  pendingCheckinPrompt = false,
  onClearPendingCheckinPrompt,
  sentCheckinPhotoKeys = [],
  loadPhoneUnlocked = false,
  characters,
  activeCharacter,
  userPersona,
  worldbook,
  memories,
  allMessages,
  engine,
  bubbleTheme,
  customStickers,
  onBack,
  onSelectCharacter,
  onCreateCharacter,
  onUpdateMessages,
  onUpdateCustomStickers,
  onUpdateBalance,
  onSpendFamilyCard,
  onRecordWalletTx,
  onAcceptProxyOrders,
  onOpenApp,
  onStartCall,
  onLockApp,
  onMarkPhotoSent,
  onCharBuyMallGift,
  onCharRequestCheckinNotice,
  onCharIncomingCall,
  onUnlockLoadPhone,
  onOpenLoadPhone,
  pendingUnlockAppId,
  pendingUnlockLockInfo,
  pendingUnlockAppLabel,
  onClearPendingUnlock,
  onUnlockApp,
  onMarkMessagesSeen,
  onUserReplied,
  onUpdateUserPersona,
  bankService,
  walletTransactions,
  onUpdateBankService,
  onBankRecharge,
  onBankUnbindFamilyCard,
  onBankRebindFamilyCard,
  chatWallpaper = '',
  onUpdateChatWallpaper,
  autoPlayVoice = true,
  onToggleAutoPlayVoice,
  shopOrders = [],
  wishes = [],
  disableLoadNotifications = false,
  onToggleDisableLoadNotifications,
  listeningMusic,
  userRemarkByChar = '',
  onUpdateCharacterRemark,
  onUpdateUserRemarkByChar,
  moments = [],
  momentsCoverImage,
  onUpdateMoments,
  onUpdateMomentsCoverImage,
  heartVoice,
  onUpdateHeartVoice,
  usedMomentPhotoKeys = [],
  onMarkMomentPhotoUsed,
}) => {
  const [viewMode, setViewMode] = useState<'list' | 'moments' | 'add' | 'profile' | 'thread'>(() =>
    pendingCheckinPrompt || pendingUnlockAppId ? 'thread' : 'list'
  );
  const [activeContact, setActiveContact] = useState<'character' | 'bank_service'>('character');
  const [showPersonaModal, setShowPersonaModal] = useState(false);
  const [showWallpaperModal, setShowWallpaperModal] = useState(false);
  const [showRemarkModal, setShowRemarkModal] = useState(false);
  const [draftCharRemark, setDraftCharRemark] = useState(activeCharacter.remark || '');
  const [playingVoiceMsgId, setPlayingVoiceMsgId] = useState<string | null>(null);
  const [loadingVoiceMsgId, setLoadingVoiceMsgId] = useState<string | null>(null);
  const [voiceErrors, setVoiceErrors] = useState<Record<string, string>>({});
  const autoTriggeredVoiceIdsRef = useRef<Set<string>>(new Set());
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const voiceRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceStreamRef = useRef<MediaStream | null>(null);
  const voiceChunksRef = useRef<Blob[]>([]);
  const voiceRecordStartRef = useRef<number>(0);
  const wallpaperInputRef = useRef<HTMLInputElement>(null);
  const [draftPersonaName, setDraftPersonaName] = useState(userPersona.name);
  const [draftPersonaAvatar, setDraftPersonaAvatar] = useState(userPersona.avatar);
  const [draftPersonaDesc, setDraftPersonaDesc] = useState(userPersona.description);
  const personaFileInputRef = useRef<HTMLInputElement>(null);
  const profileAvatarInputRef = useRef<HTMLInputElement>(null);
  const [profileSavedToast, setProfileSavedToast] = useState(false);

  const [addMode, setAddMode] = useState<'import' | 'custom'>('import');
  const [customName, setCustomName] = useState('');
  const [customNickname, setCustomNickname] = useState('');
  const [customRelation, setCustomRelation] = useState('朋友');
  const [customAvatar, setCustomAvatar] = useState('');
  const [customPersona, setCustomPersona] = useState('');
  const [customSpeechStyle, setCustomSpeechStyle] = useState('自然口语，像平时发微信一样聊天。');
  const [customFirstMsg, setCustomFirstMsg] = useState('');
  const addAvatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (viewMode === 'profile') {
      setDraftPersonaName(userPersona.name);
      setDraftPersonaAvatar(userPersona.avatar);
      setDraftPersonaDesc(userPersona.description);
    }
  }, [viewMode, userPersona]);

  const displayCharName = activeCharacter.remark || activeCharacter.nickname || activeCharacter.name;

  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');
  const [failedSnapshot, setFailedSnapshot] = useState<ChatMessage[] | null>(null);
  const [quoteTo, setQuoteTo] = useState<MessageQuote | null>(null);
  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(null);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [showMenu, setShowMenu] = useState(false);
  const [showCallPicker, setShowCallPicker] = useState(false);
  const [showCharSwitcher, setShowCharSwitcher] = useState(false);
  const [showPlusTray, setShowPlusTray] = useState(false);
  const [showStickerTray, setShowStickerTray] = useState(false);
  const [checkinAsk, setCheckinAsk] = useState<{ reason?: string } | null>(null);
  const [lastCheckinReason, setLastCheckinReason] = useState<string>('');
  const [activeModal, setActiveModal] = useState<
    null | 'transfer' | 'red_packet' | 'report' | 'timed_letter' | 'location'
  >(null);
  const [userNudgeText, setUserNudgeText] = useState<string>(() => {
    try {
      return localStorage.getItem('xiaoshouji_user_nudge_v1') || '';
    } catch {
      return '';
    }
  });
  const [showNudgeModal, setShowNudgeModal] = useState(false);
  const [draftUserNudge, setDraftUserNudge] = useState('');
  const [pendingBatchCount, setPendingBatchCount] = useState(0);

  const listEndRef = useRef<HTMLDivElement>(null);
  const mountedAtRef = useRef<number>(Date.now());
  const lastActivityAtRef = useRef<number>(Date.now());
  const nextProactiveDelayMsRef = useRef<number>((30 + Math.random() * 25) * 60 * 1000);
  const proactiveCountRef = useRef<number>(0);
  const heartVoiceTurnCounterRef = useRef<number>(0);
  const sessionSentPhotosRef = useRef<string[]>(sentCheckinPhotoKeys);
  sessionSentPhotosRef.current = sentCheckinPhotoKeys;

  const allMessagesRef = useRef<ChatMessage[]>(allMessages);
  allMessagesRef.current = allMessages;
  const isTypingRef = useRef<boolean>(isTyping);
  isTypingRef.current = isTyping;
  const unmountedRef = useRef<boolean>(false);
  const inputValueRef = useRef<string>(input);
  inputValueRef.current = input;
  const pendingUnreadCountRef = useRef<number>(0);
  const replyDebounceTimerRef = useRef<number | null>(null);
  const avatarLongPressTimerRef = useRef<number | null>(null);
  const pendingUnlockBaselineRef = useRef<{ appId: PhoneAppId | null; userMsgCount: number }>({
    appId: null,
    userMsgCount: 0,
  });

  const charMessages = allMessages.filter((m) => m.characterId === activeCharacter.id);

  const clearReplyDebounce = () => {
    if (replyDebounceTimerRef.current) {
      window.clearTimeout(replyDebounceTimerRef.current);
      replyDebounceTimerRef.current = null;
    }
  };

  const scheduleReplyDebounce = (delayMs = 5000) => {
    clearReplyDebounce();
    if (pendingUnreadCountRef.current <= 0) return;
    if (inputValueRef.current.trim().length > 0) return;
    replyDebounceTimerRef.current = window.setTimeout(() => {
      replyDebounceTimerRef.current = null;
      if (isTypingRef.current || pendingUnreadCountRef.current <= 0) return;
      if (inputValueRef.current.trim().length > 0) return;
      const count = pendingUnreadCountRef.current;
      pendingUnreadCountRef.current = 0;
      setPendingBatchCount(0);
      const batchCue =
        count > 1
          ? `[提示：用户刚刚连续发了 ${count} 条消息给你，请你务必把这 ${count} 条消息的内容全部完整读完后再统一自然回应，不要漏掉任何一句！]`
          : undefined;
      void requestCharacterReply(allMessagesRef.current, batchCue);
    }, delayMs);
  };

  // Mark Load's latest message as seen whenever user views this chat window
  useEffect(() => {
    const last = charMessages[charMessages.length - 1];
    if (last && last.sender === 'character') {
      onMarkMessagesSeen?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [charMessages.length, activeCharacter.id]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [charMessages.length, isTyping, activeCharacter.id]);

  useEffect(() => {
    if (pendingCheckinPrompt) {
      setActiveContact('character');
      setViewMode('thread');
      setCheckinAsk({ reason: '你刚才在忙什么？拍张照或简单描述给我看。' });
      onClearPendingCheckinPrompt?.();
    }
  }, [pendingCheckinPrompt, onClearPendingCheckinPrompt]);

  useEffect(() => {
    if (pendingUnlockAppId) {
      setActiveContact('character');
      setViewMode('thread');
      if (pendingUnlockBaselineRef.current.appId !== pendingUnlockAppId) {
        const baseCount = allMessagesRef.current.filter(
          (m) => m.characterId === activeCharacter.id && m.sender === 'user'
        ).length;
        pendingUnlockBaselineRef.current = {
          appId: pendingUnlockAppId,
          userMsgCount: baseCount,
        };
      }
    } else {
      pendingUnlockBaselineRef.current = { appId: null, userMsgCount: 0 };
    }
  }, [pendingUnlockAppId, activeCharacter.id]);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      stopLoadVoice();
      if (replyDebounceTimerRef.current) {
        window.clearTimeout(replyDebounceTimerRef.current);
      }
      if (avatarLongPressTimerRef.current) {
        window.clearTimeout(avatarLongPressTimerRef.current);
      }
      if (voiceRecorderRef.current && voiceRecorderRef.current.state !== 'inactive') {
        try {
          voiceRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (voiceStreamRef.current) {
        voiceStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const handlePlayVoiceCard = async (
    msgId: string,
    card: ChatCardPayload,
    forceRefresh = false
  ) => {
    unlockVoicePlayback();
    if (loadingVoiceMsgId === msgId) {
      return;
    }
    if (playingVoiceMsgId === msgId && !forceRefresh) {
      stopLoadVoice();
      setPlayingVoiceMsgId(null);
      return;
    }
    const ja = String(card.voiceJaText || '').trim();
    const zh = String(card.voiceZhText || '').trim();
    if (!ja && !zh) return;
    const validJa = /[\u3040-\u30ff]/.test(ja) ? ja : '';

    setVoiceErrors((prev) => {
      if (!prev[msgId]) return prev;
      const next = { ...prev };
      delete next[msgId];
      return next;
    });
    setLoadingVoiceMsgId(msgId);

    try {
      const res = await playLoadJapaneseVoice({
        text: zh || ja,
        japaneseText: validJa || undefined,
        voiceMode: card.voiceKind || 'speech',
        voiceProfile: 'wechat',
        characterName: activeCharacter.name,
        engine,
        dedupeKey: msgId,
        forceRefresh,
        onLoadingChange: (loading) => {
          setLoadingVoiceMsgId((curr) => (loading ? msgId : curr === msgId ? null : curr));
        },
        onStart: () => {
          setLoadingVoiceMsgId((curr) => (curr === msgId ? null : curr));
          setPlayingVoiceMsgId(msgId);
        },
        onEnd: () => {
          setLoadingVoiceMsgId((curr) => (curr === msgId ? null : curr));
          setPlayingVoiceMsgId((curr) => (curr === msgId ? null : curr));
        },
        onError: (errMsg) => {
          setLoadingVoiceMsgId((curr) => (curr === msgId ? null : curr));
          setPlayingVoiceMsgId((curr) => (curr === msgId ? null : curr));
          setVoiceErrors((prev) => ({
            ...prev,
            [msgId]: errMsg || '语音生成失败，请重试',
          }));
        },
      });
      if (!res.played && !res.deduped && res.error) {
        setVoiceErrors((prev) => ({
          ...prev,
          [msgId]: res.error || '语音生成失败，请重试',
        }));
      }
    } catch (err) {
      setPlayingVoiceMsgId((curr) => (curr === msgId ? null : curr));
      setVoiceErrors((prev) => ({
        ...prev,
        [msgId]: err instanceof Error ? err.message : '语音生成失败，请重试',
      }));
    } finally {
      setLoadingVoiceMsgId((curr) => (curr === msgId ? null : curr));
    }
  };

  useEffect(() => {
    setDraftPersonaName(userPersona.name);
    setDraftPersonaAvatar(userPersona.avatar);
    setDraftPersonaDesc(userPersona.description);
  }, [userPersona.name, userPersona.avatar, userPersona.description]);

  const isOnline = true;

  const userBubbleClass =
    bubbleTheme === 'wechat'
      ? 'bg-[#95EC69] text-stone-900 rounded-2xl rounded-tr-xs px-3.5 py-2.5 shadow-2xs'
      : bubbleTheme === 'slate'
      ? 'bg-slate-700 text-white rounded-2xl rounded-tr-xs px-3.5 py-2.5 shadow-2xs'
      : bubbleTheme === 'mist'
      ? 'bg-stone-200 text-stone-900 rounded-2xl rounded-tr-xs px-3.5 py-2.5 shadow-2xs'
      : 'bg-[#EAF8C6] text-stone-900 rounded-2xl rounded-tr-xs px-3.5 py-2.5 border border-[#d6e8ad] shadow-2xs';

  const charBubbleClass =
    'bg-white text-stone-900 rounded-2xl rounded-tl-xs px-3.5 py-2.5 border border-stone-200/80 shadow-xs';

  const requestCharacterReply = async (
    messagesSnapshot: ChatMessage[],
    proactiveCue?: string
  ) => {
    setIsTyping(true);
    setErrorBanner('');
    setFailedSnapshot(null);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 25000);

    const coaxUserTurns =
      pendingUnlockAppId && pendingUnlockBaselineRef.current.appId === pendingUnlockAppId
        ? Math.max(
            0,
            messagesSnapshot.filter(
              (m) => m.characterId === activeCharacter.id && m.sender === 'user'
            ).length - pendingUnlockBaselineRef.current.userMsgCount
          )
        : 0;

    try {
      const assembled = buildRoleplayPrompt(
        activeCharacter,
        userPersona,
        worldbook,
        memories,
        messagesSnapshot,
        engine,
        '',
        {
          weatherSnapshot,
          gpsLocation,
          schedules,
          fixedRoutines,
          wishes,
          disableLoadNotifications,
          listeningMusic,
          charRemarkForUser: userRemarkByChar,
          pendingUnlockContext:
            pendingUnlockAppId && pendingUnlockLockInfo
              ? {
                  appLabel: pendingUnlockAppLabel || pendingUnlockAppId,
                  question: pendingUnlockLockInfo.question || pendingUnlockLockInfo.reason,
                  hintsRemaining: Math.max(
                    0,
                    pendingUnlockLockInfo.maxHints - pendingUnlockLockInfo.hintsUsed
                  ),
                  hardCoax: Boolean(pendingUnlockLockInfo.hardCoax),
                  coaxUserTurns,
                }
              : undefined,
        }
      );

      const baseHistory =
        assembled.historyPayload.length > 0
          ? assembled.historyPayload
          : [
              {
                role: 'user' as const,
                text: `（${userPersona.name} 刚刚点开了和你的微信聊天窗口）`,
              },
            ];

      const payloadHistory = proactiveCue
        ? [...baseHistory, { role: 'user' as const, text: proactiveCue }]
        : baseHistory;

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: assembled.systemInstruction,
          history: payloadHistory,
          thinkingLevel: engine.thinkingLevel,
          bilingualWechat: true,
          customConfig: toCustomApiPayload(engine),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '对方暂时没收到消息，请稍后重试');
      }

      const rawReplyRaw = String(data.reply || '').trim();
      if (!rawReplyRaw) {
        throw new Error('对方没有发来有效文字，请点击重试');
      }

      const lockMatch = rawReplyRaw.match(/\[锁App[:：]([a-zA-Z_]+)[:：]([^\]]+)\]/);
      if (lockMatch && onLockApp) {
        const targetApp = lockMatch[1].trim().toLowerCase() as PhoneAppId;
        const reason = lockMatch[2].trim();
        if (['shop', 'browser', 'game', 'diary', 'wallet', 'schedule', 'memory', 'forum'].includes(targetApp)) {
          onLockApp(targetApp, reason || '先锁起来，乖乖来求我才给你开。');
        }
      }

      const shouldUnlockInWechat =
        Boolean(pendingUnlockAppId && onUnlockApp) &&
        (/\[解锁\]/.test(rawReplyRaw) || coaxUserTurns >= 3);
      if (shouldUnlockInWechat && pendingUnlockAppId && onUnlockApp) {
        onUnlockApp(pendingUnlockAppId);
        onClearPendingUnlock?.();
      }

      const giftMatch = rawReplyRaw.match(/\[买礼物[:：]([^\]]+)\]/);
      if (giftMatch && onCharBuyMallGift) {
        onCharBuyMallGift(giftMatch[1].trim());
      }

      const reportNoticeMatch = rawReplyRaw.match(/\[要报备[:：]([^\]]+)\]/);
      if (reportNoticeMatch) {
        const askReason = reportNoticeMatch[1].trim();
        setLastCheckinReason(askReason || '拍张照或描述一下你现在的状态吧');
        setCheckinAsk({
          reason: askReason || '拍张照或描述一下你现在的状态吧',
        });
        onCharRequestCheckinNotice?.(askReason);
      }

      const wantsVideoCall = /\[发起视频\]/.test(rawReplyRaw);
      const wantsAudioCall = /\[发起语音\]/.test(rawReplyRaw);
      if (/\[给查手机\]/.test(rawReplyRaw)) {
        onUnlockLoadPhone?.();
      }

      const remarkMatch = rawReplyRaw.match(/\[改备注[:：]([^\]]+)\]/);
      const parsedNewRemark = remarkMatch ? remarkMatch[1].trim().slice(0, 24) : '';
      if (parsedNewRemark && onUpdateUserRemarkByChar) {
        onUpdateUserRemarkByChar(activeCharacter.id, parsedNewRemark);
      }

      const lastUserMsgInSnap = [...messagesSnapshot]
        .reverse()
        .find((m) => m.characterId === activeCharacter.id && m.sender === 'user');
      const userAskedRemarkScreenshot = Boolean(
        lastUserMsgInSnap?.text &&
          /(备注.*(截图|截个图|截屏|拍给我|发我看看)|(截图|截个图|截屏).*备注)/.test(
            lastUserMsgInSnap.text
          )
      );
      const wantsRemarkScreenshot = /\[备注截图\]/.test(rawReplyRaw) || userAskedRemarkScreenshot;
      const charNudgeMatch = rawReplyRaw.match(/\[拍一拍[:：](你|我|自己|用户)\]/);
      const charNudgeTarget = charNudgeMatch ? charNudgeMatch[1] : null;

      const rawReply =
        rawReplyRaw
          .replace(/\[催回(?:[:：]\d+)?\]/g, '')
          .replace(/\[锁App[:：][^\]]+\]/g, '')
          .replace(/\[解锁\]/g, '')
          .replace(/\[买礼物[:：][^\]]+\]/g, '')
          .replace(/\[要报备[:：][^\]]+\]/g, '')
          .replace(/\[发起(?:视频|语音)\]/g, '')
          .replace(/\[给查手机\]/g, '')
          .replace(/\[改备注[:：][^\]]+\]/g, '')
          .replace(/\[备注截图\]/g, '')
          .replace(/\[拍一拍[:：][^\]]+\]/g, '')
          .trim() || rawReplyRaw;

      const splitParts = rawReply
        .split(/\|\|\|/)
        .map((s) => s.trim())
        .filter(Boolean);

      const isPlainSeg = (s: string) =>
        !/^\[[^\]]+\]$/.test(s) &&
        !s.includes('[发语音') &&
        !s.includes('[照片') &&
        !s.includes('[贴纸');
      const hasKanaSeg = (s: string) => /[\u3040-\u30ff]/.test(s);
      const hasHanziSeg = (s: string) => /[\u4e00-\u9fa5]/.test(s);

      // Merge adjacent Japanese + Chinese segments back together if split across "|||"
      const mergedParts: string[] = [];
      for (let idx = 0; idx < splitParts.length; idx++) {
        const cur = splitParts[idx];
        const next = splitParts[idx + 1];
        if (
          next &&
          isPlainSeg(cur) &&
          isPlainSeg(next) &&
          !/-{3,}/.test(cur) &&
          hasKanaSeg(cur) &&
          (/^-+\s*/.test(next) || (hasHanziSeg(next) && !hasKanaSeg(next)))
        ) {
          mergedParts.push(`${cur}\n---\n${next.replace(/^-+\s*/, '').trim()}`);
          idx += 1;
          continue;
        }
        mergedParts.push(cur);
      }

      const splitRaw = mergedParts.slice(0, 4);

      const rawChunks =
        engine.rpStyle === 'wechat_casual'
          ? splitRaw.map((s) => cleanDialogueReply(s)).filter(Boolean)
          : splitRaw;

      // Tokenize inline [贴纸:...], [照片:...], and [发语音:...] into standalone bubbles,
      // and split plain text into strictly 1 sentence per bubble (max 4 bubbles total).
      const tokenizedChunks = rawChunks.flatMap((seg) =>
        seg
          .split(/(\[(?:贴纸|照片|发语音)[:：][^\]]+\])/g)
          .map((part) => part.trim())
          .filter(Boolean)
      );

      type NormalizedReplyBubble =
        | { kind: 'sticker'; label: string }
        | { kind: 'photo'; scene: string }
        | { kind: 'voice'; cat: string; jaText: string; zhText: string; title?: string }
        | { kind: 'text'; zhText: string; jaText?: string };

      const normalizedBubbles: NormalizedReplyBubble[] = [];
      for (const chunk of tokenizedChunks) {
        const stickerMatch = chunk.match(/^\[贴纸[:：]([^\]]+)\]$/);
        const photoMatch = chunk.match(/^\[照片[:：]([^\]]+)\]$/);
        const voiceMatch = chunk.match(
          /^\[发语音[:：]([^:：\]]+)[:：]([^|\]]+)\|([^|\]]+)(?:\|([^\]]+))?\]$/
        );
        if (stickerMatch) {
          normalizedBubbles.push({ kind: 'sticker', label: stickerMatch[1] });
        } else if (photoMatch) {
          normalizedBubbles.push({ kind: 'photo', scene: photoMatch[1].trim() });
        } else if (voiceMatch) {
          normalizedBubbles.push({
            kind: 'voice',
            cat: voiceMatch[1].trim(),
            jaText: voiceMatch[2].trim(),
            zhText: voiceMatch[3].trim(),
            title: (voiceMatch[4] || '').trim() || undefined,
          });
        } else {
          const cleanedText = chunk
            .replace(/\[贴纸[:：][^\]]*\]?/g, '')
            .replace(/\[照片[:：][^\]]*\]?/g, '')
            .replace(/\[发语音[:：][^\]]*\]?/g, '')
            .trim();
          if (cleanedText) {
            const expanded = expandWechatTextToSingleSentenceBubbles(cleanedText);
            for (const item of expanded) {
              normalizedBubbles.push({
                kind: 'text',
                zhText: item.zhText,
                jaText: item.jaText,
              });
            }
          }
        }
      }

      const finalBubbles = normalizedBubbles.slice(0, 4);

      // Mark pending transfers, red packets, and pay_requests for this character as accepted upon reply
      const acceptedOrderIds: string[] = [];
      const updatedBaseMessages = messagesSnapshot.map((m) => {
        if (
          m.characterId === activeCharacter.id &&
          m.card &&
          (m.card.kind === 'transfer' ||
            m.card.kind === 'red_packet' ||
            m.card.kind === 'pay_request') &&
          m.card.status === 'pending'
        ) {
          if (m.card.kind === 'pay_request' && m.card.orderId) {
            acceptedOrderIds.push(m.card.orderId);
          }
          return { ...m, card: { ...m.card, status: 'accepted' as const } };
        }
        return m;
      });
      allMessagesRef.current = updatedBaseMessages;
      onUpdateMessages(updatedBaseMessages);

      if (acceptedOrderIds.length > 0) {
        onAcceptProxyOrders?.(acceptedOrderIds);
      }

      const appendMessageSafely = (newMsg: ChatMessage) => {
        if (allMessagesRef.current.some((m) => m.id === newMsg.id)) return;
        const next = [...allMessagesRef.current, newMsg];
        allMessagesRef.current = next;
        onUpdateMessages(next);
      };

      const playBubbleSyncedAndAwaitEnd = async (opts: {
        msgId: string;
        text: string;
        japaneseText?: string;
        voiceMode?: 'speech' | 'singing' | 'recording';
        onCommitBubble: (resolvedJa?: string, durSec?: number) => void;
      }) => {
        if (unmountedRef.current || autoTriggeredVoiceIdsRef.current.has(opts.msgId)) {
          opts.onCommitBubble();
          return;
        }
        autoTriggeredVoiceIdsRef.current.add(opts.msgId);
        setLoadingVoiceMsgId(opts.msgId);

        await new Promise<void>((resolve) => {
          let done = false;
          let committed = false;
          const commitOnce = (resolvedJa?: string, durSec?: number) => {
            if (committed) return;
            committed = true;
            opts.onCommitBubble(resolvedJa, durSec);
          };
          const safetyTimer = window.setTimeout(() => {
            commitOnce();
            finish();
          }, 28000);
          const finish = () => {
            if (done) return;
            done = true;
            window.clearTimeout(safetyTimer);
            setLoadingVoiceMsgId((curr) => (curr === opts.msgId ? null : curr));
            setPlayingVoiceMsgId((curr) => (curr === opts.msgId ? null : curr));
            resolve();
          };

          void playLoadJapaneseVoice({
            text: opts.text,
            japaneseText:
              opts.japaneseText && /[\u3040-\u30ff]/.test(opts.japaneseText)
                ? opts.japaneseText
                : undefined,
            voiceMode: opts.voiceMode || 'speech',
            voiceProfile: 'wechat',
            characterName: activeCharacter.name,
            emotion: 'gentle_peek',
            engine,
            dedupeKey: opts.msgId,
            onLoadingChange: (loading) => {
              setLoadingVoiceMsgId((curr) =>
                loading ? opts.msgId : curr === opts.msgId ? null : curr
              );
            },
            onStart: (resolvedJa, durSec) => {
              setLoadingVoiceMsgId((curr) => (curr === opts.msgId ? null : curr));
              commitOnce(resolvedJa, durSec);
              setPlayingVoiceMsgId(opts.msgId);
            },
            onEnd: () => {
              finish();
            },
            onError: (errMsg) => {
              commitOnce();
              setVoiceErrors((prev) => ({
                ...prev,
                [opts.msgId]: errMsg || '语音生成失败，点击重试',
              }));
              finish();
            },
          })
            .then((res) => {
              if (!res.played && !res.deduped) {
                commitOnce(res.japaneseText);
                if (res.error) {
                  setVoiceErrors((prev) => ({
                    ...prev,
                    [opts.msgId]: res.error || '语音生成失败，点击重试',
                  }));
                }
                finish();
              }
            })
            .catch((err) => {
              commitOnce();
              setVoiceErrors((prev) => ({
                ...prev,
                [opts.msgId]: err instanceof Error ? err.message : '语音生成失败，点击重试',
              }));
              finish();
            });
        });
      };

      for (let i = 0; i < finalBubbles.length; i++) {
        if (unmountedRef.current) break;
        if (i > 0) {
          await new Promise((r) => setTimeout(r, 240));
          if (unmountedRef.current) break;
        }
        const item = finalBubbles[i];
        const msgId = `msg_${Date.now()}_${i}`;

        if (item.kind === 'sticker') {
          const builtin = findBuiltinSticker(item.label);
          appendMessageSafely({
            id: msgId,
            characterId: activeCharacter.id,
            sender: 'character',
            text: `[表情包] ${builtin.label}`,
            timestamp: Date.now() + i,
            card: {
              kind: 'sticker',
              stickerId: `builtin_${builtin.key}`,
              stickerLabel: builtin.label,
              stickerBuiltinKey: builtin.key,
            },
          });
        } else if (item.kind === 'photo') {
          const photo = await generateRealtimeCheckinPhoto({
            sceneQuery: item.scene,
            outfit: companionOutfit,
            decor: companionDecor,
            weather: weatherSnapshot,
            gpsLocation,
            engine,
            sentKeys: sessionSentPhotosRef.current,
            excludeMomentKeys: usedMomentPhotoKeys,
          });
          sessionSentPhotosRef.current = [...sessionSentPhotosRef.current, photo.photoKey];
          onMarkPhotoSent?.(photo.photoKey);
          appendMessageSafely({
            id: msgId,
            characterId: activeCharacter.id,
            sender: 'character',
            text: `[拍照报备] ${photo.locationTag}`,
            timestamp: Date.now() + i,
            card: {
              kind: 'report',
              reportCategory: '照片报备',
              reportDetail: photo.captionZh,
              reportImage: photo.imageUrl,
              photoCaption: photo.locationTag,
              isCharPhoto: true,
            },
          });
        } else if (item.kind === 'voice') {
          const voiceKind = item.cat.includes('唱')
            ? 'singing'
            : item.cat.includes('录')
            ? 'recording'
            : 'speech';
          const estDuration = Math.min(18, Math.max(3, Math.round(item.jaText.length / 4)));
          const buildVoiceMsg = (durSec?: number): ChatMessage => ({
            id: msgId,
            characterId: activeCharacter.id,
            sender: 'character',
            text: `[${voiceKind === 'singing' ? '清唱语音' : voiceKind === 'recording' ? '私人录音' : '语音'}] ${item.zhText}`,
            jaText: item.jaText,
            timestamp: Date.now() + i,
            card: {
              kind: 'voice',
              voiceKind,
              voiceJaText: item.jaText,
              voiceZhText: item.zhText,
              voiceDurationSec:
                durSec && durSec > 0.4 ? Math.max(1, Math.round(durSec)) : estDuration,
              voiceTitle: item.title,
            },
          });

          if (autoPlayVoice) {
            await playBubbleSyncedAndAwaitEnd({
              msgId,
              text: item.zhText || item.jaText,
              japaneseText: item.jaText,
              voiceMode: voiceKind,
              onCommitBubble: (_resolvedJa, durSec) => {
                appendMessageSafely(buildVoiceMsg(durSec));
              },
            });
          } else {
            appendMessageSafely(buildVoiceMsg());
          }
        } else {
          const buildTextMsg = (): ChatMessage => ({
            id: msgId,
            characterId: activeCharacter.id,
            sender: 'character',
            text: item.zhText,
            jaText: item.jaText,
            timestamp: Date.now() + i,
          });

          if (autoPlayVoice && (item.jaText || item.zhText)) {
            await playBubbleSyncedAndAwaitEnd({
              msgId,
              text: item.zhText || item.jaText || '',
              japaneseText: item.jaText,
              voiceMode: 'speech',
              onCommitBubble: () => {
                appendMessageSafely(buildTextMsg());
              },
            });
          } else {
            appendMessageSafely(buildTextMsg());
          }
        }
      }

      if (parsedNewRemark) {
        appendMessageSafely({
          id: `evt_remark_${Date.now()}`,
          characterId: activeCharacter.id,
          sender: 'system_event',
          text: `${displayCharName} 把对你的备注改成了「${parsedNewRemark}」`,
          timestamp: Date.now() + 20,
        });
      }

      if (wantsRemarkScreenshot) {
        const effectiveRemark = (parsedNewRemark || userRemarkByChar || userPersona.name).trim();
        appendMessageSafely({
          id: `card_remark_shot_${Date.now()}`,
          characterId: activeCharacter.id,
          sender: 'character',
          text: `[备注截图：${effectiveRemark}]`,
          timestamp: Date.now() + 35,
          card: {
            kind: 'remark_screenshot',
            screenshotRemark: effectiveRemark,
            screenshotUserName: userPersona.name,
            screenshotUserAvatar: userPersona.avatar,
            screenshotOwnerName: activeCharacter.name,
            screenshotCapturedAt: Date.now(),
          },
        });
      }

      if (charNudgeTarget) {
        const isSelf = charNudgeTarget === '我' || charNudgeTarget === '自己';
        const suffix = isSelf
          ? '的肩膀'
          : userNudgeText.trim()
          ? ` ${userNudgeText.trim()}`
          : '';
        appendMessageSafely({
          id: `evt_cnudge_${Date.now()}`,
          characterId: activeCharacter.id,
          sender: 'system_event',
          text: isSelf
            ? `${displayCharName} 拍了拍自己${suffix}`
            : `${displayCharName} 拍了拍你${suffix}`,
          timestamp: Date.now() + 40,
        });
      }

      if ((wantsVideoCall || wantsAudioCall) && onCharIncomingCall) {
        const firstTextItem = finalBubbles.find(
          (b): b is Extract<NormalizedReplyBubble, { kind: 'text' }> => b.kind === 'text'
        );
        const opening = firstTextItem?.zhText || '接电话，我想看看你。';
        window.setTimeout(() => {
          onCharIncomingCall(wantsVideoCall ? 'video' : 'audio', opening);
        }, 700);
      }

      lastActivityAtRef.current = Date.now();
      nextProactiveDelayMsRef.current = (30 + Math.random() * 25) * 60 * 1000;

      // Irregular Heart-Voice ("心声") updates — never fires every turn; clears or refreshes sparsely
      if (onUpdateHeartVoice) {
        heartVoiceTurnCounterRef.current += 1;
        const turnCount = heartVoiceTurnCounterRef.current;
        const roll = Math.random();
        if (turnCount >= 2 && roll < 0.42) {
          heartVoiceTurnCounterRef.current = 0;
          const recentSlice = allMessagesRef.current
            .filter((m) => m.characterId === activeCharacter.id && m.sender !== 'system_event')
            .slice(-6)
            .map((m) => ({
              sender: m.sender === 'character' ? activeCharacter.name : userPersona.name,
              text: m.text.slice(0, 80),
            }));
          void fetch('/api/heart-voice', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              characterName: activeCharacter.name,
              characterPersona: activeCharacter.persona.slice(0, 260),
              userName: userPersona.name,
              recentMessages: recentSlice,
              customConfig: toCustomApiPayload(engine),
            }),
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((d: { text?: string } | null) => {
              if (!d?.text) return;
              onUpdateHeartVoice({
                text: String(d.text).trim().slice(0, 20),
                updatedAt: Date.now(),
                characterId: activeCharacter.id,
              });
            })
            .catch(() => {});
        } else if (heartVoice?.text && turnCount >= 1 && roll > 0.84) {
          heartVoiceTurnCounterRef.current = 0;
          onUpdateHeartVoice({
            text: '',
            updatedAt: Date.now(),
            characterId: activeCharacter.id,
          });
        }
      }
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      setErrorBanner(
        isTimeout
          ? '请求超时（25秒未响应），请检查网络或点击右侧重试'
          : err instanceof Error
          ? err.message
          : '回复请求失败，请点击重试'
      );
      setFailedSnapshot(messagesSnapshot);
    } finally {
      clearTimeout(timeoutId);
      setIsTyping(false);
    }
  };

  // Irregular >=30-minute unanswered follow-up (only if Load's last message has been unanswered >= 30+ mins)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (
        isTyping ||
        input.trim().length > 0 ||
        showPlusTray ||
        showStickerTray ||
        activeModal ||
        errorBanner ||
        proactiveCountRef.current >= 1
      ) {
        return;
      }
      const lastCharMsg = charMessages[charMessages.length - 1];
      if (!lastCharMsg || lastCharMsg.sender !== 'character') return;

      const unansweredElapsed = Date.now() - lastCharMsg.timestamp;
      if (unansweredElapsed >= nextProactiveDelayMsRef.current) {
        proactiveCountRef.current += 1;
        lastActivityAtRef.current = Date.now();
        nextProactiveDelayMsRef.current = (35 + Math.random() * 25) * 60 * 1000;
        const proactiveCue =
          '[微信久未回复契机：你发完上一条消息后已经过去三十多分钟，对方一直没有回你。你可以发 1 条双语短消息（日语\\n---\\n中文），也可以视心情主动加发一条 [发语音:语音:日语|中文|给你留了条语音] 或 [发语音:清唱:日语歌词|中文翻译|轻声哼唱]。]';
        void requestCharacterReply(allMessages, proactiveCue);
      }
    }, 15000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTyping, input, showPlusTray, showStickerTray, activeModal, errorBanner, allMessages]);

  const handleSend = async (immediateIfEmpty = false) => {
    unlockVoicePlayback();
    const trimmed = input.trim();
    if (!trimmed) {
      if (immediateIfEmpty && !isTyping) {
        clearReplyDebounce();
        const count = pendingUnreadCountRef.current;
        pendingUnreadCountRef.current = 0;
        setPendingBatchCount(0);
        const batchCue =
          count > 1
            ? `[提示：用户刚刚连续发了 ${count} 条消息给你，请你务必把这 ${count} 条消息的内容全部完整读完后再统一自然回应，不要漏掉任何一句！]`
            : undefined;
        await requestCharacterReply(allMessagesRef.current, batchCue);
      }
      return;
    }

    lastActivityAtRef.current = Date.now();
    proactiveCountRef.current = 0;
    onUserReplied?.();

    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      characterId: activeCharacter.id,
      sender: 'user',
      text: trimmed,
      timestamp: Date.now(),
      quoteTo: quoteTo || undefined,
    };
    const nextMessages = [...allMessagesRef.current, userMsg];
    allMessagesRef.current = nextMessages;
    onUpdateMessages(nextMessages);
    setInput('');
    inputValueRef.current = '';
    setQuoteTo(null);
    setShowStickerTray(false);
    playWechatSendChime();

    pendingUnreadCountRef.current += 1;
    setPendingBatchCount(pendingUnreadCountRef.current);
    scheduleReplyDebounce(5000);
  };

  const toggleWechatVoiceRecord = async () => {
    if (isRecordingVoice && voiceRecorderRef.current) {
      try {
        voiceRecorderRef.current.stop();
      } catch {
        // ignore
      }
      setIsRecordingVoice(false);
      return;
    }

    if (isTyping || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorBanner('当前浏览器不支持微信发语音录制');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      voiceStreamRef.current = stream;
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : '';
      const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      voiceChunksRef.current = [];
      voiceRecordStartRef.current = Date.now();

      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) voiceChunksRef.current.push(ev.data);
      };

      rec.onstop = async () => {
        const durationSec = Math.max(
          1,
          Math.min(60, Math.round((Date.now() - voiceRecordStartRef.current) / 1000))
        );
        const chunks = voiceChunksRef.current;
        voiceChunksRef.current = [];
        if (voiceStreamRef.current) {
          voiceStreamRef.current.getTracks().forEach((t) => t.stop());
          voiceStreamRef.current = null;
        }
        setIsRecordingVoice(false);
        if (chunks.length === 0) return;

        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
        let spoken = '';
        try {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const s = String(reader.result || '');
              const idx = s.indexOf(',');
              resolve(idx >= 0 ? s.slice(idx + 1) : s);
            };
            reader.onerror = () => reject(new Error('读取语音失败'));
            reader.readAsDataURL(blob);
          });
          if (base64.length > 100) {
            const res = await fetch('/api/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                audioBase64: base64,
                mimeType: blob.type || 'audio/webm',
                customConfig: toCustomApiPayload(engine),
              }),
            });
            const data = await res.json();
            if (res.ok && data.text) spoken = String(data.text).trim();
          }
        } catch {
          // fallback voice summary
        }

        const voiceText = spoken || '（给你发了一段刚录下的语音）';
        onUserReplied?.();
        playWechatSendChime();
        const voiceMsg: ChatMessage = {
          id: `msg_uvoice_${Date.now()}`,
          characterId: activeCharacter.id,
          sender: 'user',
          text: `[语音 ${durationSec}"] ${voiceText}`,
          timestamp: Date.now(),
          card: {
            kind: 'voice',
            voiceKind: 'speech',
            voiceZhText: voiceText,
            voiceDurationSec: durationSec,
            voiceTitle: '我的语音',
          },
        };
        const next = [...allMessages, voiceMsg];
        onUpdateMessages(next);
        await requestCharacterReply(
          next,
          '[用户刚给你发了一条微信语音，你可以选择双语文字回复，或主动回他一条 [发语音:语音:日语|中文|回复你的语音]！]'
        );
      };

      rec.start(200);
      voiceRecorderRef.current = rec;
      setIsRecordingVoice(true);
    } catch {
      setErrorBanner('请允许麦克风权限后再用微信发语音');
      setIsRecordingVoice(false);
    }
  };

  const handleSendSticker = async (sticker: {
    id: string;
    label: string;
    builtinKey?: string;
    imageData?: string;
  }) => {
    unlockVoicePlayback();
    if (isTyping) return;
    lastActivityAtRef.current = Date.now();
    proactiveCountRef.current = 0;
    onUserReplied?.();
    setShowStickerTray(false);
    playWechatSendChime();

    const stkMsg: ChatMessage = {
      id: `stk_${Date.now()}`,
      characterId: activeCharacter.id,
      sender: 'user',
      text: `[表情包] ${sticker.label}`,
      timestamp: Date.now(),
      card: {
        kind: 'sticker',
        stickerId: sticker.id,
        stickerLabel: sticker.label,
        stickerImage: sticker.imageData,
        stickerBuiltinKey: sticker.builtinKey,
      },
    };
    const next = [...allMessages, stkMsg];
    onUpdateMessages(next);
    await requestCharacterReply(next);
  };

  const handleSendCard = async (
    payload: ChatCardPayload,
    triggerReply = true,
    usedFamilyCard = false
  ) => {
    setActiveModal(null);
    setShowPlusTray(false);

    if (
      (payload.kind === 'transfer' || payload.kind === 'red_packet') &&
      typeof payload.amount === 'number'
    ) {
      if (usedFamilyCard && onSpendFamilyCard) {
        onSpendFamilyCard(payload.amount);
        onRecordWalletTx?.({
          title:
            payload.kind === 'red_packet'
              ? `亲属卡发红包给 ${activeCharacter.nickname || activeCharacter.name}`
              : `亲属卡转账给 ${activeCharacter.nickname || activeCharacter.name}`,
          subtitle: payload.note || 'Load 的亲属卡',
          amount: payload.amount,
          type: 'expense',
          category: 'family_card',
        });
      } else {
        onUpdateBalance(Math.max(0, Number((walletBalance - payload.amount).toFixed(2))));
        onRecordWalletTx?.({
          title:
            payload.kind === 'red_packet'
              ? `发红包给 ${activeCharacter.nickname || activeCharacter.name}`
              : `转账给 ${activeCharacter.nickname || activeCharacter.name}`,
          subtitle: payload.note || '微信互动卡片',
          amount: payload.amount,
          type: 'expense',
          category: payload.kind === 'red_packet' ? 'red_packet' : 'transfer',
        });
      }
    }

    const summaryText =
      payload.kind === 'transfer'
        ? `转账 ¥${(payload.amount || 0).toFixed(2)}`
        : payload.kind === 'red_packet'
        ? `红包 ¥${(payload.amount || 0).toFixed(2)}`
        : payload.kind === 'report'
        ? `[${payload.reportCategory}] ${payload.reportDetail}`
        : payload.kind === 'timed_letter'
        ? `[定时信] ${payload.letterTitle}`
        : payload.kind === 'weather_share'
        ? `[天气] ${payload.weatherCity || '本地'} ${payload.weatherCondition || ''} ${payload.weatherTempC ?? ''}°C`
        : `[位置] ${payload.locationName}`;

    const cardMsg: ChatMessage = {
      id: `card_${Date.now()}`,
      characterId: activeCharacter.id,
      sender: 'user',
      text: summaryText,
      timestamp: Date.now(),
      card: payload,
    };

    onUserReplied?.();
    const next = [...allMessages, cardMsg];
    onUpdateMessages(next);

    if (triggerReply && !isTyping) {
      await requestCharacterReply(next);
    }
    return next;
  };

  const handleAvatarNudge = (target: 'char' | 'self') => {
    setShowMenu(false);
    setShowPlusTray(false);
    const charSuffix = '的头发';
    const text =
      target === 'char'
        ? `我 拍了拍「${displayCharName}」${charSuffix}`
        : `我 拍了拍自己${userNudgeText.trim() ? ` ${userNudgeText.trim()}` : ''}`;
    const nudgeMsg: ChatMessage = {
      id: `evt_${Date.now()}`,
      characterId: activeCharacter.id,
      sender: 'system_event',
      text,
      timestamp: Date.now(),
    };
    const next = [...allMessagesRef.current, nudgeMsg];
    allMessagesRef.current = next;
    onUpdateMessages(next);
    pendingUnreadCountRef.current += 1;
    setPendingBatchCount(pendingUnreadCountRef.current);
    scheduleReplyDebounce(5000);
  };

  const startOwnAvatarLongPress = () => {
    if (avatarLongPressTimerRef.current) {
      window.clearTimeout(avatarLongPressTimerRef.current);
    }
    avatarLongPressTimerRef.current = window.setTimeout(() => {
      avatarLongPressTimerRef.current = null;
      setDraftUserNudge(userNudgeText);
      setShowNudgeModal(true);
    }, 500);
  };

  const cancelOwnAvatarLongPress = () => {
    if (avatarLongPressTimerRef.current) {
      window.clearTimeout(avatarLongPressTimerRef.current);
      avatarLongPressTimerRef.current = null;
    }
  };

  const handleRegenerateFrom = async (msgId: string) => {
    setSelectedMsgId(null);
    if (isTyping) return;
    const globalIdx = allMessages.findIndex((m) => m.id === msgId);
    if (globalIdx < 0) return;

    const target = allMessages[globalIdx];
    const cutoff =
      target.sender === 'character'
        ? allMessages.filter((m, idx) => m.characterId !== activeCharacter.id || idx < globalIdx)
        : allMessages.filter((m, idx) => m.characterId !== activeCharacter.id || idx <= globalIdx);

    onUpdateMessages(cutoff);
    await requestCharacterReply(cutoff);
  };

  const handleDeleteMsg = (msgId: string) => {
    onUpdateMessages(allMessages.filter((m) => m.id !== msgId));
    setSelectedMsgId(null);
  };

  const handleSaveEdit = (msgId: string) => {
    const cleaned = editingText.trim();
    if (!cleaned) return;
    onUpdateMessages(
      allMessages.map((m) => (m.id === msgId ? { ...m, text: cleaned } : m))
    );
    setEditingMsgId(null);
    setEditingText('');
  };

  const handleClearCurrentChat = () => {
    const others = allMessages.filter((m) => m.characterId !== activeCharacter.id);
    onUpdateMessages(others);
    onUpdateHeartVoice?.({ text: '', updatedAt: Date.now(), characterId: activeCharacter.id });
    setShowMenu(false);
  };

  const handleOpenTimedLetter = (msgId: string) => {
    onUpdateMessages(
      allMessages.map((m) =>
        m.id === msgId && m.card ? { ...m, card: { ...m.card, opened: true } } : m
      )
    );
  };

  const handleSaveLetterReflection = async (msgId: string, reflection: string) => {
    const updated = allMessages.map((m) =>
      m.id === msgId && m.card
        ? {
            ...m,
            card: {
              ...m.card,
              opened: true,
              letterReflection: reflection,
              reflectedAt: Date.now(),
            },
          }
        : m
    );
    onUpdateMessages(updated);
    const targetMsg = updated.find((m) => m.id === msgId);
    if (targetMsg && targetMsg.sender === 'character' && !isTyping) {
      await requestCharacterReply(
        updated,
        `[用户刚刚拆开了你之前写给他的时间胶囊信件《${targetMsg.card?.letterTitle || '信'}》，并认真写下了读后心得：「${reflection}」。请你感动而克制地回应他的这段心得。]`
      );
    }
  };

  const handleRequestCharLetter = async (title: string, unlockAt: number) => {
    const recentSlice = charMessages
      .filter((m) => m.sender !== 'system_event')
      .slice(-8)
      .map((m) => ({
        sender: m.sender === 'character' ? activeCharacter.name : userPersona.name,
        text: m.text.slice(0, 80),
      }));

    const res = await fetch('/api/letter/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        characterName: activeCharacter.name,
        characterPersona: activeCharacter.persona.slice(0, 360),
        userName: userPersona.name,
        letterTitle: title,
        recentMessages: recentSlice,
        customConfig: toCustomApiPayload(engine),
      }),
    });
    const data = await res.json();
    if (!res.ok || !data?.body) {
      throw new Error(data?.error || '寄出定时信件失败，请重试');
    }
    const letterMsg: ChatMessage = {
      id: `card_cletter_${Date.now()}`,
      characterId: activeCharacter.id,
      sender: 'character',
      text: `[时间胶囊信] ${data.title || title}`,
      timestamp: Date.now(),
      card: {
        kind: 'timed_letter',
        letterTitle: String(data.title || title),
        letterBody: String(data.body),
        unlockAt,
        opened: false,
      },
    };
    const next = [...allMessages, letterMsg];
    onUpdateMessages(next);
    playWechatSendChime();
  };

  const handleSendWeatherShare = async () => {
    if (isTyping) return;
    setShowPlusTray(false);
    const city = gpsLocation?.city || '你所在的城市';
    const cond = weatherSnapshot?.conditionText || '微凉多云';
    const temp = weatherSnapshot?.tempC ?? 21;
    const tip = weatherSnapshot?.isRainy
      ? '外面在下雨，出门记得带伞别淋湿了。'
      : weatherSnapshot?.isCold
      ? '今天有点降温，记得多添一件外套。'
      : '光线刚刚好，把此刻的天气也一并传给你。';
    await handleSendCard(
      {
        kind: 'weather_share',
        weatherCity: city,
        weatherCondition: cond,
        weatherTempC: temp,
        weatherTip: tip,
        weatherHumidity: weatherSnapshot?.isRainy ? '82%' : '54%',
      },
      true
    );
  };

  const wallpaperStyle: React.CSSProperties = chatWallpaper
    ? chatWallpaper.includes('gradient')
      ? { background: chatWallpaper }
      : {
          backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.54), rgba(0, 0, 0, 0.62)), url(${chatWallpaper})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }
    : {
        background: 'linear-gradient(180deg, #f8f9fb 0%, #f1f3f6 100%)',
      };

  const lastBankMsg = bankService.messages[bankService.messages.length - 1];
  const isCharThread = viewMode === 'thread' && activeContact === 'character';
  const displayedHeartVoice =
    heartVoice && heartVoice.characterId === activeCharacter.id && heartVoice.text.trim()
      ? heartVoice.text.trim()
      : 'TA暂时还没有心声';

  return (
    <div
      onPointerDownCapture={() => unlockVoicePlayback()}
      className="flex-1 flex flex-col overflow-hidden relative bg-white text-zinc-900"
    >
      {/* Top Bar */}
      <div className="backdrop-blur-md shrink-0 z-20 relative border-b bg-white/95 border-zinc-200">
        <PhoneStatusBar timeText={timeText} tone="dark" />
        <div className="h-[46px] px-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setShowMenu(false);
              setShowCharSwitcher(false);
              if (viewMode === 'thread') {
                setViewMode('list');
              } else {
                onBack();
              }
            }}
            aria-label={viewMode === 'thread' ? '返回微信列表' : '返回桌面'}
            className="min-w-[44px] min-h-[44px] px-2 flex items-center gap-0.5 text-sm font-semibold rounded-xl shrink-0 text-zinc-700 hover:text-zinc-950"
          >
            <ChevronLeft className="w-5 h-5" />
            <span>{viewMode === 'thread' ? '返回' : '桌面'}</span>
          </button>

          {viewMode === 'list' ? (
            <div className="text-[15px] font-bold text-zinc-900 tracking-tight">微信</div>
          ) : viewMode === 'moments' ? (
            <div className="text-[15px] font-bold text-zinc-900 tracking-tight">朋友圈</div>
          ) : viewMode === 'add' ? (
            <div className="text-[15px] font-bold text-zinc-900 tracking-tight">添加联系人</div>
          ) : viewMode === 'profile' ? (
            <div className="text-[15px] font-bold text-zinc-900 tracking-tight">个人主页</div>
          ) : activeContact === 'bank_service' ? (
            <div className="min-w-0 flex items-center gap-2 px-2 py-1">
              <div className="w-7 h-7 rounded-lg bg-zinc-100 border border-zinc-200 text-zinc-700 flex items-center justify-center shrink-0">
                <Headset className="w-4 h-4" />
              </div>
              <div className="text-left min-w-0">
                <div className="text-sm font-bold truncate leading-tight text-zinc-900">
                  银行客服
                </div>
                <div className="text-[11px] leading-tight text-zinc-500">
                  账务与亲属卡官方通道
                </div>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (characters.length > 1) setShowCharSwitcher(!showCharSwitcher);
              }}
              className="min-w-0 flex items-center gap-2 px-2 py-1 rounded-xl transition-colors hover:bg-zinc-100"
            >
              <AvatarImg
                src={activeCharacter.avatar}
                name={activeCharacter.name}
                sizeClass="w-7 h-7"
                roundedClass="rounded-full"
              />
              <div className="text-left min-w-0">
                <div className="text-sm font-bold truncate max-w-[108px] leading-tight text-[#D99B00]">
                  {displayCharName}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] leading-tight text-zinc-500">
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      isOnline ? 'bg-emerald-500' : 'bg-zinc-400'
                    }`}
                  />
                  <span className="truncate max-w-[100px]">
                    {isTyping ? '对方正在输入…' : '在线'}
                  </span>
                </div>
              </div>
            </button>
          )}

          <div className="flex items-center shrink-0 relative">
            {viewMode === 'thread' && activeContact === 'character' && onToggleDisableLoadNotifications && (
              <button
                type="button"
                aria-label={disableLoadNotifications ? '开启Load通知弹窗' : '关起Load通知弹窗'}
                title={
                  disableLoadNotifications
                    ? '已关起 Load 通知弹窗（点击重新开启）'
                    : '关起 Load 通知弹窗（当前开启，点击关起）'
                }
                onClick={onToggleDisableLoadNotifications}
                className={`min-w-[32px] min-h-[40px] px-1 flex items-center justify-center rounded-xl transition-colors ${
                  disableLoadNotifications
                    ? 'text-zinc-400 bg-zinc-100 hover:bg-zinc-200/80'
                    : 'text-zinc-800 hover:bg-zinc-100'
                }`}
              >
                {disableLoadNotifications ? <BellOff className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
              </button>
            )}
            {viewMode === 'thread' && activeContact === 'character' && onToggleAutoPlayVoice && (
              <button
                type="button"
                aria-label={autoPlayVoice ? '关闭微信自动语音' : '开启微信自动语音'}
                title={autoPlayVoice ? '聊天语音：已开启（点击静音）' : '聊天语音：已静音（点击开启）'}
                onClick={() => {
                  unlockVoicePlayback();
                  if (autoPlayVoice) {
                    stopLoadVoice();
                    setPlayingVoiceMsgId(null);
                    setLoadingVoiceMsgId(null);
                  }
                  onToggleAutoPlayVoice();
                }}
                className={`min-w-[32px] min-h-[40px] px-1 flex items-center justify-center rounded-xl transition-colors ${
                  autoPlayVoice ? 'text-zinc-900 hover:bg-zinc-100' : 'text-zinc-400 hover:bg-zinc-100'
                }`}
              >
                {autoPlayVoice ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
            )}
            {viewMode === 'thread' && activeContact === 'character' && onStartCall && (
              <div className="relative">
                <button
                  type="button"
                  aria-label="发起通话"
                  title="选择语音或视频通话"
                  onClick={() => {
                    unlockVoicePlayback();
                    setShowCallPicker((v) => !v);
                    setShowMenu(false);
                  }}
                  className={`min-w-[32px] min-h-[40px] px-1 flex items-center justify-center rounded-xl transition-colors ${
                    showCallPicker ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-700 hover:bg-zinc-100'
                  }`}
                >
                  <Phone className="w-4 h-4" />
                </button>
                {showCallPicker && (
                  <div className="absolute right-0 top-[46px] z-40 w-36 rounded-2xl bg-white border border-zinc-200 shadow-xl p-1.5 text-xs space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        unlockVoicePlayback();
                        setShowCallPicker(false);
                        onStartCall('audio');
                      }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-zinc-100 text-zinc-800 font-semibold flex items-center gap-2"
                    >
                      <Phone className="w-3.5 h-3.5 text-emerald-600" />
                      <span>语音通话</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        unlockVoicePlayback();
                        setShowCallPicker(false);
                        onStartCall('video');
                      }}
                      className="w-full px-3 py-2 rounded-xl hover:bg-zinc-100 text-zinc-800 font-semibold flex items-center gap-2"
                    >
                      <Video className="w-3.5 h-3.5 text-sky-600" />
                      <span>视频通话</span>
                    </button>
                  </div>
                )}
              </div>
            )}
            {viewMode === 'thread' && activeContact === 'character' && (
              <button
                type="button"
                aria-label="聊天选项"
                onClick={() => {
                  setShowMenu(!showMenu);
                  setShowCallPicker(false);
                }}
                className="min-w-[32px] min-h-[40px] px-1 flex items-center justify-center rounded-xl text-zinc-700 hover:bg-zinc-100"
              >
                <MoreHorizontal className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Heart-Voice ("心声") Bar inside Character Chat Room */}
        {isCharThread && (
          <div className="px-3.5 py-1.5 bg-[#F7F8FA] border-t border-zinc-200/80 flex items-center gap-1.5 text-[11.5px]">
            <Heart className="w-3 h-3 text-rose-500 fill-rose-500 shrink-0" />
            <span className="text-zinc-500 font-bold shrink-0">心声：</span>
            <span
              className={`truncate ${
                heartVoice?.characterId === activeCharacter.id && heartVoice.text.trim()
                  ? 'text-zinc-800 font-semibold'
                  : 'text-zinc-400'
              }`}
            >
              {displayedHeartVoice}
            </span>
          </div>
        )}
      </div>

      {/* Vertical Contact List (NO Moments banner row inside chat list/room; switched via bottom bar) */}
      {viewMode === 'list' && (
        <div
          className="flex-1 overflow-y-auto bg-white divide-y divide-zinc-100 phone-scroll"
          onClick={() => setShowMenu(false)}
        >
          {characters.map((c) => {
            const cMsgs = allMessages.filter((m) => m.characterId === c.id);
            const lastMsg = cMsgs[cMsgs.length - 1];
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  onSelectCharacter(c.id);
                  setActiveContact('character');
                  setViewMode('thread');
                }}
                className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-zinc-50 active:bg-zinc-100 transition-colors"
              >
                <div className="relative shrink-0">
                  <AvatarImg
                    src={c.avatar}
                    name={c.name}
                    sizeClass="w-12 h-12"
                    roundedClass="rounded-2xl"
                  />
                  <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white bg-emerald-500" />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-bold text-[#D99B00] truncate">
                      {c.remark || c.nickname || c.name}
                    </span>
                    <span className="text-[11px] text-zinc-400 tabular-nums shrink-0">
                      {lastMsg ? formatMessageTime(lastMsg.timestamp) : dateText.split(' ')[0]}
                    </span>
                  </div>
                  <div className="text-[12px] text-zinc-500 truncate">
                    {lastMsg
                      ? lastMsg.sender === 'character'
                        ? (() => {
                            const bi = splitBilingualWechatBubble(lastMsg.text, lastMsg.jaText);
                            return bi.jaText ? `${bi.jaText} · ${bi.zhText}` : bi.zhText;
                          })()
                        : `我: ${lastMsg.text}`
                      : c.statusText || '点击进入对话'}
                  </div>
                </div>
              </button>
            );
          })}

          {/* Bank Customer Service Row */}
          <button
            type="button"
            onClick={() => {
              setActiveContact('bank_service');
              setViewMode('thread');
            }}
            className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-zinc-50 active:bg-zinc-100 transition-colors"
          >
            <div className="w-12 h-12 rounded-2xl bg-zinc-100 border border-zinc-200 text-zinc-700 flex items-center justify-center shrink-0">
              <Headset className="w-6 h-6" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-bold text-zinc-900">银行客服</span>
                <span className="text-[11px] text-zinc-400 tabular-nums shrink-0">
                  {lastBankMsg ? formatMessageTime(lastBankMsg.timestamp) : '官方服务'}
                </span>
              </div>
              <div className="text-[12px] text-zinc-500 truncate">
                {lastBankMsg
                  ? lastBankMsg.text.slice(0, 32)
                  : '单次充值、解绑/重绑亲属卡与电子回单'}
              </div>
            </div>
          </button>
        </div>
      )}

      {/* Embedded WeChat Moments View (switched via WeChat bottom bar only) */}
      {viewMode === 'moments' && (
        <MomentsPanel
          activeCharacter={activeCharacter}
          userPersona={userPersona}
          moments={moments}
          coverImage={momentsCoverImage}
          weatherSnapshot={weatherSnapshot}
          gpsLocation={gpsLocation}
          outfit={companionOutfit}
          recentMessages={charMessages}
          memories={memories}
          wishes={wishes}
          engine={engine}
          sentCheckinPhotoKeys={sentCheckinPhotoKeys}
          usedMomentPhotoKeys={usedMomentPhotoKeys}
          onMarkMomentPhotoUsed={onMarkMomentPhotoUsed}
          onUpdateMoments={(next) => onUpdateMoments?.(next)}
          onUpdateCoverImage={onUpdateMomentsCoverImage}
        />
      )}

      {/* Add Contacts View: Import from Character Card OR Custom Create */}
      {viewMode === 'add' && (
        <div className="flex-1 overflow-y-auto bg-[#F7F8FA] p-4 space-y-4 phone-scroll">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-zinc-200/80 border border-zinc-200">
            <button
              type="button"
              onClick={() => setAddMode('import')}
              className={`h-9 rounded-xl text-xs font-bold transition-colors ${
                addMode === 'import'
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              从人设卡导入
            </button>
            <button
              type="button"
              onClick={() => setAddMode('custom')}
              className={`h-9 rounded-xl text-xs font-bold transition-colors ${
                addMode === 'custom'
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              自己写一个
            </button>
          </div>

          {addMode === 'import' ? (
            <div className="space-y-4">
              <div className="rounded-2xl bg-white border border-zinc-200 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-extrabold text-zinc-900">已有角色人设卡</div>
                  <button
                    type="button"
                    onClick={() => onOpenApp('character')}
                    className="text-[11px] font-semibold text-zinc-500 hover:text-zinc-900"
                  >
                    管理人设卡 →
                  </button>
                </div>
                <div className="space-y-2">
                  {characters.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center gap-3 p-2.5 rounded-xl bg-zinc-50 border border-zinc-200/80"
                    >
                      <AvatarImg
                        src={c.avatar}
                        name={c.name}
                        sizeClass="w-10 h-10"
                        roundedClass="rounded-xl"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-zinc-900 truncate">
                          {c.remark || c.nickname || c.name}
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate">
                          {c.relationship || c.statusText || '人设卡角色'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCharacter(c.id);
                          setActiveContact('character');
                          setViewMode('thread');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-bold shrink-0"
                      >
                        发消息
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-zinc-200 p-3.5 space-y-2.5">
                <div className="text-xs font-extrabold text-zinc-900">推荐人设卡模板（点击导入）</div>
                <div className="space-y-2">
                  {PRESET_IMPORT_CHARACTERS.map((preset) => {
                    const existing = characters.find((c) => c.name === preset.name);
                    return (
                      <div
                        key={preset.name}
                        className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <AvatarImg
                              src={preset.avatar}
                              name={preset.name}
                              sizeClass="w-9 h-9"
                              roundedClass="rounded-xl"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-zinc-900 truncate">
                                {preset.name}
                              </div>
                              <div className="text-[11px] text-zinc-500 truncate">
                                {preset.relationship}
                              </div>
                            </div>
                          </div>
                          {existing ? (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectCharacter(existing.id);
                                setActiveContact('character');
                                setViewMode('thread');
                              }}
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shrink-0"
                            >
                              去聊天
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                const fresh: CharacterCard = {
                                  ...preset,
                                  id: `char_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                                };
                                onCreateCharacter?.(fresh);
                                setActiveContact('character');
                                setViewMode('thread');
                              }}
                              className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-bold shrink-0"
                            >
                              导入添加
                            </button>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-600 leading-relaxed line-clamp-2">
                          {preset.persona}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-white border border-zinc-200 p-4 space-y-3">
              <div className="flex items-center gap-3">
                <AvatarImg
                  src={customAvatar}
                  name={customName || '新'}
                  sizeClass="w-12 h-12"
                  roundedClass="rounded-2xl"
                />
                <div className="space-y-1">
                  <input
                    ref={addAvatarInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const dataUrl = await compressImageFile(file, 360, 0.85);
                      if (dataUrl) setCustomAvatar(dataUrl);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => addAvatarInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-[11px] font-bold text-zinc-700 inline-flex items-center gap-1"
                  >
                    <Upload className="w-3 h-3" />
                    <span>选择头像</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-zinc-600">角色名字 *</label>
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="例如：沈清"
                    className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-zinc-600">昵称 / 备注</label>
                  <input
                    type="text"
                    value={customNickname}
                    onChange={(e) => setCustomNickname(e.target.value)}
                    placeholder="选填"
                    className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-zinc-600">与你的关系</label>
                <input
                  type="text"
                  value={customRelation}
                  onChange={(e) => setCustomRelation(e.target.value)}
                  placeholder="例如：学长 / 室友 / 青梅竹马"
                  className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-zinc-600">性格与人设设定</label>
                <textarea
                  rows={3}
                  value={customPersona}
                  onChange={(e) => setCustomPersona(e.target.value)}
                  placeholder="描述TA的性格、背景、对你的态度…"
                  className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 resize-none focus:outline-none focus:border-zinc-400"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-zinc-600">说话语气</label>
                <input
                  type="text"
                  value={customSpeechStyle}
                  onChange={(e) => setCustomSpeechStyle(e.target.value)}
                  placeholder="例如：低沉克制、口语自然"
                  className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-zinc-600">可选开场白（留空则不自动发消息）</label>
                <input
                  type="text"
                  value={customFirstMsg}
                  onChange={(e) => setCustomFirstMsg(e.target.value)}
                  placeholder="留空即安静等待你开口"
                  className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
                />
              </div>

              <button
                type="button"
                disabled={!customName.trim()}
                onClick={() => {
                  const cleanName = customName.trim();
                  if (!cleanName) return;
                  const fresh: CharacterCard = {
                    id: `char_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                    name: cleanName,
                    nickname: customNickname.trim() || cleanName,
                    avatar: customAvatar,
                    relationship: customRelation.trim() || '朋友',
                    statusText: '刚刚加上微信',
                    lockQuote: '有空记得给我发消息。',
                    persona: customPersona.trim(),
                    speechStyle: customSpeechStyle.trim() || '自然口语，像平时发微信一样聊天。',
                    exampleDialogue: '',
                    tabooRules:
                      '禁止出戏，不要自称AI；禁止输出任何括号（）或星号*动作描写，只用纯对话回复。',
                    firstMessage: customFirstMsg.trim(),
                  };
                  onCreateCharacter?.(fresh);
                  setCustomName('');
                  setCustomNickname('');
                  setCustomRelation('朋友');
                  setCustomAvatar('');
                  setCustomPersona('');
                  setCustomFirstMsg('');
                  setActiveContact('character');
                  setViewMode('thread');
                }}
                className="w-full h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-white text-xs font-extrabold transition-colors"
              >
                添加联系人并进入对话
              </button>
            </div>
          )}
        </div>
      )}

      {/* Personal Profile View ("个人主页") */}
      {viewMode === 'profile' && (
        <div className="flex-1 overflow-y-auto bg-[#F7F8FA] p-4 space-y-3.5 phone-scroll">
          <div className="rounded-2xl bg-white border border-zinc-200 p-4 flex items-center gap-3.5">
            <AvatarImg
              src={draftPersonaAvatar}
              name={draftPersonaName || '我'}
              sizeClass="w-14 h-14"
              roundedClass="rounded-2xl"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-base font-extrabold text-zinc-900 truncate">
                {userPersona.name || '未命名'}
              </div>
              <p className="text-[11.5px] text-zinc-500 line-clamp-2 leading-relaxed">
                {userPersona.description || '还没有填写个人简介，可以在下方完善你的个人主页。'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-white border border-zinc-200 p-3 space-y-1">
              <div className="text-[11px] font-semibold text-zinc-500">微聊钱包余额</div>
              <div className="text-sm font-extrabold text-zinc-900 tabular-nums">
                ¥{walletBalance.toFixed(2)}
              </div>
            </div>
            <div className="rounded-2xl bg-white border border-zinc-200 p-3 space-y-1">
              <div className="text-[11px] font-semibold text-zinc-500">亲属卡状态</div>
              <div className="text-xs font-bold text-zinc-900 truncate">
                {familyCard?.bound
                  ? `${displayCharName} · 剩 ¥${Math.max(0, familyCard.monthlyLimit - familyCard.monthlySpent).toFixed(0)}`
                  : '暂未绑定'}
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-zinc-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-extrabold text-zinc-900">编辑个人主页与自设</div>
              <input
                ref={profileAvatarInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const dataUrl = await compressImageFile(file, 360, 0.85);
                  if (dataUrl) setDraftPersonaAvatar(dataUrl);
                }}
              />
              <button
                type="button"
                onClick={() => profileAvatarInputRef.current?.click()}
                className="px-2.5 py-1 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-[11px] font-bold text-zinc-700 inline-flex items-center gap-1"
              >
                <Upload className="w-3 h-3" />
                <span>更换头像</span>
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-zinc-600">我的昵称 / 名字</label>
              <input
                type="text"
                value={draftPersonaName}
                onChange={(e) => setDraftPersonaName(e.target.value)}
                placeholder="输入你的名字…"
                className="w-full h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-zinc-400"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-zinc-600">个人签名与角色自设</label>
              <textarea
                rows={4}
                value={draftPersonaDesc}
                onChange={(e) => setDraftPersonaDesc(e.target.value)}
                placeholder="写下你的性格、习惯或个人简介…"
                className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 leading-relaxed resize-none focus:outline-none focus:border-zinc-400"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onUpdateUserPersona({
                    name: draftPersonaName.trim() || '你',
                    avatar: draftPersonaAvatar,
                    description: draftPersonaDesc.trim(),
                  });
                  setProfileSavedToast(true);
                  window.setTimeout(() => setProfileSavedToast(false), 1800);
                }}
                className="flex-1 h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold transition-colors"
              >
                {profileSavedToast ? '已保存 ✓' : '保存个人主页'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftUserNudge(userNudgeText);
                  setShowNudgeModal(true);
                }}
                className="px-3.5 h-10 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-xs font-bold text-zinc-700"
              >
                拍一拍设置
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WeChat Bottom Tab Bar (Only outside chat room 'thread') */}
      {viewMode !== 'thread' && (
        <div className="h-[56px] bg-white border-t border-zinc-200 grid grid-cols-4 shrink-0 z-20">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-bold transition-colors ${
              viewMode === 'list' ? 'text-emerald-600' : 'text-zinc-400 hover:text-zinc-700'
            }`}
          >
            <MessageCircle className="w-4.5 h-4.5" />
            <span>微信</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('moments')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-bold transition-colors ${
              viewMode === 'moments' ? 'text-zinc-900' : 'text-zinc-400 hover:text-zinc-700'
            }`}
          >
            <Aperture className="w-4.5 h-4.5" />
            <span>朋友圈</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('add')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-bold transition-colors ${
              viewMode === 'add' ? 'text-zinc-900' : 'text-zinc-400 hover:text-zinc-700'
            }`}
          >
            <UserPlus className="w-4.5 h-4.5" />
            <span>添加</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('profile')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-bold transition-colors ${
              viewMode === 'profile' ? 'text-zinc-900' : 'text-zinc-400 hover:text-zinc-700'
            }`}
          >
            <User className="w-4.5 h-4.5" />
            <span>个人主页</span>
          </button>
        </div>
      )}

      {/* Character Switcher Drawer (only when >1 character) */}
      {showCharSwitcher && characters.length > 1 && viewMode === 'thread' && (
        <div className="absolute top-[98px] left-3 right-3 z-30 bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl p-2 space-y-1">
          <div className="px-2.5 py-1 text-[11px] font-bold text-zinc-400 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            <span>切换聊天对象</span>
          </div>
          {characters.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                onSelectCharacter(c.id);
                setShowCharSwitcher(false);
              }}
              className={`w-full flex items-center gap-2.5 p-2 rounded-xl text-left transition-colors ${
                c.id === activeCharacter.id ? 'bg-zinc-900' : 'hover:bg-zinc-900/60'
              }`}
            >
              <AvatarImg src={c.avatar} name={c.name} sizeClass="w-8 h-8" roundedClass="rounded-lg" />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-zinc-100 truncate">{c.name}</div>
                <div className="text-[11px] text-zinc-400 truncate">{c.statusText}</div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Contextual More Menu (Only in character chat, NEVER in bank_service) */}
      {showMenu && viewMode === 'thread' && activeContact === 'character' && (
        <div className="absolute top-[118px] right-3 z-30 w-52 bg-white border border-zinc-200 rounded-2xl shadow-xl p-1.5 text-xs">
          {loadPhoneUnlocked && onOpenLoadPhone && (
            <>
              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  onOpenLoadPhone();
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-emerald-50 text-emerald-700 font-bold flex items-center gap-2"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>查看 {displayCharName} 的手机</span>
              </button>
              <div className="my-1 border-t border-zinc-100" />
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setShowMenu(false);
              setDraftCharRemark(activeCharacter.remark || '');
              setShowRemarkModal(true);
            }}
            className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-zinc-100 text-zinc-800 font-semibold flex items-center gap-2"
          >
            <Tag className="w-3.5 h-3.5" />
            <span>修改 {activeCharacter.name} 的备注</span>
          </button>
          {onUpdateChatWallpaper && (
            <button
              type="button"
              onClick={() => {
                setShowMenu(false);
                setShowWallpaperModal(true);
              }}
              className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-zinc-100 text-zinc-800 font-semibold flex items-center gap-2"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>更换聊天背景</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setShowMenu(false);
              setDraftPersonaName(userPersona.name);
              setDraftPersonaAvatar(userPersona.avatar);
              setDraftPersonaDesc(userPersona.description);
              setShowPersonaModal(true);
            }}
            className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-zinc-100 text-zinc-800 font-semibold flex items-center gap-2"
          >
            <UserCog className="w-3.5 h-3.5" />
            <span>修改我的人设</span>
          </button>
          <div className="my-1 border-t border-zinc-100" />
          <button
            type="button"
            onClick={handleClearCurrentChat}
            className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-rose-50 text-rose-600"
          >
            清空并重置本段对话
          </button>
        </div>
      )}

      {/* Bank Customer Service Container (kept mounted so active queries never drop) */}
      <div
        className={
          viewMode === 'thread' && activeContact === 'bank_service'
            ? 'flex-1 flex flex-col overflow-hidden relative z-10'
            : 'hidden'
        }
      >
        <BankServicePanel
          walletBalance={walletBalance}
          familyCard={familyCard}
          walletTransactions={walletTransactions}
          shopOrders={shopOrders}
          loadDisplayName={displayCharName}
          userAvatar={userPersona.avatar}
          userName={userPersona.name}
          bankService={bankService}
          onUpdateBankService={onUpdateBankService}
          onBankRecharge={onBankRecharge}
          onBankUnbindFamilyCard={onBankUnbindFamilyCard}
          onBankRebindFamilyCard={onBankRebindFamilyCard}
        />
      </div>

      {/* Inline Lock Unlock Banner when coming from LockedAppsApp */}
      {viewMode === 'thread' && activeContact === 'character' && pendingUnlockAppId && pendingUnlockLockInfo && (
        <div className="shrink-0 z-20 px-3 py-2.5 bg-amber-950/60 border-b border-amber-800/60 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="text-xs font-bold text-amber-200 truncate">
                正在哄他解锁「{pendingUnlockAppLabel || pendingUnlockAppId}」
              </span>
            </div>
            <button
              type="button"
              onClick={onClearPendingUnlock}
              className="text-[11px] text-amber-300 hover:text-amber-100 px-1.5 py-0.5 rounded"
            >
              收起
            </button>
          </div>
          <p className="text-[11.5px] text-amber-200/90 leading-snug">
            {pendingUnlockLockInfo.reason}
          </p>
          <p className="text-[11px] text-amber-300/80">
            不需要猜问题，说点贴心话把 {displayCharName} 哄开心，他消气了就会自动帮你开锁～
          </p>
        </div>
      )}

      {/* Chat Stream */}
      <div
        style={wallpaperStyle}
        className={
          viewMode === 'thread' && activeContact === 'character'
            ? 'relative z-10 flex-1 overflow-y-auto px-3 py-3 space-y-3 phone-scroll'
            : 'hidden'
        }
        onClick={() => {
          setSelectedMsgId(null);
          setShowMenu(false);
          setShowCharSwitcher(false);
          setShowPlusTray(false);
        }}
      >
        {charMessages.map((msg, index) => {
          const prev = charMessages[index - 1];
          const showTime = !prev || msg.timestamp - prev.timestamp > 1000 * 60 * 5;

          if (msg.sender === 'system_event') {
            return (
              <div key={msg.id} className="space-y-2">
                {showTime && (
                  <div className="text-center text-[11px] font-medium tabular-nums py-1 text-zinc-500">
                    {formatMessageTime(msg.timestamp)}
                  </div>
                )}
                <div className="text-center text-xs py-0.5 text-zinc-500">{msg.text}</div>
              </div>
            );
          }

          const isMe = msg.sender === 'user';
          const isSelected = selectedMsgId === msg.id;
          const isEditing = editingMsgId === msg.id;
          const isFresh = msg.timestamp >= mountedAtRef.current - 400;

          return (
            <div key={msg.id} className="space-y-2">
              {showTime && (
                <div className="text-center text-[11px] font-medium tabular-nums py-1 text-zinc-500">
                  {formatMessageTime(msg.timestamp)}
                </div>
              )}

              <div
                className={`flex items-start gap-2.5 ${isMe ? 'flex-row-reverse' : ''} ${
                  isFresh ? 'animate-bubble-pop' : ''
                }`}
              >
                <div
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    handleAvatarNudge(isMe ? 'self' : 'char');
                  }}
                  onPointerDown={isMe ? startOwnAvatarLongPress : undefined}
                  onPointerUp={isMe ? cancelOwnAvatarLongPress : undefined}
                  onPointerLeave={isMe ? cancelOwnAvatarLongPress : undefined}
                  onPointerCancel={isMe ? cancelOwnAvatarLongPress : undefined}
                  title={isMe ? '双击拍一拍自己 · 长按自定义拍一拍' : `双击拍一拍 ${displayCharName}`}
                  className="shrink-0 cursor-pointer select-none active:scale-95 transition-transform"
                >
                  <AvatarImg
                    src={isMe ? userPersona.avatar : activeCharacter.avatar}
                    name={isMe ? userPersona.name : activeCharacter.name}
                    sizeClass="w-8 h-8"
                    roundedClass="rounded-full"
                  />
                </div>

                <div className={`max-w-[74%] flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                  <div className={`flex items-end gap-1.5 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
                    {msg.card ? (
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedMsgId(isSelected ? null : msg.id);
                        }}
                      >
                        <ChatCardRenderer
                          message={msg}
                          recipientName={displayCharName}
                          playingVoiceMsgId={playingVoiceMsgId}
                          loadingVoiceMsgId={loadingVoiceMsgId}
                          voiceErrorMsg={voiceErrors[msg.id] || null}
                          onPlayVoiceCard={handlePlayVoiceCard}
                          onOpenTimedLetter={handleOpenTimedLetter}
                          onSaveLetterReflection={(mId, ref) => void handleSaveLetterReflection(mId, ref)}
                        />
                      </div>
                    ) : isEditing ? (
                      <div
                        className="w-full min-w-[190px] bg-zinc-950 border border-zinc-800 rounded-xl p-2 space-y-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <textarea
                          rows={3}
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          className="w-full text-xs text-zinc-100 bg-zinc-900 border border-zinc-800 rounded-lg p-2 focus:outline-none"
                        />
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingMsgId(null)}
                            className="px-2.5 py-1 text-xs text-zinc-400 rounded-lg hover:bg-zinc-900"
                          >
                            取消
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(msg.id)}
                            className="px-2.5 py-1 text-xs bg-zinc-100 text-black font-bold rounded-lg flex items-center gap-1"
                          >
                            <Check className="w-3 h-3" />
                            <span>保存</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedMsgId(isSelected ? null : msg.id);
                        }}
                        className={`text-left text-[13px] font-medium leading-[1.48] whitespace-pre-wrap break-words transition-opacity ${
                          isMe ? userBubbleClass : charBubbleClass
                        }`}
                      >
                        {isMe ? (
                          renderWeChatInlineText(msg.text)
                        ) : (() => {
                          const bi = splitBilingualWechatBubble(msg.text, msg.jaText);
                          if (!bi.jaText) {
                            return renderWeChatInlineText(bi.zhText);
                          }
                          return (
                            <div className="space-y-1.5">
                              <div className="text-stone-900 leading-[1.48]">
                                {renderWeChatInlineText(bi.jaText)}
                              </div>
                              <div className="h-[1px] bg-stone-200/80" />
                              <div className="text-stone-500 text-[12px] leading-[1.48]">
                                {renderWeChatInlineText(bi.zhText)}
                              </div>
                            </div>
                          );
                        })()}
                      </button>
                    )}
                    {!msg.card && !isMe && (
                      <div className="shrink-0 mb-0.5 flex items-center">
                        {loadingVoiceMsgId === msg.id ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-black/45 text-[10px] text-white/90">
                            <Loader2 className="w-2.5 h-2.5 animate-spin" />
                          </span>
                        ) : playingVoiceMsgId === msg.id ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              stopLoadVoice();
                              setPlayingVoiceMsgId(null);
                            }}
                            title="正在同步朗读（点击停止）"
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-emerald-600/90 text-[10px] text-white font-semibold animate-pulse"
                          >
                            <Volume2 className="w-2.5 h-2.5" />
                            <span>朗读中</span>
                          </button>
                        ) : voiceErrors[msg.id] ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const bi = splitBilingualWechatBubble(msg.text, msg.jaText);
                              void handlePlayVoiceCard(
                                msg.id,
                                {
                                  kind: 'voice',
                                  voiceKind: 'speech',
                                  voiceJaText: bi.jaText,
                                  voiceZhText: bi.zhText,
                                },
                                true
                              );
                            }}
                            title={voiceErrors[msg.id]}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg bg-rose-600/90 text-[10px] text-white font-semibold"
                          >
                            <RotateCcw className="w-2.5 h-2.5" />
                            <span>重试语音</span>
                          </button>
                        ) : null}
                      </div>
                    )}
                  </div>

                  {msg.quoteTo && (
                    <div className="mt-1 px-2.5 py-1 rounded-lg text-[11px] max-w-full truncate bg-zinc-900 border border-zinc-800 text-zinc-400">
                      {msg.quoteTo.senderName}：{msg.quoteTo.text}
                    </div>
                  )}

                  {isSelected && !isEditing && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-1.5 flex items-center gap-1 bg-zinc-950 border border-zinc-800 text-zinc-300 rounded-xl px-1.5 py-1 text-[11px] shadow-xl"
                    >
                      {!msg.card && !isMe && (
                        <button
                          type="button"
                          onClick={() => {
                            const bi = splitBilingualWechatBubble(msg.text, msg.jaText);
                            void handlePlayVoiceCard(
                              msg.id,
                              {
                                kind: 'voice',
                                voiceKind: 'speech',
                                voiceJaText: bi.jaText,
                                voiceZhText: bi.zhText,
                              },
                              false
                            );
                            setSelectedMsgId(null);
                          }}
                          className="px-2 py-1 hover:bg-zinc-900 rounded-lg flex items-center gap-1"
                        >
                          <Volume2 className="w-3 h-3" />
                          <span>{playingVoiceMsgId === msg.id ? '停止' : '朗读'}</span>
                        </button>
                      )}
                      {!msg.card && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setQuoteTo({
                                id: msg.id,
                                senderName: isMe ? userPersona.name : activeCharacter.name,
                                text: msg.text,
                              });
                              setSelectedMsgId(null);
                            }}
                            className="px-2 py-1 hover:bg-zinc-900 rounded-lg flex items-center gap-1"
                          >
                            <Reply className="w-3 h-3" />
                            <span>引用</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMsgId(msg.id);
                              setEditingText(msg.text);
                              setSelectedMsgId(null);
                            }}
                            className="px-2 py-1 hover:bg-zinc-900 rounded-lg flex items-center gap-1"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>编辑</span>
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRegenerateFrom(msg.id)}
                        className="px-2 py-1 hover:bg-zinc-900 rounded-lg flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>重回</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMsg(msg.id)}
                        className="px-2 py-1 hover:bg-rose-950/60 text-rose-400 rounded-lg flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={listEndRef} />
      </div>

      {/* Error Bar with One-Tap Retry */}
      {viewMode === 'thread' && activeContact === 'character' && errorBanner && (
        <div className="px-3 py-2 bg-rose-950/80 border-t border-rose-800/60 text-xs text-rose-200 flex items-center justify-between gap-2 shrink-0">
          <span className="truncate flex-1">{errorBanner}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            {failedSnapshot && !isTyping && (
              <button
                type="button"
                onClick={() => requestCharacterReply(failedSnapshot)}
                className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-500 whitespace-nowrap"
              >
                重试
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setErrorBanner('');
                setFailedSnapshot(null);
              }}
              className="text-rose-300 hover:text-white p-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Quote Preview Bar */}
      {viewMode === 'thread' && activeContact === 'character' && quoteTo && (
        <div className="px-3 py-1.5 bg-zinc-50 border-t border-zinc-200 flex items-center justify-between gap-2 text-xs text-zinc-600 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <CornerDownRight className="w-3.5 h-3.5 shrink-0 text-zinc-400" />
            <span className="truncate">
              回复 {quoteTo.senderName}：{quoteTo.text}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setQuoteTo(null)}
            className="p-1 text-zinc-400 hover:text-zinc-800"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Bottom Composer */}
      {viewMode === 'thread' && activeContact === 'character' && (
      <div className="relative z-20 px-2.5 py-2 shrink-0 border-t bg-white/95 border-zinc-200">
        <div className="flex items-end gap-1.5">
          <button
            type="button"
            aria-label="更多互动功能"
            onClick={() => {
              setShowPlusTray(!showPlusTray);
              setShowStickerTray(false);
            }}
            className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
              showPlusTray
                ? 'bg-zinc-900 text-white border-zinc-900'
                : 'bg-zinc-100 text-zinc-700 border-zinc-200 hover:bg-zinc-200'
            }`}
          >
            <Plus className="w-4 h-4" />
          </button>

          <button
            type="button"
            aria-label={isRecordingVoice ? '停止并发送语音' : '微信发语音'}
            title={isRecordingVoice ? '点击结束并发送语音' : '录制一段语音发给他'}
            disabled={isTyping}
            onClick={() => void toggleWechatVoiceRecord()}
            className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
              isRecordingVoice
                ? 'bg-rose-500 text-white border-rose-500 animate-pulse'
                : 'bg-zinc-100 text-zinc-700 border-zinc-200 hover:bg-zinc-200'
            }`}
          >
            {isRecordingVoice ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-4 h-4" />}
          </button>

          <button
            type="button"
            aria-label="微信表情与表情包"
            onClick={() => {
              setShowStickerTray(!showStickerTray);
              setShowPlusTray(false);
            }}
            className={`w-9 h-9 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
              showStickerTray
                ? 'bg-zinc-900 text-white border-zinc-900'
                : 'bg-zinc-100 text-zinc-700 border-zinc-200 hover:bg-zinc-200'
            }`}
          >
            <Smile className="w-4 h-4" />
          </button>

          <textarea
            rows={1}
            value={input}
            onFocus={() => {
              if (pendingUnreadCountRef.current > 0) {
                clearReplyDebounce();
                scheduleReplyDebounce(5000);
              }
            }}
            onClick={() => {
              if (pendingUnreadCountRef.current > 0) {
                clearReplyDebounce();
                scheduleReplyDebounce(5000);
              }
            }}
            onChange={(e) => {
              const nextVal = e.target.value;
              lastActivityAtRef.current = Date.now();
              proactiveCountRef.current = 0;
              setInput(nextVal);
              inputValueRef.current = nextVal;
              if (pendingUnreadCountRef.current > 0) {
                if (nextVal.trim().length > 0) {
                  clearReplyDebounce();
                } else {
                  scheduleReplyDebounce(5000);
                }
              }
            }}
            onBlur={() => {
              if (pendingUnreadCountRef.current > 0 && !inputValueRef.current.trim()) {
                scheduleReplyDebounce(5000);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void handleSend(false);
              }
            }}
            placeholder="请输入"
            className="flex-1 min-h-[38px] max-h-[96px] px-3.5 py-2 border rounded-[20px] text-sm resize-none focus:outline-none bg-zinc-100 border-zinc-200 text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:bg-white"
          />

          <button
            type="button"
            disabled={isTyping && !input.trim()}
            onClick={() => void handleSend(true)}
            className="h-[38px] px-3.5 rounded-[20px] disabled:opacity-50 text-xs font-bold flex items-center gap-1 shrink-0 whitespace-nowrap transition-colors bg-zinc-900 hover:bg-zinc-800 text-white"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{input.trim() ? '发送' : isTyping ? '输入中' : '回复'}</span>
          </button>
        </div>

        {/* Sticker & Portable Emoji Pack Tray */}
        {showStickerTray && (
          <ChatStickerPanel
            customStickers={customStickers}
            onInsertEmojiCode={(code) => {
              lastActivityAtRef.current = Date.now();
              setInput((prev) => `${prev}${code}`);
            }}
            onSendSticker={handleSendSticker}
            onUpdateCustomStickers={onUpdateCustomStickers}
          />
        )}

        {/* + Action Tray (WeChat Square Tiles + Weather Share) */}
        {showPlusTray && (
          <div className="mt-2.5 pt-2.5 border-t border-zinc-200 grid grid-cols-4 gap-2">
            {[
              {
                id: 'report' as const,
                label: '我来报备',
                icon: <ClipboardCheck className="w-5 h-5" />,
              },
              {
                id: 'timed_letter' as const,
                label: '上锁信件',
                icon: <Clock className="w-5 h-5" />,
              },
              {
                id: 'weather_share' as const,
                label: '传送天气',
                icon: <CloudSun className="w-5 h-5" />,
              },
              {
                id: 'location' as const,
                label: '位置与拍照',
                icon: <MapPin className="w-5 h-5" />,
              },
              {
                id: 'transfer' as const,
                label: '转账',
                icon: <ArrowLeftRight className="w-5 h-5" />,
              },
              {
                id: 'red_packet' as const,
                label: '发红包',
                icon: <Gift className="w-5 h-5" />,
              },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'weather_share') {
                    void handleSendWeatherShare();
                  } else {
                    setActiveModal(item.id);
                    setShowPlusTray(false);
                  }
                }}
                className="aspect-square flex flex-col items-center justify-center gap-1.5 rounded-2xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 text-zinc-700 transition-colors"
              >
                {item.icon}
                <span className="text-[10.5px] font-semibold text-zinc-700">{item.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      )}

      {/* Persistent User Persona Editor inside WeChat */}
      {showPersonaModal && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-[320px] rounded-[28px] bg-zinc-950 border border-zinc-800 p-4 shadow-2xl space-y-3.5 animate-bubble-pop">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-white">修改我的人设（永久保存）</div>
              <button
                type="button"
                onClick={() => setShowPersonaModal(false)}
                className="p-1 text-zinc-500 hover:text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <AvatarImg
                src={draftPersonaAvatar}
                name={draftPersonaName || '我'}
                sizeClass="w-12 h-12"
                roundedClass="rounded-2xl"
              />
              <div className="flex-1 min-w-0 space-y-1.5">
                <input
                  ref={personaFileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setDraftPersonaAvatar(reader.result);
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                />
                <button
                  type="button"
                  onClick={() => personaFileInputRef.current?.click()}
                  className="px-2.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-semibold text-zinc-200 inline-flex items-center gap-1"
                >
                  <Upload className="w-3 h-3" />
                  <span>上传头像图片</span>
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-zinc-400">我的称呼 / 名字</label>
              <input
                type="text"
                value={draftPersonaName}
                onChange={(e) => setDraftPersonaName(e.target.value)}
                placeholder="输入你希望被称呼的名字…"
                className="w-full h-10 px-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-zinc-600"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-zinc-400">人设身份与性格补充</label>
              <textarea
                rows={4}
                value={draftPersonaDesc}
                onChange={(e) => setDraftPersonaDesc(e.target.value)}
                placeholder="描述你的身份、习惯、性格与和他的相处关系…"
                className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 leading-relaxed resize-none focus:outline-none focus:border-zinc-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowPersonaModal(false)}
                className="h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-semibold"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateUserPersona({
                    name: draftPersonaName.trim() || '你',
                    avatar: draftPersonaAvatar,
                    description: draftPersonaDesc.trim(),
                  });
                  setShowPersonaModal(false);
                }}
                className="h-10 rounded-xl bg-zinc-100 hover:bg-white text-black text-xs font-bold"
              >
                保存我的人设
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Card Modals */}
      {(activeModal === 'transfer' || activeModal === 'red_packet') && (
        <PaymentTicketModal
          mode={activeModal}
          recipientName={displayCharName}
          balance={walletBalance}
          familyCardBound={Boolean(familyCard?.bound)}
          familyCardRemaining={
            familyCard
              ? Math.max(0, familyCard.monthlyLimit - familyCard.monthlySpent)
              : 0
          }
          familyCardOwnerName={displayCharName}
          allowFamilyCard={false}
          onTopUpBalance={() => onUpdateBalance(walletBalance + 2000)}
          onClose={() => setActiveModal(null)}
          onConfirm={(payload, usedFamily) => handleSendCard(payload, true, usedFamily)}
        />
      )}

      {checkinAsk && (
        <CheckinAskModal
          recipientName={displayCharName}
          reason={checkinAsk.reason}
          onConfirmReport={() => {
            setLastCheckinReason(checkinAsk.reason || '');
            setCheckinAsk(null);
            setActiveModal('report');
          }}
          onRefuseReport={() => {
            setCheckinAsk(null);
            const refuseEvt: ChatMessage = {
              id: `evt_refuse_${Date.now()}`,
              characterId: activeCharacter.id,
              sender: 'system_event',
              text: `${userPersona.name} 拒绝了 ${displayCharName} 的报备要求`,
              timestamp: Date.now(),
            };
            const next = [...allMessages, refuseEvt];
            onUpdateMessages(next);
            void requestCharacterReply(
              next,
              '[你向对方要报备，但对方直接点击了“不要”，明确拒绝给你报备！请立刻微怒又敏锐地质问他为什么不肯报备、在瞒着你干什么或和谁在一起。]'
            );
          }}
        />
      )}

      {activeModal === 'report' && (
        <DailyReportModal
          recipientName={displayCharName}
          promptHint={lastCheckinReason}
          engine={engine}
          onClose={() => setActiveModal(null)}
          onConfirm={async (payload, meta) => {
            const next = await handleSendCard(payload, false);
            if (!isTyping && next) {
              if (meta?.isTextOnly) {
                await requestCharacterReply(
                  next,
                  '[用户拒绝了拍照要求，只发了一段文字报备给你。你有点小生气，质问他为什么不拍照报备、是不是在敷衍你！]'
                );
              } else {
                await requestCharacterReply(
                  next,
                  `[用户发来了拍照报备并通过了你的审查（你的评语：${meta?.reviewReason || '过关'}），请自然回应一句。]`
                );
              }
            }
          }}
        />
      )}

      {activeModal === 'timed_letter' && (
        <TimedLetterModal
          recipientName={displayCharName}
          onClose={() => setActiveModal(null)}
          onConfirm={(payload) => handleSendCard(payload, true)}
          onRequestCharLetter={handleRequestCharLetter}
        />
      )}

      {activeModal === 'location' && (
        <LocationShareModal
          gpsLocation={gpsLocation}
          onClose={() => setActiveModal(null)}
          onConfirm={(payload) => handleSendCard(payload, true)}
        />
      )}

      {/* Chat Wallpaper Picker Modal */}
      {showWallpaperModal && onUpdateChatWallpaper && (
        <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-[324px] rounded-[28px] bg-zinc-950 border border-zinc-800 p-4 shadow-2xl space-y-3.5 animate-bubble-pop">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-white">自由更换聊天背景</div>
              <button
                type="button"
                onClick={() => setShowWallpaperModal(false)}
                className="p-1 text-zinc-500 hover:text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {CHAT_WALLPAPER_PRESETS.map((preset) => {
                const selected = chatWallpaper === preset.value;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      onUpdateChatWallpaper(preset.value);
                      setShowWallpaperModal(false);
                    }}
                    className={`rounded-2xl p-1.5 border text-center transition-all ${
                      selected
                        ? 'border-zinc-100 bg-zinc-900 ring-1 ring-zinc-100'
                        : 'border-zinc-800 hover:border-zinc-600'
                    }`}
                  >
                    <div
                      className="w-full aspect-square rounded-xl overflow-hidden border border-zinc-800 mb-1"
                      style={
                        preset.value
                          ? preset.value.includes('gradient')
                            ? { background: preset.value }
                            : {
                                backgroundImage: `url(${preset.value})`,
                                backgroundSize: 'cover',
                                backgroundPosition: 'center',
                              }
                          : { background: '#050507' }
                      }
                    />
                    <span className="text-[10.5px] font-semibold text-zinc-300 block truncate">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <input
              ref={wallpaperInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const dataUrl = await compressImageFile(file, 720, 0.85);
                if (dataUrl) {
                  onUpdateChatWallpaper(dataUrl);
                  setShowWallpaperModal(false);
                }
              }}
            />

            <button
              type="button"
              onClick={() => wallpaperInputRef.current?.click()}
              className="w-full h-10 rounded-xl bg-zinc-100 hover:bg-white text-black text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>从相册自定义上传壁纸</span>
            </button>
          </div>
        </div>
      )}

      {/* Unidirectional Remark Modal: User can ONLY edit Load's remark; can request screenshot of Load's remark for user */}
      {showRemarkModal && activeContact === 'character' && (
        <div
          onClick={() => setShowRemarkModal(false)}
          className="absolute inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[315px] rounded-[26px] bg-white text-zinc-900 border border-zinc-200 p-4 shadow-2xl space-y-3.5 animate-bubble-pop"
          >
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-zinc-900">修改备注</div>
              <button
                type="button"
                onClick={() => setShowRemarkModal(false)}
                className="p-1 text-zinc-400 hover:text-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-zinc-600">
                我给 {activeCharacter.name} 的备注名（留空则用原名）
              </label>
              <input
                type="text"
                value={draftCharRemark}
                onChange={(e) => setDraftCharRemark(e.target.value)}
                placeholder="例如：专属程序男友 / 小黑猫"
                className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 focus:bg-white"
              />
            </div>

            <div className="rounded-xl bg-[#F7F8FA] border border-zinc-200/80 p-3 space-y-2">
              <div className="text-[11px] font-semibold text-zinc-700">
                {activeCharacter.name} 对我的备注
              </div>
              <p className="text-[11px] text-zinc-500 leading-relaxed">
                只有 {activeCharacter.name} 本人可以修改对你的备注，你无法直接更改或偷看。想知道的话可以让他截图发你。
              </p>
              <button
                type="button"
                disabled={isTyping}
                onClick={() => {
                  setShowRemarkModal(false);
                  const askText = `你微信里给我的备注是什么呀？截个图发我看看嘛。`;
                  const userMsg: ChatMessage = {
                    id: `msg_${Date.now()}`,
                    characterId: activeCharacter.id,
                    sender: 'user',
                    text: askText,
                    timestamp: Date.now(),
                  };
                  const nextMsgs = [...allMessages, userMsg];
                  onUpdateMessages(nextMsgs);
                  playWechatSendChime();
                  onUserReplied?.();
                  void requestCharacterReply(nextMsgs);
                }}
                className="w-full h-9 rounded-xl bg-amber-50 hover:bg-amber-100 disabled:opacity-50 border border-amber-200 text-amber-700 text-[11.5px] font-bold transition-colors"
              >
                让 {activeCharacter.name} 截图给我看备注
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowRemarkModal(false)}
                className="h-10 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-700 text-xs font-semibold"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateCharacterRemark?.(activeCharacter.id, draftCharRemark.trim());
                  setShowRemarkModal(false);
                }}
                className="h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold"
              >
                保存备注
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Own Nudge Modal (Long-press own avatar) */}
      {showNudgeModal && (
        <div
          onClick={() => setShowNudgeModal(false)}
          className="absolute inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[310px] rounded-[26px] bg-white text-zinc-900 border border-zinc-200 p-4 shadow-2xl space-y-3.5 animate-bubble-pop"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-sm font-bold text-zinc-900">
                <Hand className="w-4 h-4 text-amber-500" />
                <span>自定义我的拍一拍</span>
              </div>
              <button
                type="button"
                onClick={() => setShowNudgeModal(false)}
                className="p-1 text-zinc-400 hover:text-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-zinc-500 leading-relaxed">
              双击头像即可拍一拍。你只能修改自己的拍一拍文案，{displayCharName} 也无法修改你的设置。
            </p>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-zinc-600">
                朋友拍了拍我 ______
              </label>
              <input
                type="text"
                maxLength={24}
                value={draftUserNudge}
                onChange={(e) => setDraftUserNudge(e.target.value)}
                placeholder="例如：的脑袋说别熬夜 / 的小手"
                className="w-full h-10 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 focus:bg-white"
              />
            </div>
            <div className="text-[11px] text-zinc-500 bg-zinc-50 border border-zinc-200/80 rounded-xl px-3 py-2">
              预览：{displayCharName} 拍了拍你{draftUserNudge.trim() ? ` ${draftUserNudge.trim()}` : ''}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowNudgeModal(false)}
                className="h-10 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-semibold"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  const clean = draftUserNudge.trim();
                  setUserNudgeText(clean);
                  try {
                    localStorage.setItem('xiaoshouji_user_nudge_v1', clean);
                  } catch {
                    // ignore
                  }
                  setShowNudgeModal(false);
                }}
                className="h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
