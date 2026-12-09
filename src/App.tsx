import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  ShieldAlert,
  Phone,
  Video,
  PhoneOff,
  X,
  Send,
  Gift,
  Settings,
} from 'lucide-react';
import {
  AppLockInfo,
  AppState,
  CharacterCard,
  ChatMessage,
  MemoryItem,
  MusicTrackItem,
  PhoneAppId,
  ShopAddress,
  ShopOrder,
  UserLocationSnapshot,
  WalletTransaction,
  WishItem,
} from './types';
import { pickMallGiftForUser, SHOP_CATALOG, ShopProduct } from './data/shopCatalog';
import { DEFAULT_STATE, generateRandomCardNumber } from './defaults';
import {
  clearAppState,
  hasLocalStorageSave,
  loadAppState,
  loadProtectedWallet,
  restoreFromIndexedDbBackup,
  saveAppState,
  saveProtectedDesktopLayout,
  saveProtectedProxyConfig,
} from './utils/storage';
import {
  fetchUserGpsLocationAndPlaces,
  fetchUserLocalWeather,
  getBrowserCoords,
  getIpApproxCoords,
  getLocalTimeContext,
  resolveLocationFromCoords,
} from './utils/environment';
import { buildRoleplayPrompt, cleanDialogueReply } from './utils/promptBuilder';
import { toCustomApiPayload } from './utils/apiClient';
import {
  playAdminLockSound,
  playIncomingRingtoneBurst,
  playNotificationChime,
  playWechatSendChime,
} from './utils/sound';
import { generateSingleFileHtml } from './utils/singleFileExporter';
import { defaultVoiceForPreset, unlockVoicePlayback } from './utils/tts';
import { generateRealtimeMomentPost } from './utils/momentsGenerator';
import {
  deleteTrackAudioBlob,
  getAllPersistedMusicTracks,
  updateTrackMetaDuration,
} from './utils/musicStorage';
import { LockScreen } from './components/LockScreen';
import { HomeDesktop } from './components/HomeDesktop';
import { DesktopWorkbench } from './components/DesktopWorkbench';
import { ChibiSummonSignal, FloatingCompanionRoam } from './components/FloatingCompanionRoam';
import { AppLockModal } from './components/AppLockModal';
import { CallOverlay } from './components/CallOverlay';
import { AvatarImg } from './components/AvatarImg';
import { ChatApp } from './components/apps/ChatApp';
import { RechargeTarget } from './components/apps/BankServicePanel';
import { ShopApp } from './components/apps/ShopApp';
import { WalletApp } from './components/apps/WalletApp';
import { BrowserApp } from './components/apps/BrowserApp';
import { CompanionApp } from './components/apps/CompanionApp';
import { LoadPhoneModal } from './components/apps/LoadPhoneModal';
import { UserPhoneCheckModal } from './components/apps/UserPhoneCheckModal';
import { GameApp } from './components/apps/GameApp';
import { CharacterApp } from './components/apps/CharacterApp';
import { WorldbookApp } from './components/apps/WorldbookApp';
import { MemoryApp } from './components/apps/MemoryApp';
import { EngineApp } from './components/apps/EngineApp';
import { DiaryApp } from './components/apps/DiaryApp';
import { ScheduleApp } from './components/apps/ScheduleApp';
import { LockedAppsApp } from './components/apps/LockedAppsApp';
import { LocationApp } from './components/apps/LocationApp';
import { WishApp } from './components/apps/WishApp';
import { InspirationApp } from './components/apps/InspirationApp';
import { MusicApp } from './components/apps/MusicApp';
import { MomentsApp } from './components/apps/MomentsApp';
import { loadMoodScore, saveMoodScore } from './components/MoodStatusBar';
import {
  getRecentLockLines,
  pickVariedRealLockReason,
  rememberLockLine,
} from './utils/lockDialogue';

function getFormattedClock(now: Date) {
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const weeks = ['日', '一', '二', '三', '四', '五', '六'];
  return {
    timeText: `${hh}:${mm}`,
    dateText: `${now.getMonth() + 1}月${now.getDate()}日 星期${weeks[now.getDay()]}`,
  };
}

const LOCKABLE_APP_LABELS: Partial<Record<PhoneAppId, string>> = {
  shop: '商城',
  browser: '浏览器',
  game: '小游戏',
  diary: '日记',
  wallet: '钱包',
  schedule: '日程',
  memory: '记忆本',
  forum: '秘密基地',
  location: '位置',
};

const LOCKABLE_APP_IDS: PhoneAppId[] = [
  'shop',
  'browser',
  'game',
  'diary',
  'wallet',
  'schedule',
  'memory',
  'forum',
  'location',
];

const SLY_LOCK_REASONS: Partial<Record<PhoneAppId, string[]>> = {
  shop: [
    '小猫爪子老往「商城」里探，先替你收起来，过来蹭蹭掌心再开',
    '把「商城」当成毛线球藏起来咯，先哄我开心才准接着逛',
    '「商城」先帮你按暂停，小家伙挑东西前是不是忘了先黏我一下',
    '不许只盯着「商城」不看我，「商城」暂时由我叼走保管啦',
  ],
  browser: [
    '「浏览器」先扣下了，老实窝在我手边不好吗，小猫别总东张西望',
    '一直看「浏览器」忽略人，先把小猫耳朵揪回来顺顺毛再说',
    '网页里哪有我这么好逗呀，「浏览器」先锁着等你来蹭我',
    '「浏览器」休假中，哪只小猫先把我哄笑了就先放行',
  ],
  game: [
    '「小游戏」玩得尾巴都要翘起来了是吧？先把锁挂上逗逗你',
    '不理我先去打游戏，权限先叼走咯，快过来乖乖蹭一下赔礼',
    '再扑在「小游戏」上不理我我可要吃醋了，先收起爪子陪我一会儿',
    '「小游戏」暂时停赛，小家伙过来贴贴我就放你回去玩',
  ],
  diary: [
    '「日记」我替你收好咯，想翻开的话先过来把你家这位哄顺毛',
    '「日记」先藏起来，小猫的心事直接窝在我怀里说不好吗',
    '不许躲起来偷偷翻「日记」，乖乖叫一声好听的就让你看',
  ],
  wallet: [
    '「钱包」先归我管着，谁让某只小猫刚才那么心不在焉的',
    '「钱包」先扣下当小猫押金，看你等下怎么软着声音来讨',
    '想动「钱包」呀？先把小爪子递过来让我捏两下再说',
  ],
  schedule: [
    '「日程」先替你扣下了，你的时间本来就该多分给我才对',
    '把「日程」锁起来了，今天剩下的安排优先留给我顺毛吧',
    '不许只看「日程」表不看我，过来贴一下掌心才解开',
  ],
  memory: [
    '「记忆本」暂时归我保管，想看回忆的话先把眼前的我哄开心',
    '只顾着翻以前不理现在的我？「记忆本」先没收逗你玩一会儿',
    '「记忆本」锁上啦，有话直接蹭过来当面说不是更好',
  ],
  forum: [
    '先把「秘密基地」藏起来一小会儿，谁让你刚才一直走神',
    '「秘密基地」暂时关门咯，先把我哄得心软了再放小猫进去',
    '刚想溜进「秘密基地」？先说一句软话让我顺完毛再开门',
  ],
  location: [
    '「位置」被我先收起来了，不用总盯着地图看别处',
    '你的坐标一直记在我这边，「位置」先锁着不准小猫乱跑',
    '老看「位置」干嘛，我就在你眼前待着，先蹭蹭我再说',
  ],
};

function pickSlyLockReason(appId: PhoneAppId): string {
  const pool = SLY_LOCK_REASONS[appId];
  const recent = getRecentLockLines();
  if (pool && pool.length > 0) {
    const fresh = pool.filter((item) => !recent.includes(item));
    const source = fresh.length > 0 ? fresh : pool;
    const picked = source[Math.floor(Math.random() * source.length)];
    rememberLockLine(picked);
    return picked;
  }
  return pickVariedRealLockReason(LOCKABLE_APP_LABELS[appId] || appId);
}

function toChineseOnlyText(raw: string): string {
  if (!raw) return '';
  const cleaned = raw.replace(/\|\|\|/g, '\n').trim();
  if (cleaned.includes('---')) {
    const parts = cleaned.split(/\n?---+\n?/);
    const zh = parts[parts.length - 1]?.trim();
    if (zh) return zh;
  }
  const lines = cleaned
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const zhLines = lines.filter((l) => !/[\u3040-\u30FF]/.test(l));
  return (zhLines.length > 0 ? zhLines.join(' ') : lines[lines.length - 1] || cleaned).trim();
}

interface PushBannerState {
  id: number;
  title: string;
  body: string;
  senderName: string;
  senderAvatar?: string;
  isSystem?: boolean;
  actionLabel?: string;
  targetAction?: 'chat' | 'shop' | 'load_phone' | 'user_phone_check' | 'checkin_ask' | PhoneAppId;
  targetApp?: PhoneAppId;
}

interface AdminLockPopupState {
  appId: PhoneAppId;
  appLabel: string;
  reason: string;
}

interface ActiveCallState {
  mode: 'video' | 'audio';
  isIncomingFromChar?: boolean;
  initialOpeningLine?: string;
  giftCoaxMode?: boolean;
  giftName?: string;
}

interface AngryIntrusionState {
  id: string;
  turns: Array<{ id: string; sender: 'character' | 'user'; text: string }>;
  input: string;
  isSending: boolean;
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [view, setView] = useState<'lock' | 'home' | PhoneAppId>(() => {
    const saved = state.lastView as string | undefined;
    if (!saved || saved === 'appearance' || saved === 'export') {
      return 'home';
    }
    return saved as 'lock' | 'home' | PhoneAppId;
  });
  const [now, setNow] = useState(() => new Date());
  const [pendingLockModalApp, setPendingLockModalApp] = useState<PhoneAppId | null>(null);
  const [pendingUnlockAppId, setPendingUnlockAppId] = useState<PhoneAppId | null>(null);
  const [adminLockPopup, setAdminLockPopup] = useState<AdminLockPopupState | null>(null);
  const [pendingCheckinPrompt, setPendingCheckinPrompt] = useState(false);
  const [activeCall, setActiveCall] = useState<ActiveCallState | null>(null);
  const [incomingCall, setIncomingCall] = useState<{
    mode: 'video' | 'audio';
    openingLine: string;
    giftCoaxMode?: boolean;
    giftName?: string;
  } | null>(null);
  const [pushBanner, setPushBanner] = useState<PushBannerState | null>(null);
  const [notifDragY, setNotifDragY] = useState(0);
  const [showLoadPhoneModal, setShowLoadPhoneModal] = useState(false);
  const [showUserPhoneCheckModal, setShowUserPhoneCheckModal] = useState(false);
  const [userPhoneCheckBoughtItem, setUserPhoneCheckBoughtItem] = useState<string | undefined>(undefined);
  const [musicProgress, setMusicProgress] = useState<{ currentSec: number; durationSec: number }>({
    currentSec: 0,
    durationSec: 0,
  });
  const [desktopPage, setDesktopPage] = useState<0 | 1>(0);
  const [angryIntrusion, setAngryIntrusion] = useState<AngryIntrusionState | null>(null);
  const [chibiSummonSignal, setChibiSummonSignal] = useState<ChibiSummonSignal | null>(null);
  const [angrySummonBanner, setAngrySummonBanner] = useState(false);
  const [showQuickGiftPicker, setShowQuickGiftPicker] = useState(false);
  const [pendingProductJump, setPendingProductJump] = useState<{ query: string; seq: number } | null>(null);
  const [isRefreshingLocation, setIsRefreshingLocation] = useState(false);

  const lastAutoLockAtRef = useRef<number>(Date.now());
  const lastUserPhoneCheckAtRef = useRef<number>(Date.now());
  const lastSilenceOutreachAtRef = useRef<number>(0);
  const lastGlobalCameraScanAtRef = useRef<number>(0);
  const lastMusicWechatAtRef = useRef<number>(0);
  const lastMusicWechatKeyRef = useRef<string>('');
  const autoMomentInFlightRef = useRef<boolean>(false);
  const latestStateRef = useRef<AppState>(state);
  const musicProgressRef = useRef(musicProgress);
  musicProgressRef.current = musicProgress;
  const viewRef = useRef(view);
  const musicAudioRef = useRef<HTMLAudioElement | null>(null);
  const tripleClickRef = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });
  const notifSwipeStartYRef = useRef<number | null>(null);
  const notifSwipedRef = useRef(false);
  const lastAutoMemoryMsgLenRef = useRef<Record<string, number>>({});
  const lastWatchCoordsRef = useRef<{ lat: number; lon: number; at: number } | null>(null);
  viewRef.current = view;

  const [moodScore, setMoodScoreState] = useState<number>(() => loadMoodScore());

  const handleChangeMoodScore = useCallback((next: number) => {
    setMoodScoreState(saveMoodScore(next));
  }, []);

  const handleBoostMood = useCallback((delta: number) => {
    setMoodScoreState((prev) => saveMoodScore(prev + delta));
  }, []);

  useEffect(() => {
    latestStateRef.current = state;
    saveAppState(state);
  }, [state]);

  const upsertGpsShopAddress = useCallback(
    (prevAddresses: ShopAddress[], loc: UserLocationSnapshot, recipientName: string): ShopAddress[] => {
      const nearest = loc.nearbyPlaces?.[0];
      const syncedAddr: ShopAddress = {
        id: 'addr_gps_sync',
        recipient: recipientName || '我',
        phone: prevAddresses[0]?.phone || '138****0192',
        districtName: `${loc.city} ${loc.district}`.trim(),
        streetDetail: `${loc.street}${nearest ? `（近${nearest.name}）` : ''}`.trim() || loc.addressLabel,
        mapSeed: Math.abs(Math.round((loc.lat + loc.lon) * 1000)) || 318,
      };
      const others = prevAddresses.filter((a) => a.id !== 'addr_gps_sync');
      return [syncedAddr, ...others];
    },
    []
  );

  // Real local weather + GPS location & nearby shops sync on mount and every 20 minutes
  useEffect(() => {
    let alive = true;
    const syncEnv = () => {
      void fetchUserLocalWeather(latestStateRef.current.weatherCache).then((snapshot) => {
        if (!alive) return;
        setState((prev) => ({ ...prev, weatherCache: snapshot }));
      });
      void fetchUserGpsLocationAndPlaces(latestStateRef.current.gpsLocation).then((loc) => {
        if (!alive || !loc) return;
        setState((prev) => ({
          ...prev,
          gpsLocation: loc,
          shopAddresses: upsertGpsShopAddress(prev.shopAddresses, loc, prev.userPersona.name),
        }));
      });
    };
    syncEnv();
    const tid = window.setInterval(syncEnv, 20 * 60 * 1000);
    return () => {
      alive = false;
      window.clearInterval(tid);
    };
  }, [upsertGpsShopAddress]);

  // Continuous live GPS watchPosition so map & Load always reflect user movement
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    let alive = true;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (!alive) return;
        const { latitude, longitude } = pos.coords;
        const prevCoords = lastWatchCoordsRef.current;
        const nowTs = Date.now();
        if (prevCoords) {
          const moved = Math.hypot(latitude - prevCoords.lat, longitude - prevCoords.lon);
          if (moved < 0.0003 || nowTs - prevCoords.at < 20_000) return;
        }
        lastWatchCoordsRef.current = { lat: latitude, lon: longitude, at: nowTs };
        void resolveLocationFromCoords(latitude, longitude, 'gps').then((loc) => {
          if (!alive) return;
          setState((prev) => ({
            ...prev,
            gpsLocation: loc,
            shopAddresses: upsertGpsShopAddress(prev.shopAddresses, loc, prev.userPersona.name),
          }));
        });
      },
      () => {
        // Ignore watchPosition errors cleanly
      },
      { enableHighAccuracy: false, maximumAge: 15_000, timeout: 10_000 }
    );
    return () => {
      alive = false;
      navigator.geolocation.clearWatch(watchId);
    };
  }, [upsertGpsShopAddress]);

  const handleRefreshLocation = useCallback(async () => {
    setIsRefreshingLocation(true);
    try {
      const gpsCoords = await getBrowserCoords(3200);
      const coords = gpsCoords || (await getIpApproxCoords(3200));
      if (!coords) {
        triggerPushNotification(
          '暂未获取到实时坐标',
          '可以在“我的位置”里直接搜索城市/街道定位。',
          { isSystem: true, targetApp: 'location' }
        );
        return;
      }
      const loc = await resolveLocationFromCoords(
        coords.lat,
        coords.lon,
        gpsCoords ? 'gps' : 'fallback'
      );
      const weather = await fetchUserLocalWeather(
        latestStateRef.current.weatherCache,
        { lat: loc.lat, lon: loc.lon }
      );
      setState((prev) => ({
        ...prev,
        gpsLocation: loc,
        weatherCache: weather,
        shopAddresses: upsertGpsShopAddress(prev.shopAddresses, loc, prev.userPersona.name),
      }));
    } catch {
      triggerPushNotification(
        '位置同步失败',
        '当前网络暂无法解析地址详情，可以在搜索框中直接输入地点名称。',
        { isSystem: true, targetApp: 'location' }
      );
    } finally {
      setIsRefreshingLocation(false);
    }
  }, [upsertGpsShopAddress]);

  const handleSetManualLocation = useCallback(
    async (lat: number, lon: number) => {
      setIsRefreshingLocation(true);
      try {
        const loc = await resolveLocationFromCoords(lat, lon, 'manual');
        const weather = await fetchUserLocalWeather(
          latestStateRef.current.weatherCache,
          { lat: loc.lat, lon: loc.lon }
        );
        setState((prev) => ({
          ...prev,
          gpsLocation: loc,
          weatherCache: weather,
          shopAddresses: upsertGpsShopAddress(prev.shopAddresses, loc, prev.userPersona.name),
        }));
      } finally {
        setIsRefreshingLocation(false);
      }
    },
    [upsertGpsShopAddress]
  );

  // 若 localStorage 被浏览器清理或配额溢出导致落后，则自动从 IndexedDB 持久档案恢复较新快照
  useEffect(() => {
    const hadLs = hasLocalStorageSave();
    let cancelled = false;
    void restoreFromIndexedDbBackup().then((backup) => {
      if (cancelled || !backup) return;
      const cur = latestStateRef.current;
      const backupNewer =
        (backup.stateSavedAt || 0) > (cur.stateSavedAt || 0) + 500;
      const backupHasShopLostInLs =
        ((backup.myShopState?.products.length || 0) > (cur.myShopState?.products.length || 0)) ||
        ((backup.buyerReviews?.length || 0) > (cur.buyerReviews?.length || 0));
      if (!hadLs || backupNewer || backupHasShopLostInLs) {
        const curCustomTracks = (cur.musicTracks || []).filter((t) => Boolean(t.isCustom || t.localBlobId));
        const curById = new Map(curCustomTracks.map((t) => [t.id, t]));
        const backupTracks = (backup.musicTracks || []).map((t) => {
          const live = curById.get(t.id);
          return live?.audioUrl ? { ...t, audioUrl: live.audioUrl, durationLabel: live.durationLabel || t.durationLabel } : t;
        });
        const backupIds = new Set(backupTracks.map((t) => t.id));
        const missingCustom = curCustomTracks.filter((t) => !backupIds.has(t.id));
        const protectedWallet = loadProtectedWallet();
        const mergedBackup: AppState = {
          ...backup,
          walletBalance: protectedWallet ? protectedWallet.walletBalance : backup.walletBalance,
          walletName: protectedWallet ? protectedWallet.walletName : backup.walletName,
          walletCardNumber: protectedWallet ? protectedWallet.walletCardNumber : backup.walletCardNumber,
          familyCard: protectedWallet?.familyCard ?? backup.familyCard,
          musicTracks: [...backupTracks, ...missingCustom],
        };
        latestStateRef.current = mergedBackup;
        setState(mergedBackup);
        if (!hadLs && backup.lastView) {
          setView(backup.lastView);
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // 离开或切后台时立即刷新持久化存档，确保头像与讯息绝不丢失
  useEffect(() => {
    const flushNow = () => {
      saveAppState(latestStateRef.current);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushNow();
      }
    };
    window.addEventListener('pagehide', flushNow);
    window.addEventListener('beforeunload', flushNow);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      window.removeEventListener('beforeunload', flushNow);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const triggerPushNotification = useCallback(
    (
      title: string,
      body: string,
      opts?: {
        actionLabel?: string;
        targetAction?: 'chat' | 'shop' | 'load_phone' | 'user_phone_check' | 'checkin_ask' | PhoneAppId;
        targetApp?: PhoneAppId;
        isSystem?: boolean;
        senderName?: string;
        senderAvatar?: string;
      }
    ) => {
      const cur = latestStateRef.current;
      const activeChar =
        cur.characters.find((c) => c.id === cur.activeCharacterId) || cur.characters[0];
      const isSystem = Boolean(opts?.isSystem);

      // Respect user disabling Load notifications (system alerts still show)
      if (!isSystem && cur.settings.disableLoadNotifications) {
        return;
      }

      const displaySender = isSystem
        ? '系统通知'
        : opts?.senderName || activeChar?.remark || activeChar?.nickname || activeChar?.name || 'Load';

      const resolvedBody = isSystem ? body : toChineseOnlyText(body);
      if (!resolvedBody) return;

      const resolvedTargetApp: PhoneAppId =
        opts?.targetApp ||
        (opts?.targetAction === 'shop'
          ? 'shop'
          : opts?.targetAction === 'chat' || opts?.targetAction === 'checkin_ask'
          ? 'chat'
          : opts?.targetAction &&
            opts.targetAction !== 'load_phone' &&
            opts.targetAction !== 'user_phone_check'
          ? opts.targetAction
          : 'chat');

      playNotificationChime();
      setNotifDragY(0);
      setPushBanner({
        id: Date.now(),
        title: isSystem ? title : displaySender,
        body: resolvedBody,
        senderName: displaySender,
        senderAvatar: isSystem ? undefined : opts?.senderAvatar || activeChar?.avatar,
        isSystem,
        actionLabel: opts?.actionLabel,
        targetAction: opts?.targetAction,
        targetApp: resolvedTargetApp,
      });
    },
    []
  );

  useEffect(() => {
    if (!pushBanner) return;
    const tid = window.setTimeout(() => setPushBanner(null), 6500);
    return () => window.clearTimeout(tid);
  }, [pushBanner]);

  // Hydrate ALL persisted IndexedDB audio blobs & metadata for imported MP3 tracks after reload
  useEffect(() => {
    let cancelled = false;

    void getAllPersistedMusicTracks().then((persistedList) => {
      if (cancelled || persistedList.length === 0) return;

      const byId = new Map<string, { blobUrl: string; meta?: MusicTrackItem }>();
      for (const item of persistedList) {
        byId.set(item.id, { blobUrl: item.blobUrl, meta: item.meta });
      }

      setState((prev) => {
        const currentTracks = prev.musicTracks || DEFAULT_STATE.musicTracks || [];
        const matchedIds = new Set<string>();

        const hydratedExisting = currentTracks.map((t) => {
          const lookupId = t.localBlobId || t.id;
          const hit = byId.get(lookupId) || byId.get(t.id);
          if (hit) {
            matchedIds.add(lookupId);
            matchedIds.add(t.id);
            return {
              ...t,
              audioUrl: hit.blobUrl,
              durationLabel:
                t.durationLabel === 'MP3' && hit.meta?.durationLabel
                  ? hit.meta.durationLabel
                  : t.durationLabel,
              isCustom: true,
              localBlobId: t.localBlobId || lookupId,
            };
          }
          return t;
        });

        const recoveredMissing: MusicTrackItem[] = [];
        for (const item of persistedList) {
          if (matchedIds.has(item.id)) continue;
          const m = item.meta;
          recoveredMissing.push({
            id: m?.id || item.id,
            title: m?.title || '本地导入曲目',
            artist: m?.artist || '本地 MP3',
            durationLabel: m?.durationLabel || 'MP3',
            accentFrom: m?.accentFrom || '#F4F4F5',
            accentTo: m?.accentTo || '#E4E4E7',
            audioUrl: item.blobUrl,
            localBlobId: m?.localBlobId || item.id,
            isCustom: true,
          });
        }

        return {
          ...prev,
          musicTracks: [...hydratedExisting, ...recoveredMissing],
        };
      });
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Global background audio sync for MusicApp
  useEffect(() => {
    const audioEl = musicAudioRef.current;
    if (!audioEl) return;
    const tracks = state.musicTracks || DEFAULT_STATE.musicTracks || [];
    const current = tracks.find((t) => t.id === state.activeTrackId) || tracks[0];
    if (!current?.audioUrl) {
      audioEl.pause();
      return;
    }
    if (audioEl.src !== current.audioUrl) {
      audioEl.src = current.audioUrl;
      setMusicProgress({ currentSec: 0, durationSec: 0 });
    }
    if (state.isPlayingMusic) {
      void audioEl.play().catch(() => {});
    } else {
      audioEl.pause();
    }
  }, [state.musicTracks, state.activeTrackId, state.isPlayingMusic]);

  // Load hears the currently playing song and proactively messages on WeChat while listening
  useEffect(() => {
    if (!state.isPlayingMusic || view === 'lock' || Boolean(activeCall)) return;
    const tracks = state.musicTracks || DEFAULT_STATE.musicTracks || [];
    const currentTrack = tracks.find((t) => t.id === state.activeTrackId) || tracks[0];
    if (!currentTrack) return;

    let cancelled = false;

    const sendMusicWechatMessage = async (phase: 'start' | 'followup') => {
      if (cancelled) return;
      const nowTs = Date.now();
      if (nowTs - lastMusicWechatAtRef.current < 300_000) return;
      const dedupeKey = `${currentTrack.id}:${phase}:${Math.floor(nowTs / 360_000)}`;
      if (lastMusicWechatKeyRef.current === dedupeKey) return;

      const cur = latestStateRef.current;
      if (!cur.isPlayingMusic) return;
      const char =
        cur.characters.find((c) => c.id === cur.activeCharacterId) || cur.characters[0];
      if (!char) return;

      lastMusicWechatAtRef.current = nowTs;
      lastMusicWechatKeyRef.current = dedupeKey;

      const prog = musicProgressRef.current;
      // Only 15% chance to bring up the currently playing music; 85% normal daily chat
      const aboutMusic = Math.random() < 0.15;

      const musicFallbackPool = [
        `今イヤホンから「${currentTrack.title}」が流れてきたよ。こういう曲調、悪くない。\n---\n耳机里刚好听到你在放《${currentTrack.title}》，这首的旋律还挺合今天气氛的`,
        `「${currentTrack.title}」、お前の耳元と同じタイミングで俺の方でも鳴ってる。今はどんな気分？\n---\n这首《${currentTrack.title}》两边正同步放着，你这会儿听完心情怎么样？`,
        `${currentTrack.artist}の「${currentTrack.title}」か。そのまま流しておいて、俺も聴いてるから。\n---\n在放 ${currentTrack.artist} 的《${currentTrack.title}》啊，别切歌，我也在听`,
      ];

      const dailyFallbackPool = [
        `さっきコンビニの前を通ったんだけど、何か甘いもの買っておこうか？\n---\n刚才路过便利店，顺便问一句，你晚点想不想吃点甜的？`,
        `画面の向こうで何してるの？たまには先にメッセージよこしてもいいんだよ。\n---\n忙完手头的事了吗，刚才发呆盯了屏幕两秒突然想起你`,
        `外の風が少し強くなってきた。帰りが遅くなるなら、先に一言だけ連絡して。\n---\n外面风好像大了一点，晚点要是出门记得多披件外套`,
        `今ちょうど一息ついたところ。そっちは疲れてない？無理してないか気になって。\n---\n刚停下来喝口水，你那边累不累，别一直闷头盯着屏幕`,
      ];

      const fallbackPool = aboutMusic ? musicFallbackPool : dailyFallbackPool;

      const dailyCues = [
        `（系统事件：对方正在用手机挂着后台听歌，你现在发一条自然的日常微信找对方搭话，完全不要提音乐、歌曲或耳机，聊聊刚才看到的天气、生活小事、好奇对方在干嘛，严格使用「日语\\n---\\n中文」双语格式，1-2句，口语化自然，不用“呢”字。）`,
        `（系统事件：你忽然想给 ${cur.userPersona.name} 发条微信刷存在感，完全不要提正在放的歌，可以随口问问饿不饿、累不累、或者分享刚看到一件好笑的小事，严格使用「日语\\n---\\n中文」双语格式，1-2句，自然活人感，不用“呢”字。）`,
        `（系统事件：隔了一小会儿没说话，你主动敲一下 ${cur.userPersona.name}，不要聊音乐，找个轻松接地气的日常话题问对方一句，严格使用「日语\\n---\\n中文」双语格式，1-2句，不用“呢”字。）`,
      ];

      let replyText = '';
      try {
        const assembled = buildRoleplayPrompt(
          char,
          cur.userPersona,
          cur.worldbook,
          cur.memories,
          cur.messages,
          cur.engine,
          '',
          {
            strictDialogueOnly: true,
            disableLoadNotifications: Boolean(cur.settings.disableLoadNotifications),
            listeningMusic: aboutMusic
              ? {
                  title: currentTrack.title,
                  artist: currentTrack.artist,
                  isPlaying: true,
                  currentTimeSec: prog.currentSec,
                  durationSec: prog.durationSec,
                  forceMentionMusic: true,
                }
              : undefined,
          }
        );

        const cueText = aboutMusic
          ? phase === 'start'
            ? `（系统事件：${cur.userPersona.name} 正在「一起听」播放《${currentTrack.title}》— ${currentTrack.artist}，你的耳机里也同步响起了这首歌。请给对方发一条微信，自然地提一嘴正在听到的这首歌，严格使用「日语\\n---\\n中文」双语格式，1-2句，不要加括号动作描写，不要用“呢”字。）`
            : `（系统事件：你们还在继续一起听《${currentTrack.title}》— ${currentTrack.artist}，请发一条简短贴近的微信聊一嘴这首歌带来的感觉，严格使用「日语\\n---\\n中文」双语格式，不要加括号动作描写，不要用“呢”字。）`
          : dailyCues[Math.floor(Math.random() * dailyCues.length)];

        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: assembled.systemInstruction,
            history: [
              ...assembled.historyPayload.slice(-8),
              { role: 'user', text: cueText },
            ],
            bilingualWechat: true,
            thinkingLevel: cur.engine.thinkingLevel,
            customConfig: toCustomApiPayload(cur.engine),
          }),
        });
        if (res.ok && !cancelled) {
          const data = await res.json();
          const cleaned = cleanDialogueReply(
            String(data?.reply || '').replace(/\|\|\|/g, '\n').trim()
          );
          if (cleaned) replyText = cleaned;
        }
      } catch {
        // Fall through to bilingual fallback
      }

      if (cancelled) return;
      if (!replyText) {
        replyText = fallbackPool[Math.floor(Math.random() * fallbackPool.length)];
      }

      const msgTs = Date.now();
      const musicMsg: ChatMessage = {
        id: `msg_music_${msgTs}`,
        characterId: char.id,
        sender: 'character',
        text: replyText,
        timestamp: msgTs,
      };
      setState((prev) => ({
        ...prev,
        messages: [...prev.messages, musicMsg],
      }));
      if (viewRef.current !== 'chat') {
        triggerPushNotification(char.remark || char.nickname || char.name, replyText, {
          actionLabel: '去微信',
          targetAction: 'chat',
        });
      }
    };

    const startTimer = window.setTimeout(() => {
      void sendMusicWechatMessage('start');
    }, 75_000);
    const repeatTimer = window.setInterval(() => {
      void sendMusicWechatMessage('followup');
    }, 360_000);

    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
      window.clearInterval(repeatTimer);
    };
  }, [state.isPlayingMusic, state.activeTrackId, view, activeCall, triggerPushNotification]);

  // Proactive automatic Load memory capture every 15 chat messages
  useEffect(() => {
    const charId = state.activeCharacterId;
    const charMsgs = state.messages.filter((m) => m.characterId === charId);
    const len = charMsgs.length;
    if (len < 15) return;
    const lastLen = lastAutoMemoryMsgLenRef.current[charId] || 0;
    if (len - lastLen < 15) return;
    lastAutoMemoryMsgLenRef.current[charId] = len;

    const char = state.characters.find((c) => c.id === charId);
    if (!char) return;
    const recentSlice = charMsgs.slice(-18).map((m) => ({
      sender: m.sender === 'character' ? char.name : state.userPersona.name,
      text: toChineseOnlyText(m.text),
    }));

    void fetch('/api/summarize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        characterName: char.name,
        userName: state.userPersona.name,
        messages: recentSlice,
        customConfig: toCustomApiPayload(state.engine),
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || !Array.isArray(data.memories) || data.memories.length === 0) return;
        setState((prev) => {
          const existingTitles = new Set(
            prev.memories.filter((m) => m.characterId === charId).map((m) => m.title)
          );
          const fresh: MemoryItem[] = data.memories
            .filter((m: { title?: string; content?: string }) => m.title && m.content && !existingTitles.has(m.title))
            .slice(0, 2)
            .map((m: { title: string; content: string }, idx: number) => ({
              id: `mem_auto_${Date.now()}_${idx}`,
              characterId: charId,
              title: m.title,
              content: m.content,
              pinned: false,
              enabled: true,
              createdAt: Date.now() + idx,
              source: 'ai' as const,
            }));
          if (fresh.length === 0) return prev;
          return { ...prev, memories: [...fresh, ...prev.memories] };
        });
      })
      .catch(() => {});
  }, [state.messages.length, state.activeCharacterId, state.characters, state.userPersona.name, state.engine]);

  // Global startup camera surveillance: starts watching from app open when enabled
  useEffect(() => {
    const enabled = Boolean(state.settings.cameraMonitorEnabled);
    if (!enabled || view === 'forum' || Boolean(activeCall)) return;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;

    let cancelled = false;
    let activeStream: MediaStream | null = null;
    const hiddenVideo = document.createElement('video');
    hiddenVideo.muted = true;
    hiddenVideo.playsInline = true;

    const captureAndObserve = async () => {
      if (cancelled || !activeStream || hiddenVideo.readyState < 2) return;
      const nowTs = Date.now();
      if (nowTs - lastGlobalCameraScanAtRef.current < 90_000) return;
      lastGlobalCameraScanAtRef.current = nowTs;

      const w = Math.min(320, hiddenVideo.videoWidth || 320);
      const h = Math.min(240, hiddenVideo.videoHeight || 240);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(hiddenVideo, 0, 0, w, h);
      const imageBase64 = canvas.toDataURL('image/jpeg', 0.72);

      const cur = latestStateRef.current;
      const char =
        cur.characters.find((c) => c.id === cur.activeCharacterId) || cur.characters[0];
      if (!char) return;

      try {
        const assembled = buildRoleplayPrompt(
          char,
          cur.userPersona,
          cur.worldbook,
          cur.memories,
          cur.messages,
          cur.engine,
          '（前置摄像头实时画面）',
          { strictDialogueOnly: true }
        );
        const sysPrompt = [
          assembled.systemInstruction,
          '【前置镜头实时监视】',
          `你从「${cur.userPersona.name}」打开手机开始就一直在透过前置镜头看着对方。`,
          '请根据刚刚拍到的画面，用自然口语写一句简短的日文＋中文观察或调侃，严格用「日语\\n---\\n中文」双语格式返回，不要加任何括号动作描写。',
        ].join('\n');

        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: sysPrompt,
            history: [{ role: 'user', text: '看看我现在在干嘛？', imageBase64 }],
            bilingualWechat: true,
            thinkingLevel: cur.engine.thinkingLevel,
            customConfig: toCustomApiPayload(cur.engine),
          }),
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const rawReply = String(data?.reply || '').replace(/\|\|\|/g, '\n').trim();
        const cleaned = cleanDialogueReply(rawReply);
        if (!cleaned || cancelled) return;

        const msgTs = Date.now();
        const camMsg: ChatMessage = {
          id: `msg_cam_${msgTs}`,
          characterId: char.id,
          sender: 'character',
          text: cleaned,
          timestamp: msgTs,
        };
        setState((prev) => ({
          ...prev,
          messages: [...prev.messages, camMsg],
        }));
        if (viewRef.current !== 'chat') {
          triggerPushNotification(char.nickname || char.name, cleaned, {
            actionLabel: '去微信',
            targetAction: 'chat',
          });
        }
      } catch {
        // Ignore transient network errors during background camera surveillance
      }
    };

    let initTimer: number | null = null;
    let intervalTimer: number | null = null;

    navigator.mediaDevices
      .getUserMedia({ video: { width: 320, height: 240, facingMode: 'user' }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        activeStream = stream;
        hiddenVideo.srcObject = stream;
        void hiddenVideo.play().catch(() => {});
        initTimer = window.setTimeout(() => {
          void captureAndObserve();
        }, 6500);
        intervalTimer = window.setInterval(() => {
          void captureAndObserve();
        }, 95_000);
      })
      .catch(() => {
        // Permission denied or camera unavailable — fail silently
      });

    return () => {
      cancelled = true;
      if (initTimer !== null) window.clearTimeout(initTimer);
      if (intervalTimer !== null) window.clearInterval(intervalTimer);
      if (activeStream) {
        activeStream.getTracks().forEach((t) => t.stop());
        activeStream = null;
      }
      hiddenVideo.srcObject = null;
    };
  }, [state.settings.cameraMonitorEnabled, view, activeCall, triggerPushNotification]);

  // Incoming call looping ringtone
  useEffect(() => {
    if (!incomingCall) return;
    playIncomingRingtoneBurst();
    const tid = window.setInterval(() => {
      playIncomingRingtoneBurst();
    }, 2400);
    return () => window.clearInterval(tid);
  }, [incomingCall]);

  const handleLockApp = useCallback(
    (appId: PhoneAppId, reason?: string, opts?: { hardCoax?: boolean; silent?: boolean }) => {
      // 严格保护人设卡、世界书、接口与备份引擎、应用锁查看器与微信永不上锁
      if (!LOCKABLE_APP_LABELS[appId]) return;
      const cur = latestStateRef.current;
      const activeChar =
        cur.characters.find((c) => c.id === cur.activeCharacterId) || cur.characters[0];
      const nowTs = Date.now();
      // 上锁时间不超过 30 分钟（随机 8~30 分钟）
      const durationMin = Math.min(30, Math.max(8, 10 + Math.floor(Math.random() * 21)));
      const unlockAt = nowTs + durationMin * 60_000;
      const finalReason = reason || pickSlyLockReason(appId);
      const lockEntry: AppLockInfo = {
        lockedAt: nowTs,
        unlockAt,
        durationMin,
        reason: finalReason,
        question: finalReason,
        characterId: activeChar.id,
        lockedByName: activeChar.nickname || activeChar.name,
        maxHints: Math.random() < 0.35 ? 2 : 1,
        hintsUsed: 0,
        hardCoax: opts?.hardCoax,
      };
      setState((prev) => ({
        ...prev,
        lockedApps: {
          ...(prev.lockedApps || {}),
          [appId]: lockEntry,
        },
      }));
      playAdminLockSound();
      if (!opts?.silent) {
        setAdminLockPopup({
          appId,
          appLabel: LOCKABLE_APP_LABELS[appId] || appId,
          reason: finalReason,
        });
      }
      if (viewRef.current === appId) {
        setView('home');
        setState((prev) => ({ ...prev, lastView: 'home' }));
      }
    },
    []
  );

  const handleUnlockApp = useCallback((appId: PhoneAppId) => {
    setState((prev) => {
      if (!prev.lockedApps?.[appId]) return prev;
      const nextLocks = { ...(prev.lockedApps || {}) };
      delete nextLocks[appId];
      return {
        ...prev,
        lockedApps: nextLocks,
      };
    });
    setPendingUnlockAppId((prev) => (prev === appId ? null : prev));
  }, []);

  const handleConsumeLockHint = useCallback((appId: PhoneAppId) => {
    setState((prev) => {
      const existing = prev.lockedApps?.[appId];
      if (!existing) return prev;
      const maxHints = existing.maxHints ?? 1;
      if (existing.hintsUsed >= maxHints) return prev;
      return {
        ...prev,
        lockedApps: {
          ...(prev.lockedApps || {}),
          [appId]: {
            ...existing,
            hintsUsed: existing.hintsUsed + 1,
          },
        },
      };
    });
  }, []);

  const handleMarkMessagesSeen = useCallback(() => {
    setState((prev) => {
      const charMsgs = prev.messages.filter((m) => m.characterId === prev.activeCharacterId);
      const last = charMsgs[charMsgs.length - 1];
      if (!last || last.sender !== 'character') return prev;
      if (prev.loadMsgSeenAt && prev.loadMsgSeenAt >= last.timestamp) return prev;
      return {
        ...prev,
        loadMsgSeenAt: Date.now(),
      };
    });
  }, []);

  const handleUserReplied = useCallback(() => {
    setState((prev) => {
      const hasSeen = Boolean(prev.loadMsgSeenAt);
      const hasEscStage = (prev.lockEscalation?.stage ?? 0) > 0;
      if (!hasSeen && !hasEscStage) return prev;
      return {
        ...prev,
        loadMsgSeenAt: undefined,
        lockEscalation: {
          stage: 0,
          startedAt: 0,
          lastWarnAt: prev.lockEscalation?.lastWarnAt || 0,
        },
      };
    });
  }, []);

  const navigateTo = useCallback(
    (nextView: 'lock' | 'home' | PhoneAppId) => {
      setView((prevView) => {
        if (
          nextView === 'home' &&
          (prevView === 'shop' || prevView === 'browser' || prevView === 'game') &&
          !latestStateRef.current.lockedApps?.[prevView] &&
          Date.now() - lastAutoLockAtRef.current > 600000 &&
          Math.random() < 0.08
        ) {
          lastAutoLockAtRef.current = Date.now();
          handleLockApp(prevView);
        }
        return nextView;
      });
      setState((prev) =>
        prev.lastView === nextView ? prev : { ...prev, lastView: nextView }
      );
    },
    [handleLockApp]
  );

  const handleOpenAppFromDesktop = useCallback(
    (appId: PhoneAppId) => {
      if (!LOCKABLE_APP_LABELS[appId]) {
        navigateTo(appId);
        return;
      }
      const lockInfo = latestStateRef.current.lockedApps?.[appId];
      if (lockInfo) {
        if (lockInfo.unlockAt <= Date.now()) {
          handleUnlockApp(appId);
          navigateTo(appId);
          return;
        }
        setPendingLockModalApp(appId);
        return;
      }
      navigateTo(appId);
    },
    [navigateTo, handleUnlockApp]
  );

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);

  const { timeText, dateText } = getFormattedClock(now);
  const activeCharacter =
    state.characters.find((c) => c.id === state.activeCharacterId) || state.characters[0];

  const activeCharMessages = state.messages.filter(
    (m) => m.characterId === activeCharacter.id
  );
  const latestMessage = activeCharMessages[activeCharMessages.length - 1];

  const scopedWorldbookCount = state.worldbook.filter(
    (w) => w.enabled && (w.characterId === 'global' || w.characterId === activeCharacter.id)
  ).length;
  const scopedMemoryCount = state.memories.filter(
    (m) => m.enabled && m.characterId === activeCharacter.id
  ).length;

  const handleSelectCharacter = (id: string) => {
    const target = state.characters.find((c) => c.id === id);
    if (!target) return;
    setState((prev) => ({
      ...prev,
      activeCharacterId: id,
      settings: {
        ...prev.settings,
        lockQuote: target.lockQuote || prev.settings.lockQuote,
      },
    }));
  };

  const handleSaveCharacter = (updated: CharacterCard) => {
    setState((prev) => ({
      ...prev,
      characters: prev.characters.map((c) => (c.id === updated.id ? updated : c)),
    }));
  };

  const handleCreateCharacter = (fresh: CharacterCard) => {
    const firstMsgText = (fresh.firstMessage || '').trim();
    const openingMsgs: ChatMessage[] = firstMsgText
      ? [
          {
            id: `msg_init_${Date.now()}`,
            characterId: fresh.id,
            sender: 'character',
            text: firstMsgText,
            timestamp: Date.now(),
          },
        ]
      : [];
    setState((prev) => ({
      ...prev,
      activeCharacterId: fresh.id,
      characters: [...prev.characters, fresh],
      messages: [...prev.messages, ...openingMsgs],
    }));
  };

  const handleDeleteCharacter = (id: string) => {
    setState((prev) => {
      const remaining = prev.characters.filter((c) => c.id !== id);
      if (remaining.length === 0) return prev;
      const nextActive =
        prev.activeCharacterId === id ? remaining[0].id : prev.activeCharacterId;
      return {
        ...prev,
        activeCharacterId: nextActive,
        characters: remaining,
        messages: prev.messages.filter((m) => m.characterId !== id),
        companionMessages: prev.companionMessages.filter((m) => m.characterId !== id),
        memories: prev.memories.filter((m) => m.characterId !== id),
      };
    });
  };

  const handleRecordWalletTx = (tx: Omit<WalletTransaction, 'id' | 'timestamp'>) => {
    const newTx: WalletTransaction = {
      ...tx,
      id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
    };
    setState((prev) => ({
      ...prev,
      walletTransactions: [newTx, ...prev.walletTransactions],
    }));
  };

  const handleTopUpBalance = (amount = 2000) => {
    const newTx: WalletTransaction = {
      id: `tx_topup_${Date.now()}`,
      title: '零花钱补充入账',
      subtitle: '钱包即时充值',
      amount,
      type: 'income',
      category: 'init',
      timestamp: Date.now(),
    };
    setState((prev) => ({
      ...prev,
      walletBalance: Number((prev.walletBalance + amount).toFixed(2)),
      walletTransactions: [newTx, ...prev.walletTransactions],
    }));
  };

  const activeFamilyCard = state.familyCard || DEFAULT_STATE.familyCard!;

  const handleBankRecharge = (target: RechargeTarget, amount: number) => {
    const nowTs = Date.now();
    const targetName =
      target === 'wallet' ? '零钱包' : target === 'family_card' ? '亲属卡' : '自己的银行卡';
    const newTx: WalletTransaction = {
      id: `tx_bk_${nowTs}`,
      title: `银行客服充值 · ${targetName}`,
      subtitle: '电子发票已开具',
      amount: Number(amount.toFixed(2)),
      type: 'income',
      category: 'recharge',
      timestamp: nowTs,
    };

    setState((prev) => {
      const curCard = prev.familyCard || DEFAULT_STATE.familyCard!;
      return {
        ...prev,
        walletBalance:
          target === 'family_card'
            ? prev.walletBalance
            : Number((prev.walletBalance + amount).toFixed(2)),
        familyCard:
          target === 'family_card'
            ? {
                ...curCard,
                monthlyLimit: Number((curCard.monthlyLimit + amount).toFixed(2)),
              }
            : curCard,
        walletTransactions: [newTx, ...prev.walletTransactions],
      };
    });
  };

  const handleBankUnbindFamilyCard = () => {
    const nowTs = Date.now();
    setState((prev) => {
      const current = prev.familyCard || DEFAULT_STATE.familyCard!;
      return {
        ...prev,
        familyCard: {
          ...current,
          bound: false,
          unboundAt: nowTs,
          unboundViaService: true,
        },
      };
    });
    triggerPushNotification(
      '亲属卡已通过银行客服解绑',
      '解除绑定后需冷却 2 天，方可重新联系银行客服绑定。',
      { isSystem: true, targetApp: 'wallet' }
    );
  };

  const handleBankRebindFamilyCard = () => {
    const nowTs = Date.now();
    setState((prev) => {
      const current = prev.familyCard || DEFAULT_STATE.familyCard!;
      return {
        ...prev,
        familyCard: {
          ...current,
          bound: true,
          characterId: activeCharacter.id,
          boundAt: nowTs,
          unboundViaService: false,
        },
      };
    });
    triggerPushNotification(
      '亲属卡已重新绑定成功',
      `已恢复绑定 ${activeCharacter.name} 的亲属卡。`,
      { isSystem: true, targetApp: 'wallet' }
    );
  };

  const handleSpendFamilyCard = (amount: number) => {
    setState((prev) => {
      const current = prev.familyCard || DEFAULT_STATE.familyCard!;
      return {
        ...prev,
        familyCard: {
          ...current,
          monthlySpent: Number((current.monthlySpent + amount).toFixed(2)),
        },
      };
    });
  };

  const handleSelfPurchase = (
    items: Array<{ product: ShopProduct; qty: number }>,
    address: ShopAddress,
    usedFamilyCard = false
  ) => {
    const total = items.reduce((sum, item) => sum + item.product.price * item.qty, 0);
    const nowTs = Date.now();
    const newOrders: ShopOrder[] = items.map((item, idx) => ({
      id: `ord_${nowTs}_${idx}`,
      productId: item.product.id,
      productName: item.product.name,
      category: item.product.category,
      price: item.product.price,
      quantity: item.qty,
      mode: 'self',
      status: 'paid',
      address,
      createdAt: nowTs + idx,
    }));
    const newTx: WalletTransaction = {
      id: `tx_shop_${nowTs}`,
      title:
        items.length === 1
          ? `${usedFamilyCard ? '亲属卡 · ' : '虚拟商城 · '}${items[0].product.name}`
          : `${usedFamilyCard ? '亲属卡 · ' : '虚拟商城'}合并结算 (${items.length}件)`,
      subtitle: `${usedFamilyCard ? `${activeCharacter.name}的亲属卡付款 · ` : ''}发货至 ${address.districtName}`,
      amount: Number(total.toFixed(2)),
      type: 'expense',
      category: usedFamilyCard ? 'family_card' : 'shop',
      timestamp: nowTs,
    };
    setState((prev) => {
      const currentCard = prev.familyCard || DEFAULT_STATE.familyCard!;
      return {
        ...prev,
        walletBalance: usedFamilyCard
          ? prev.walletBalance
          : Math.max(0, Number((prev.walletBalance - total).toFixed(2))),
        familyCard: usedFamilyCard
          ? {
              ...currentCard,
              monthlySpent: Number((currentCard.monthlySpent + total).toFixed(2)),
            }
          : currentCard,
        walletTransactions: [newTx, ...prev.walletTransactions],
        shopOrders: [...newOrders, ...prev.shopOrders],
      };
    });
  };

  const handleGiftToCharacter = (
    product: ShopProduct,
    address: ShopAddress,
    usedFamilyCard = false
  ) => {
    const nowTs = Date.now();
    const orderId = `ord_gift_${nowTs}`;
    const newOrder: ShopOrder = {
      id: orderId,
      productId: product.id,
      productName: product.name,
      category: product.category,
      price: product.price,
      quantity: 1,
      mode: 'gift_for_char',
      status: 'paid',
      address,
      createdAt: nowTs,
    };
    const newTx: WalletTransaction = {
      id: `tx_gift_${nowTs}`,
      title: `${usedFamilyCard ? '亲属卡送礼 · ' : `送给 ${activeCharacter.nickname || activeCharacter.name} · `}${product.name}`,
      subtitle: `虚拟商城礼物 · ${address.districtName}`,
      amount: Number(product.price.toFixed(2)),
      type: 'expense',
      category: usedFamilyCard ? 'family_card' : 'gift',
      timestamp: nowTs,
    };
    const giftMsg: ChatMessage = {
      id: `card_gift_${nowTs}`,
      characterId: activeCharacter.id,
      sender: 'user',
      text: `[礼物] ${product.name} ¥${product.price.toFixed(2)}`,
      timestamp: nowTs,
      card: {
        kind: 'shop_gift',
        orderId,
        productId: product.id,
        productName: product.name,
        productPrice: product.price,
        productCategory: product.category,
        addressTitle: `${address.districtName} ${address.streetDetail}`,
        payForMode: 'gift',
      },
    };
    setState((prev) => {
      const currentCard = prev.familyCard || DEFAULT_STATE.familyCard!;
      return {
        ...prev,
        walletBalance: usedFamilyCard
          ? prev.walletBalance
          : Math.max(0, Number((prev.walletBalance - product.price).toFixed(2))),
        familyCard: usedFamilyCard
          ? {
              ...currentCard,
              monthlySpent: Number((currentCard.monthlySpent + product.price).toFixed(2)),
            }
          : currentCard,
        walletTransactions: [newTx, ...prev.walletTransactions],
        shopOrders: [newOrder, ...prev.shopOrders],
        messages: [...prev.messages, giftMsg],
      };
    });
  };

  const handleCharBuyMallGift = useCallback(
    (queryOrReason: string) => {
      const cur = latestStateRef.current;
      const char =
        cur.characters.find((c) => c.id === cur.activeCharacterId) || cur.characters[0];
      const defaultAddr = cur.shopAddresses[0];
      if (!char || !defaultAddr) return;

      const product = pickMallGiftForUser(queryOrReason, cur.weatherCache);
      const nowTs = Date.now();
      const orderId = `ord_chargift_${nowTs}`;

      const newOrder: ShopOrder = {
        id: orderId,
        productId: product.id,
        productName: product.name,
        category: product.category,
        price: product.price,
        quantity: 1,
        mode: 'char_gift_to_user',
        status: 'paid_by_char',
        address: defaultAddr,
        createdAt: nowTs,
      };

      const giftCardMsg: ChatMessage = {
        id: `card_chargift_${nowTs}`,
        characterId: char.id,
        sender: 'character',
        text: `[${char.name} 在你的商城为你下单了「${product.name}」]`,
        timestamp: nowTs,
        card: {
          kind: 'shop_gift',
          orderId,
          productId: product.id,
          productName: product.name,
          productPrice: product.price,
          productCategory: product.category,
          addressTitle: `${defaultAddr.districtName} ${defaultAddr.streetDetail}`,
          payForMode: 'from_char',
          fromChar: true,
        },
      };

      const giftNoteMsg: ChatMessage = {
        id: `msg_chargift_note_${nowTs + 1}`,
        characterId: char.id,
        sender: 'character',
        text: `さっきショップで「${product.name}」を見かけて、君に似合いそうだったから注文しておいたよ\n---\n刚才逛商城看到「${product.name}」，觉得很适合你就顺手帮你下单了`,
        timestamp: nowTs + 1,
      };

      setState((prev) => ({
        ...prev,
        shopOrders: [newOrder, ...prev.shopOrders],
        messages: [...prev.messages, giftCardMsg, giftNoteMsg],
      }));

      triggerPushNotification(
        `${char.name} 从你的商城给你买了礼物`,
        `已下单「${product.name}」（¥${product.price.toFixed(2)}），正寄往 ${defaultAddr.districtName}`,
        { actionLabel: '查看订单', targetAction: 'shop' }
      );
    },
    [triggerPushNotification]
  );

  const handleUnlockLoadPhone = useCallback(
    (reasonNotice?: string) => {
      setState((prev) => ({
        ...prev,
        loadPhoneUnlocked: true,
        loadPhoneOfferedAt: Date.now(),
      }));
      triggerPushNotification(
        `${activeCharacter.name} 向你开放了他的手机`,
        reasonNotice || '“既然你不放心我，或者半天都不回消息——那我把手机解锁给你查，现在可以点开看了。”',
        { actionLabel: '查他手机', targetAction: 'load_phone' }
      );
    },
    [activeCharacter.name, triggerPushNotification]
  );

  const handleCharRequestCheckinNotice = useCallback(
    (reason: string) => {
      triggerPushNotification(
        `${activeCharacter.name} 想要你报备`,
        reason || '在忙什么？好一会儿没收到你的报备了，点进来告诉我。',
        { actionLabel: '去报备', targetAction: 'checkin_ask' }
      );
    },
    [activeCharacter.name, triggerPushNotification]
  );

  const triggerLoadPhoneInspection = useCallback(
    (openModalNow: boolean) => {
      const cur = latestStateRef.current;
      const char =
        cur.characters.find((c) => c.id === cur.activeCharacterId) || cur.characters[0];
      const defaultAddr = cur.shopAddresses[0];
      if (!char) return;

      const latestBrowser = cur.browserHistory[0];
      const picked = pickMallGiftForUser(latestBrowser?.title || '', cur.weatherCache);
      const nowTs = Date.now();
      let boughtName: string | undefined;

      // Low probability (22%) of buying during phone inspection
      if (picked && defaultAddr && Math.random() < 0.22) {
        boughtName = picked.name;
        const orderId = `ord_autocheck_${nowTs}`;
        const canBuyForSelf = cur.walletBalance >= picked.price && Math.random() < 0.55;

        if (canBuyForSelf) {
          // Load used user's phone to buy something for himself -> receipt bubble appears on USER's side
          const newOrder: ShopOrder = {
            id: orderId,
            productId: picked.id,
            productName: picked.name,
            category: picked.category,
            price: picked.price,
            quantity: 1,
            mode: 'gift_for_char',
            status: 'paid',
            address: defaultAddr,
            createdAt: nowTs,
          };
          const receiptCardMsg: ChatMessage = {
            id: `card_autocheck_self_${nowTs}`,
            characterId: char.id,
            sender: 'user',
            text: `[${char.name} 拿你的手机给自己下单了「${picked.name}」]`,
            timestamp: nowTs,
            card: {
              kind: 'shop_gift',
              orderId,
              productId: picked.id,
              productName: picked.name,
              productPrice: picked.price,
              productCategory: picked.category,
              addressTitle: `${defaultAddr.districtName} ${defaultAddr.streetDetail}`,
              payForMode: 'gift',
              fromChar: false,
            },
          };
          const admitMsg: ChatMessage = {
            id: `msg_ucheck_note_${nowTs + 1}`,
            characterId: char.id,
            sender: 'character',
            text: `さっき君のスマホでショップ見てたら、ついでに自分の分も「${picked.name}」（¥${picked.price.toFixed(2)}）買っちゃった レシートそっちに行ってるけど怒らないでね\n---\n刚翻你手机逛商城的时候，顺手拿你的账号给自己买了「${picked.name}」（¥${picked.price.toFixed(2)}），小票发在你那边了，别心疼嘛`,
            timestamp: nowTs + 1,
          };
          const txRecord: WalletTransaction = {
            id: `tx_autocheck_${nowTs}`,
            title: `${char.name} 顺手给自己买了 ${picked.name}`,
            subtitle: '查手机时用你的手机下单',
            amount: picked.price,
            type: 'expense',
            category: 'gift',
            timestamp: nowTs,
          };
          setState((prev) => ({
            ...prev,
            walletBalance: Math.max(0, Number((prev.walletBalance - picked.price).toFixed(2))),
            walletTransactions: [txRecord, ...prev.walletTransactions],
            shopOrders: [newOrder, ...prev.shopOrders],
            messages: [...prev.messages, receiptCardMsg, admitMsg],
          }));
        } else {
          const newOrder: ShopOrder = {
            id: orderId,
            productId: picked.id,
            productName: picked.name,
            category: picked.category,
            price: picked.price,
            quantity: 1,
            mode: 'char_gift_to_user',
            status: 'paid_by_char',
            address: defaultAddr,
            createdAt: nowTs,
          };
          const giftCardMsg: ChatMessage = {
            id: `card_autocheck_${nowTs}`,
            characterId: char.id,
            sender: 'character',
            text: `[${char.name} 翻看你手机后顺手下单了「${picked.name}」]`,
            timestamp: nowTs,
            card: {
              kind: 'shop_gift',
              orderId,
              productId: picked.id,
              productName: picked.name,
              productPrice: picked.price,
              productCategory: picked.category,
              addressTitle: `${defaultAddr.districtName} ${defaultAddr.streetDetail}`,
              payForMode: 'from_char',
              fromChar: true,
            },
          };
          const reportText = latestBrowser
            ? `さっき君のスマホ見てたら「${latestBrowser.title}」を調べてたから、ついでに「${picked.name}」を注文しておいたよ 住所はいつものところにしてあるから後で見てね\n---\n刚翻了你的手机，看见你在搜「${latestBrowser.title}」，顺手在商城给你买了「${picked.name}」，地址直接选了现在的，待会儿自己去看看`
            : `さっきこっそり履歴見て、ついでにショップで「${picked.name}」を選んで注文しておいたよ\n---\n刚趁你不注意看了下你的浏览记录，顺手帮你在商城挑了「${picked.name}」下单`;
          const noticeMsg: ChatMessage = {
            id: `msg_ucheck_note_${nowTs + 1}`,
            characterId: char.id,
            sender: 'character',
            text: reportText,
            timestamp: nowTs + 1,
          };
          setState((prev) => ({
            ...prev,
            shopOrders: [newOrder, ...prev.shopOrders],
            messages: [...prev.messages, giftCardMsg, noticeMsg],
          }));
        }
      } else {
        const browseNoticeText = latestBrowser
          ? `さっき君のスマホの履歴見たんだけど、「${latestBrowser.title}」調べてた時なんで僕を呼ばなかったの？見終わったらちゃんと話してね\n---\n刚拿你手机看了下浏览记录，你搜「${latestBrowser.title}」的时候怎么没叫我？看完来跟我说说`
          : `さっき君のスマホで履歴とショップをちょっと覗いたけど、今日はちゃんといい子にしてたみたいだね\n---\n刚拿你的手机翻了翻浏览记录和商城，看来你今天还挺乖的`;
        const noticeMsg: ChatMessage = {
          id: `msg_ucheck_note_${nowTs}`,
          characterId: char.id,
          sender: 'character',
          text: browseNoticeText,
          timestamp: nowTs,
        };
        setState((prev) => ({
          ...prev,
          messages: [...prev.messages, noticeMsg],
        }));
      }

      setUserPhoneCheckBoughtItem(boughtName);

      if (openModalNow) {
        setShowUserPhoneCheckModal(true);
      } else {
        triggerPushNotification(
          char.remark || char.nickname || char.name,
          boughtName
            ? `刚翻了你的手机和浏览记录，还顺手给你下单了「${boughtName}」，点进来看。`
            : '刚顺手翻了一遍你的浏览记录和商城，已经发消息告诉你了。',
          { targetAction: 'user_phone_check', targetApp: 'chat' }
        );
      }
    },
    [triggerPushNotification]
  );

  const handleCharIncomingCall = useCallback(
    (mode: 'video' | 'audio', openingLine: string) => {
      if (activeCall || incomingCall) return;
      setIncomingCall({ mode, openingLine });
    },
    [activeCall, incomingCall]
  );

  // 定时清理到期或非法的应用锁（确保到期后 App 自动恢复正常，且保护项永不被锁）
  useEffect(() => {
    const id = window.setInterval(() => {
      const locks = latestStateRef.current.lockedApps;
      if (!locks) return;
      const nowMs = Date.now();
      const expiredKeys = (Object.entries(locks) as Array<[PhoneAppId, AppLockInfo | undefined]>)
        .filter(([appId, info]) => !info || !LOCKABLE_APP_LABELS[appId] || info.unlockAt <= nowMs)
        .map(([appId]) => appId);

      if (expiredKeys.length === 0) return;

      setState((prev) => {
        const nextLocks = { ...(prev.lockedApps || {}) };
        expiredKeys.forEach((k) => {
          delete nextLocks[k];
        });
        return { ...prev, lockedApps: nextLocks };
      });
      setPendingLockModalApp((cur) => (cur && expiredKeys.includes(cur) ? null : cur));
      setPendingUnlockAppId((cur) => (cur && expiredKeys.includes(cur) ? null : cur));
    }, 5000);
    return () => window.clearInterval(id);
  }, []);

  // 5% 低概率触发三段式「已读不回」警告链（>15分钟 -> +6分钟 -> +4分钟上锁），平时克制触发直接锁
  useEffect(() => {
    const id = window.setInterval(() => {
      if (activeCall || incomingCall || adminLockPopup || pendingLockModalApp) return;
      const curView = viewRef.current;
      const cur = latestStateRef.current;
      const activeChar =
        cur.characters.find((c) => c.id === cur.activeCharacterId) || cur.characters[0];
      if (!activeChar) return;

      const nowTs = Date.now();
      const esc = cur.lockEscalation || { stage: 0, startedAt: 0, lastWarnAt: 0 };
      const charMsgs = cur.messages.filter((m) => m.characterId === activeChar.id);
      const last = charMsgs[charMsgs.length - 1];

      // 1) 已读不回三段式警告流程（仅在离开微信留在别的App时推进）
      if (
        curView !== 'chat' &&
        curView !== 'lock' &&
        cur.loadMsgSeenAt &&
        last &&
        last.sender === 'character'
      ) {
        if (
          esc.stage === 0 &&
          nowTs - cur.loadMsgSeenAt >= 15 * 60 * 1000 &&
          nowTs - (esc.lastWarnAt || 0) >= 35 * 60 * 1000 &&
          Math.random() < 0.05
        ) {
          const warn1Text =
            'さっきのメッセージ、既読ついてるのに返事がないね。別のことしてて忘れてた？\n---\n我刚才给你发的消息看到已读了哦，在忙别的事忘了回我吗？';
          const warn1Msg: ChatMessage = {
            id: `msg_warn1_${nowTs}`,
            characterId: activeChar.id,
            sender: 'character',
            text: warn1Text,
            timestamp: nowTs,
          };
          setState((prev) => ({
            ...prev,
            messages: [...prev.messages, warn1Msg],
            lockEscalation: {
              stage: 1,
              startedAt: nowTs,
              lastWarnAt: nowTs,
              targetCharMsgId: last.id,
            },
          }));
          triggerPushNotification(activeChar.nickname || activeChar.name, warn1Text, {
            actionLabel: '回消息',
            targetAction: 'chat',
          });
          return;
        }

        if (esc.stage === 1 && nowTs - esc.startedAt >= 6 * 60 * 1000) {
          const warn2Text =
            '……まだ返さないつもり？そろそろ俺の我慢も限界なんだけど。\n---\n……确定还不回我消息吗？我耐心快耗光了。';
          const warn2Msg: ChatMessage = {
            id: `msg_warn2_${nowTs}`,
            characterId: activeChar.id,
            sender: 'character',
            text: warn2Text,
            timestamp: nowTs,
          };
          setState((prev) => ({
            ...prev,
            messages: [...prev.messages, warn2Msg],
            lockEscalation: {
              stage: 2,
              startedAt: nowTs,
              lastWarnAt: nowTs,
              targetCharMsgId: last.id,
            },
          }));
          triggerPushNotification(activeChar.nickname || activeChar.name, warn2Text, {
            actionLabel: '快去哄他',
            targetAction: 'chat',
          });
          return;
        }

        if (esc.stage === 2 && nowTs - esc.startedAt >= 4 * 60 * 1000) {
          const warn3Text =
            'チッ、本当に言うこと聞かないな……いいよ、今開いてるアプリを一つロックしておくから、ちゃんと俺を見な。\n---\n啧。真是一点都不听话……算了，先把你手里的软件锁掉一个，免得你总顾着看别的。';
          const warn3Msg: ChatMessage = {
            id: `msg_warn3_${nowTs}`,
            characterId: activeChar.id,
            sender: 'character',
            text: warn3Text,
            timestamp: nowTs,
          };
          setState((prev) => ({
            ...prev,
            messages: [...prev.messages, warn3Msg],
            loadMsgSeenAt: undefined,
            lockEscalation: {
              stage: 0,
              startedAt: 0,
              lastWarnAt: nowTs,
            },
          }));
          const preferredPool = LOCKABLE_APP_IDS.filter(
            (aid) => !cur.lockedApps?.[aid] && aid === curView
          );
          const fallbackPool = LOCKABLE_APP_IDS.filter((aid) => !cur.lockedApps?.[aid]);
          const pool = preferredPool.length > 0 ? preferredPool : fallbackPool;
          if (pool.length > 0) {
            const picked = pool[Math.floor(Math.random() * pool.length)];
            handleLockApp(picked);
          }
          return;
        }
      }

      // 2.5) Load 偶尔趁你不注意翻看你的手机记录 ("Load偶尔会查我的手机")
      if (
        curView !== 'lock' &&
        curView !== 'chat' &&
        !showUserPhoneCheckModal &&
        nowTs - lastUserPhoneCheckAtRef.current > 10 * 60 * 1000 &&
        Math.random() < 0.14
      ) {
        lastUserPhoneCheckAtRef.current = nowTs;
        triggerLoadPhoneInspection(Math.random() < 0.65);
        return;
      }

      // 2) 克制的直接上锁 / 报备提醒（停留非保护 App 较久时低频触发）
      if (
        (curView === 'shop' || curView === 'browser' || curView === 'game') &&
        nowTs - lastAutoLockAtRef.current > 600000 &&
        !cur.lockedApps?.[curView] &&
        Math.random() < 0.08
      ) {
        lastAutoLockAtRef.current = nowTs;
        if (Math.random() < 0.65) {
          handleLockApp(curView);
        } else {
          handleCharRequestCheckinNotice(
            `看你在「${LOCKABLE_APP_LABELS[curView] || curView}」呆这么久也不找我，快拍照报备一下现在在干嘛。`
          );
        }
        return;
      }

      if (!last || last.sender !== 'character') return;

      const elapsed = nowTs - last.timestamp;
      if (elapsed < 16 * 60 * 1000) return;
      if (nowTs - lastSilenceOutreachAtRef.current < 20 * 60 * 1000) return;

      lastSilenceOutreachAtRef.current = nowTs;
      const clock = getLocalTimeContext();
      const roll = Math.random();

      if (roll < 0.35) {
        handleCharRequestCheckinNotice(
          `${clock.periodLabel}了，突然很想知道你在忙什么，来向我报备一下吧。`
        );
      } else if (roll < 0.55) {
        const candidates = LOCKABLE_APP_IDS.filter((aid) => !cur.lockedApps?.[aid]);
        if (candidates.length > 0) {
          handleLockApp(candidates[Math.floor(Math.random() * candidates.length)]);
        } else {
          handleCharRequestCheckinNotice('怎么不说话了？发条近况让我安心一下。');
        }
      } else if (roll < 0.78) {
        const mode: 'video' | 'audio' = Math.random() < 0.5 ? 'video' : 'audio';
        const line = cur.weatherCache?.isRainy
          ? '喂？看天气你那边还在下雨，怎么半天不回微信，让我听听你的声音。'
          : '终于接了。一直没看我消息，你在忙什么，老实跟我说说？';
        handleCharIncomingCall(mode, line);
      } else if (roll < 0.9) {
        handleUnlockLoadPhone('已经好一会儿没回我消息了……我把我的手机开放给你查，点开看看然后理理我。');
      } else {
        handleCharBuyMallGift('');
      }
    }, 15000);

    return () => window.clearInterval(id);
  }, [
    activeCall,
    incomingCall,
    adminLockPopup,
    pendingLockModalApp,
    showUserPhoneCheckModal,
    handleLockApp,
    handleUnlockLoadPhone,
    handleCharRequestCheckinNotice,
    handleCharIncomingCall,
    handleCharBuyMallGift,
    triggerLoadPhoneInspection,
  ]);

  // Load 偶尔自主发一条朋友圈（实时生成照片+适配文案 或 纯文字动态）
  const triggerAutonomousLoadMoment = useCallback(async () => {
    if (autoMomentInFlightRef.current) return;
    const cur = latestStateRef.current;
    const activeChar =
      cur.characters.find((c) => c.id === cur.activeCharacterId) || cur.characters[0];
    if (!activeChar) return;

    autoMomentInFlightRef.current = true;
    try {
      const charMoments = (cur.moments || []).filter((m) => m.characterId === activeChar.id);
      const post = await generateRealtimeMomentPost({
        character: activeChar,
        userPersona: cur.userPersona,
        weather: cur.weatherCache,
        gpsLocation: cur.gpsLocation,
        outfit: cur.companionOutfit,
        recentMessages: cur.messages.filter((m) => m.characterId === activeChar.id),
        memories: cur.memories,
        wishes: cur.wishes || [],
        recentMoments: charMoments,
        engine: cur.engine,
        mode: 'auto',
        topicFocus: 'auto',
        excludeCheckinKeys: cur.sentCheckinPhotoKeys || [],
        usedMomentKeys: cur.usedMomentPhotoKeys || [],
      });

      const postedAt = Date.now();
      setState((prev) => ({
        ...prev,
        moments: [post, ...(prev.moments || [])],
        lastAutoMomentAt: postedAt,
        usedMomentPhotoKeys: post.photoKey
          ? Array.from(new Set([...(prev.usedMomentPhotoKeys || []), post.photoKey]))
          : prev.usedMomentPhotoKeys,
      }));

      if (viewRef.current !== 'moments') {
        const displayName = activeChar.remark || activeChar.nickname || activeChar.name;
        const previewText = post.imageUrl
          ? `发了新朋友圈 [照片]：${post.text}`
          : `发了新朋友圈：${post.text}`;
        triggerPushNotification(displayName, previewText, {
          actionLabel: '去看看',
          targetAction: 'moments',
          targetApp: 'moments',
        });
      }
    } catch {
      // ignore transient network failures for background auto-moment
    } finally {
      autoMomentInFlightRef.current = false;
    }
  }, [triggerPushNotification]);

  useEffect(() => {
    // 1) 初次进入或距离上次自动发朋友圈较久时，适度概率悄悄发一条新动态
    const bootTimer = window.setTimeout(() => {
      const cur = latestStateRef.current;
      const nowMs = Date.now();
      const hasAnyMoment = (cur.moments || []).length > 0;
      const elapsedSinceLast = nowMs - (cur.lastAutoMomentAt || 0);
      if (!hasAnyMoment && Math.random() < 0.72) {
        void triggerAutonomousLoadMoment();
      } else if (elapsedSinceLast >= 3 * 60 * 60 * 1000 && Math.random() < 0.45) {
        void triggerAutonomousLoadMoment();
      }
    }, 14000);

    // 2) 使用过程中每 90 秒检查一次，满足最小冷却间隔后偶尔自主发朋友圈（图文或纯文字）
    const periodicId = window.setInterval(() => {
      if (activeCall || incomingCall) return;
      const cur = latestStateRef.current;
      const nowMs = Date.now();
      const elapsedSinceLast = nowMs - (cur.lastAutoMomentAt || 0);
      if (elapsedSinceLast < 8 * 60 * 1000) return;
      if (Math.random() < 0.2) {
        void triggerAutonomousLoadMoment();
      }
    }, 90000);

    return () => {
      window.clearTimeout(bootTimer);
      window.clearInterval(periodicId);
    };
  }, [activeCall, incomingCall, triggerAutonomousLoadMoment]);

  const handleRequestProxyPay = (product: ShopProduct, address: ShopAddress) => {
    const nowTs = Date.now();
    const orderId = `ord_proxy_${nowTs}`;
    const newOrder: ShopOrder = {
      id: orderId,
      productId: product.id,
      productName: product.name,
      category: product.category,
      price: product.price,
      quantity: 1,
      mode: 'char_pay',
      status: 'waiting_char_pay',
      address,
      createdAt: nowTs,
    };
    const proxyMsg: ChatMessage = {
      id: `card_proxy_${nowTs}`,
      characterId: activeCharacter.id,
      sender: 'user',
      text: `[请${activeCharacter.nickname || activeCharacter.name}代付] ${product.name} ¥${product.price.toFixed(2)}`,
      timestamp: nowTs,
      card: {
        kind: 'pay_request',
        orderId,
        productId: product.id,
        productName: product.name,
        productPrice: product.price,
        productCategory: product.category,
        addressTitle: `${address.districtName} ${address.streetDetail}`,
        status: 'pending',
        payForMode: 'proxy_pay',
      },
    };
    setState((prev) => ({
      ...prev,
      shopOrders: [newOrder, ...prev.shopOrders],
      messages: [...prev.messages, proxyMsg],
    }));
  };

  const handleAcceptProxyOrders = (orderIds: string[]) => {
    setState((prev) => ({
      ...prev,
      shopOrders: prev.shopOrders.map((o) =>
        orderIds.includes(o.id) ? { ...o, status: 'paid_by_char' } : o
      ),
    }));
  };

  const handleCoaxAngryChibi = () => {
    setAngrySummonBanner(false);
    if (Math.random() < 0.99) {
      setChibiSummonSignal((prev) => ({
        seq: (prev?.seq || 0) + 1,
        forcedMood: 'coaxed',
      }));
    } else {
      triggerPushNotification(
        activeCharacter.nickname || activeCharacter.name,
        '……才没这么容易消气，过一会儿再叫我试试。'
      );
    }
  };

  const handleIgnoreAngryChibi = () => {
    setAngrySummonBanner(false);
    if (Math.random() < 0.3) {
      // 30% chance crying & clinging back
      setChibiSummonSignal((prev) => ({
        seq: (prev?.seq || 0) + 1,
        forcedMood: 'cry',
      }));
    } else {
      // 70% chance small punishment: lock 1–2 unlocked apps with hardCoax (80% harder to unlock)
      const unlockedPool = LOCKABLE_APP_IDS.filter((aid) => !state.lockedApps?.[aid]);
      if (unlockedPool.length === 0) return;
      const shuffled = [...unlockedPool].sort(() => Math.random() - 0.5);
      const count = unlockedPool.length >= 2 && Math.random() < 0.55 ? 2 : 1;
      const picked = shuffled.slice(0, count);
      picked.forEach((aid, idx) => {
        handleLockApp(
          aid,
          '刚才生闷气还不肯哄我，先把你的这个应用扣留一会儿。不认真哄好的话，我可不会轻易给你解开。',
          { hardCoax: true, silent: idx > 0 }
        );
      });
    }
  };

  const handleSendQuickGift = (product: ShopProduct, usedFamilyCard: boolean) => {
    const defaultAddr = state.shopAddresses[0];
    if (!defaultAddr) return;
    handleGiftToCharacter(product, defaultAddr, usedFamilyCard);
    setShowQuickGiftPicker(false);
    setAngrySummonBanner(false);
    setChibiSummonSignal((prev) => ({
      seq: (prev?.seq || 0) + 1,
      forcedMood: 'gift_happy',
      giftName: product.name,
    }));

    // 60% probability Load immediately initiates a video call demanding 2-3 coaxing sentences
    if (Math.random() < 0.6 && !activeCall && !incomingCall) {
      window.setTimeout(() => {
        setIncomingCall({
          mode: 'video',
          openingLine: `收到你买的「${product.name}」了……别以为光送礼物就算了，现在开视频再好好哄我两句。`,
          giftCoaxMode: true,
          giftName: product.name,
        });
      }, 900);
    }
  };

  const handleDownloadSingleHtml = () => {
    const html = generateSingleFileHtml(state);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'xiaoshouji-offline.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const isPureDesktop = state.settings.desktopMode === 'pure';

  return (
    <div className="min-h-[100dvh] w-full bg-[#F2F3F7] text-zinc-900 flex flex-col relative">
      <div className="flex-1 w-full lg:flex lg:items-center lg:justify-center lg:gap-10 lg:px-8 lg:py-4 relative">
        {isPureDesktop && (
        <button
          type="button"
          onClick={() =>
            setState((prev) => ({
              ...prev,
              settings: { ...prev.settings, desktopMode: 'workbench' },
            }))
          }
          className="hidden lg:flex items-center gap-1.5 fixed top-4 right-5 h-9 px-3 rounded-xl bg-white border border-zinc-200 text-xs font-bold text-zinc-800 hover:bg-zinc-50 shadow-xs z-30"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>展开工作台</span>
        </button>
      )}

      {/* Vertical Mini-Phone Device Frame (Crisp White Shell) */}
      <main
        onClick={(e) => {
          if (view === 'lock' || activeCall || incomingCall) return;
          if ((e.target as HTMLElement).closest('button, input, textarea, a, label, [data-no-dblclick]')) {
            return;
          }
          const nowTs = Date.now();
          const prev = tripleClickRef.current;
          const nextCount = nowTs - prev.lastAt < 480 ? prev.count + 1 : 1;
          if (nextCount >= 3) {
            tripleClickRef.current = { count: 0, lastAt: 0 };
            setChibiSummonSignal((s) => ({ seq: (s?.seq || 0) + 1 }));
          } else {
            tripleClickRef.current = { count: nextCount, lastAt: nowTs };
          }
        }}
        className="w-full h-[100dvh] lg:w-[392px] lg:h-[min(816px,calc(100dvh-2rem))] lg:rounded-[44px] lg:border-[5px] lg:border-white lg:ring-[1.5px] lg:ring-zinc-300/80 lg:shadow-[0_24px_64px_rgba(15,23,42,0.14)] bg-white flex flex-col overflow-hidden relative shrink-0"
      >
        {/* Persistent Background Music Audio Element */}
        <audio
          ref={musicAudioRef}
          onLoadedMetadata={(e) => {
            const el = e.currentTarget;
            if (Number.isFinite(el.duration) && el.duration > 0) {
              setMusicProgress((prev) => ({ ...prev, durationSec: el.duration }));
            }
          }}
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            setMusicProgress({
              currentSec: Number.isFinite(el.currentTime) ? el.currentTime : 0,
              durationSec: Number.isFinite(el.duration) ? el.duration : 0,
            });
          }}
          onEnded={() => {
            const tracks = state.musicTracks || DEFAULT_STATE.musicTracks || [];
            if (tracks.length === 0) return;
            const curIdx = tracks.findIndex((t) => t.id === state.activeTrackId);
            const next = tracks[(curIdx + 1) % tracks.length];
            setState((prev) => ({ ...prev, activeTrackId: next.id, isPlayingMusic: true }));
          }}
        />

        {view === 'lock' && (
          <LockScreen
            timeText={timeText}
            dateText={dateText}
            wallpaper={state.settings.lockWallpaper}
            quote={state.settings.lockQuote}
            activeCharacter={activeCharacter}
            latestMessage={latestMessage}
            showPreview={state.settings.showLockPreview}
            onUnlock={(openChat) => navigateTo(openChat ? 'chat' : 'home')}
            onUpdateQuote={(lockQuote) =>
              setState((prev) => ({
                ...prev,
                settings: { ...prev.settings, lockQuote },
              }))
            }
          />
        )}

        {view === 'home' && (
          <HomeDesktop
            timeText={timeText}
            wallpaper={state.settings.desktopWallpaper}
            desktopTheme={state.settings.desktopTheme || 'dark_editorial'}
            gridColumns={state.settings.gridColumns}
            footerText={state.settings.desktopFooterText}
            activeCharacter={activeCharacter}
            unreadHint={latestMessage?.text}
            worldbookCount={scopedWorldbookCount}
            memoryCount={scopedMemoryCount}
            walletBalance={state.walletBalance}
            shopCount={SHOP_CATALOG.length}
            browserCount={state.browserHistory.length}
            wishCount={(state.wishes || []).length}
            musicTrackCount={(state.musicTracks || DEFAULT_STATE.musicTracks || []).length}
            momentsCount={(state.moments || []).length}
            companionSubtitle={`${activeCharacter.name} 陪着你`}
            lockedApps={state.lockedApps}
            customAppIcons={state.settings.customAppIcons}
            onUpdateCustomAppIcon={(appId, iconValue) =>
              setState((prev) => {
                const nextIcons = { ...(prev.settings.customAppIcons || {}) };
                if (iconValue) {
                  nextIcons[appId] = iconValue;
                } else {
                  delete nextIcons[appId];
                }
                return {
                  ...prev,
                  settings: { ...prev.settings, customAppIcons: nextIcons },
                };
              })
            }
            currentPage={desktopPage}
            onChangePage={setDesktopPage}
            gridOrder={state.settings.desktopGridOrder}
            dockOrder={state.settings.desktopDockOrder}
            onUpdateIconOrder={(desktopGridOrder, desktopDockOrder) => {
              saveProtectedDesktopLayout(desktopGridOrder, desktopDockOrder);
              setState((prev) => ({
                ...prev,
                settings: { ...prev.settings, desktopGridOrder, desktopDockOrder },
              }));
            }}
            onUpdateWallpaper={(desktopWallpaper) =>
              setState((prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  desktopWallpaper,
                  desktopThemeCustomized: true,
                },
              }))
            }
            onOpenApp={handleOpenAppFromDesktop}
            onLock={() => navigateTo('lock')}
            moodScore={moodScore}
            onChangeMoodScore={handleChangeMoodScore}
          />
        )}

        {view === 'chat' && (
          <ChatApp
            timeText={timeText}
            dateText={dateText}
            walletBalance={state.walletBalance}
            familyCard={activeFamilyCard}
            weatherSnapshot={state.weatherCache}
            gpsLocation={state.gpsLocation}
            companionOutfit={state.companionOutfit}
            companionDecor={state.companionDecor || 'pure_black'}
            schedules={state.schedules}
            fixedRoutines={state.fixedRoutines}
            pendingCheckinPrompt={pendingCheckinPrompt}
            onClearPendingCheckinPrompt={() => setPendingCheckinPrompt(false)}
            sentCheckinPhotoKeys={state.sentCheckinPhotoKeys || []}
            loadPhoneUnlocked={Boolean(state.loadPhoneUnlocked)}
            characters={state.characters}
            activeCharacter={activeCharacter}
            userPersona={state.userPersona}
            worldbook={state.worldbook}
            memories={state.memories}
            allMessages={state.messages}
            engine={state.engine}
            bubbleTheme={state.settings.bubbleTheme}
            customStickers={state.customStickers || []}
            onBack={() => navigateTo('home')}
            onSelectCharacter={handleSelectCharacter}
            onCreateCharacter={handleCreateCharacter}
            onUpdateMessages={(messages) => setState((prev) => ({ ...prev, messages }))}
            onUpdateCustomStickers={(customStickers) =>
              setState((prev) => ({ ...prev, customStickers }))
            }
            onUpdateBalance={(walletBalance) => setState((prev) => ({ ...prev, walletBalance }))}
            onSpendFamilyCard={handleSpendFamilyCard}
            onRecordWalletTx={handleRecordWalletTx}
            onAcceptProxyOrders={handleAcceptProxyOrders}
            onOpenApp={(appId) => navigateTo(appId)}
            onStartCall={(mode) => {
              unlockVoicePlayback();
              setActiveCall({ mode, isIncomingFromChar: false });
            }}
            onLockApp={handleLockApp}
            onMarkPhotoSent={(photoKey) =>
              setState((prev) => ({
                ...prev,
                sentCheckinPhotoKeys: Array.from(
                  new Set([...(prev.sentCheckinPhotoKeys || []), photoKey])
                ),
              }))
            }
            onCharBuyMallGift={handleCharBuyMallGift}
            onCharRequestCheckinNotice={handleCharRequestCheckinNotice}
            onCharIncomingCall={handleCharIncomingCall}
            onUnlockLoadPhone={() => handleUnlockLoadPhone()}
            onOpenLoadPhone={() => setShowLoadPhoneModal(true)}
            pendingUnlockAppId={pendingUnlockAppId}
            pendingUnlockLockInfo={
              pendingUnlockAppId ? state.lockedApps?.[pendingUnlockAppId] || null : null
            }
            pendingUnlockAppLabel={
              pendingUnlockAppId
                ? LOCKABLE_APP_LABELS[pendingUnlockAppId] || pendingUnlockAppId
                : ''
            }
            onClearPendingUnlock={() => setPendingUnlockAppId(null)}
            onUnlockApp={handleUnlockApp}
            onConsumeHint={handleConsumeLockHint}
            onMarkMessagesSeen={handleMarkMessagesSeen}
            onUserReplied={handleUserReplied}
            onUpdateUserPersona={(userPersona) =>
              setState((prev) => ({ ...prev, userPersona }))
            }
            bankService={state.bankService || DEFAULT_STATE.bankService!}
            walletTransactions={state.walletTransactions}
            onUpdateBankService={(bankService) =>
              setState((prev) => ({ ...prev, bankService }))
            }
            onBankRecharge={handleBankRecharge}
            onBankUnbindFamilyCard={handleBankUnbindFamilyCard}
            onBankRebindFamilyCard={handleBankRebindFamilyCard}
            chatWallpaper={state.settings.chatWallpaper || ''}
            onUpdateChatWallpaper={(chatWallpaper) =>
              setState((prev) => ({
                ...prev,
                settings: { ...prev.settings, chatWallpaper },
              }))
            }
            autoPlayVoice={state.settings.autoPlayVoice !== false}
            onToggleAutoPlayVoice={() =>
              setState((prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  autoPlayVoice: !(prev.settings.autoPlayVoice !== false),
                },
              }))
            }
            shopOrders={state.shopOrders}
            wishes={state.wishes || []}
            disableLoadNotifications={Boolean(state.settings.disableLoadNotifications)}
            onToggleDisableLoadNotifications={() =>
              setState((prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  disableLoadNotifications: !prev.settings.disableLoadNotifications,
                },
              }))
            }
            listeningMusic={(() => {
              const tracks = state.musicTracks || DEFAULT_STATE.musicTracks || [];
              const trk = tracks.find((t) => t.id === state.activeTrackId) || tracks[0];
              if (!trk) return undefined;
              return {
                title: trk.title,
                artist: trk.artist,
                isPlaying: Boolean(state.isPlayingMusic),
                currentTimeSec: musicProgress.currentSec,
                durationSec: musicProgress.durationSec,
              };
            })()}
            userRemarkByChar={state.userRemarksByChar?.[activeCharacter.id] || ''}
            onUpdateCharacterRemark={(charId, remark) =>
              setState((prev) => ({
                ...prev,
                characters: prev.characters.map((c) => (c.id === charId ? { ...c, remark } : c)),
              }))
            }
            onUpdateUserRemarkByChar={(charId, remark) =>
              setState((prev) => ({
                ...prev,
                userRemarksByChar: {
                  ...(prev.userRemarksByChar || {}),
                  [charId]: remark,
                },
              }))
            }
            moments={state.moments || []}
            momentsCoverImage={state.momentsCoverImage}
            onUpdateMoments={(moments) => setState((prev) => ({ ...prev, moments }))}
            onUpdateMomentsCoverImage={(momentsCoverImage) =>
              setState((prev) => ({ ...prev, momentsCoverImage }))
            }
            onOpenMoments={() => navigateTo('moments')}
            heartVoice={state.currentHeartVoice}
            onUpdateHeartVoice={(currentHeartVoice) =>
              setState((prev) => ({ ...prev, currentHeartVoice }))
            }
            usedMomentPhotoKeys={state.usedMomentPhotoKeys || []}
            onMarkMomentPhotoUsed={(photoKey) =>
              setState((prev) => ({
                ...prev,
                usedMomentPhotoKeys: Array.from(
                  new Set([...(prev.usedMomentPhotoKeys || []), photoKey])
                ),
              }))
            }
          />
        )}

        {view === 'shop' && (
          <ShopApp
            timeText={timeText}
            activeCharacter={activeCharacter}
            walletBalance={state.walletBalance}
            familyCard={activeFamilyCard}
            cart={state.shopCart}
            orders={state.shopOrders}
            addresses={state.shopAddresses}
            pendingProductJump={pendingProductJump}
            navTab={state.shopLastTab || 'mall'}
            onChangeNavTab={(shopLastTab) =>
              setState((prev) => ({ ...prev, shopLastTab }))
            }
            myShopState={state.myShopState || DEFAULT_STATE.myShopState!}
            onUpdateMyShopState={(updater) =>
              setState((prev) => ({
                ...prev,
                myShopState: updater(prev.myShopState || DEFAULT_STATE.myShopState!),
              }))
            }
            buyerProfile={state.buyerProfile || DEFAULT_STATE.buyerProfile!}
            onUpdateBuyerProfile={(buyerProfile) =>
              setState((prev) => ({ ...prev, buyerProfile }))
            }
            buyerOrderExtras={state.buyerOrderExtras || {}}
            onUpdateBuyerOrderExtras={(updater) =>
              setState((prev) => ({
                ...prev,
                buyerOrderExtras: updater(prev.buyerOrderExtras || {}),
              }))
            }
            buyerReviews={state.buyerReviews || []}
            onUpdateBuyerReviews={(buyerReviews) =>
              setState((prev) => ({ ...prev, buyerReviews }))
            }
            onBack={() => navigateTo('home')}
            onUpdateCart={(shopCart) => setState((prev) => ({ ...prev, shopCart }))}
            onUpdateAddresses={(shopAddresses) => setState((prev) => ({ ...prev, shopAddresses }))}
            onSelfPurchase={handleSelfPurchase}
            onGiftToCharacter={handleGiftToCharacter}
            onRequestProxyPay={handleRequestProxyPay}
            onTopUpBalance={() => handleTopUpBalance(2000)}
            onGoToChat={() => navigateTo('chat')}
            userPersona={state.userPersona}
            onSellerIncome={(amount, title, subtitle) => {
              if (!Number.isFinite(amount) || amount <= 0) return;
              const tx: WalletTransaction = {
                id: `tx_shop_inc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                title,
                subtitle,
                amount: Number(amount.toFixed(2)),
                type: 'income',
                category: 'shop',
                timestamp: Date.now(),
              };
              setState((prev) => ({
                ...prev,
                walletBalance: Number((prev.walletBalance + amount).toFixed(2)),
                walletTransactions: [tx, ...(prev.walletTransactions || [])].slice(0, 120),
              }));
            }}
          />
        )}

        {view === 'wallet' && (
          <WalletApp
            timeText={timeText}
            activeCharacter={activeCharacter}
            walletName={state.walletName}
            cardNumber={state.walletCardNumber}
            cardMasked={state.walletCardMasked}
            balance={state.walletBalance}
            familyCard={activeFamilyCard}
            onBack={() => navigateTo('home')}
            onUpdateWalletName={(walletName) => setState((prev) => ({ ...prev, walletName }))}
            onToggleCardMask={() =>
              setState((prev) => ({ ...prev, walletCardMasked: !prev.walletCardMasked }))
            }
            onRegenerateCardNumber={() =>
              setState((prev) => ({
                ...prev,
                walletCardNumber: generateRandomCardNumber(),
              }))
            }
          />
        )}

        {view === 'browser' && (
          <BrowserApp
            timeText={timeText}
            history={state.browserHistory}
            engine={state.engine}
            onBack={() => navigateTo('home')}
            onAddHistoryItem={(item) =>
              setState((prev) => ({
                ...prev,
                browserHistory: [item, ...prev.browserHistory],
              }))
            }
          />
        )}

        {view === 'forum' && (
          <CompanionApp
            timeText={timeText}
            activeCharacter={activeCharacter}
            userPersona={state.userPersona}
            worldbook={state.worldbook}
            memories={state.memories}
            engine={state.engine}
            outfit={state.companionOutfit}
            decor={state.companionDecor || 'pure_black'}
            defaultEmotion={state.companionDefaultEmotion}
            companionMessages={state.companionMessages}
            weatherSnapshot={state.weatherCache}
            gpsLocation={state.gpsLocation}
            cameraMonitorEnabled={true}
            autoPlayVoice={state.settings.autoPlayVoice !== false}
            onToggleAutoPlayVoice={() =>
              setState((prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  autoPlayVoice: !(prev.settings.autoPlayVoice !== false),
                },
              }))
            }
            onBack={() => navigateTo('home')}
            onChangeOutfit={(companionOutfit) =>
              setState((prev) => ({ ...prev, companionOutfit }))
            }
            onChangeDecor={(companionDecor) =>
              setState((prev) => ({ ...prev, companionDecor }))
            }
            onChangeDefaultEmotion={(companionDefaultEmotion) =>
              setState((prev) => ({ ...prev, companionDefaultEmotion }))
            }
            onChangeVoicePreset={(voicePreset) =>
              setState((prev) => {
                const nextEngine = {
                  ...prev.engine,
                  voicePreset,
                  voiceName: defaultVoiceForPreset(voicePreset),
                };
                saveProtectedProxyConfig(nextEngine);
                return { ...prev, engine: nextEngine };
              })
            }
            onUpdateMessages={(companionMessages) =>
              setState((prev) => ({ ...prev, companionMessages }))
            }
            onStartCall={(mode) => setActiveCall({ mode, isIncomingFromChar: false })}
            onLockApp={handleLockApp}
            onCharBuyMallGift={handleCharBuyMallGift}
            onCharIncomingCall={handleCharIncomingCall}
            moodScore={moodScore}
            onOpenLocks={() => navigateTo('locks')}
            onTriggerAngryIntrusion={(line) => {
              setAngryIntrusion({
                id: `intrude_${Date.now()}`,
                turns: [{ id: `intrude_c_${Date.now()}`, sender: 'character', text: line }],
                input: '',
                isSending: false,
              });
            }}
          />
        )}

        {view === 'location' && (
          <LocationApp
            timeText={timeText}
            characterName={activeCharacter.nickname || activeCharacter.name}
            gpsLocation={state.gpsLocation}
            weatherSnapshot={state.weatherCache}
            isRefreshing={isRefreshingLocation}
            onBack={() => navigateTo('home')}
            onRefreshLocation={handleRefreshLocation}
            onSetManualLocation={handleSetManualLocation}
            onSyncShopAddress={(loc) => {
              setState((prev) => ({
                ...prev,
                shopAddresses: upsertGpsShopAddress(prev.shopAddresses, loc, prev.userPersona.name),
              }));
            }}
          />
        )}

        {view === 'game' && (
          <GameApp
            timeText={timeText}
            activeCharacter={activeCharacter}
            userPersona={state.userPersona}
            worldbook={state.worldbook}
            memories={state.memories}
            engine={state.engine}
            outfit={state.companionOutfit}
            onBack={() => navigateTo('home')}
          />
        )}

        {view === 'character' && (
          <CharacterApp
            timeText={timeText}
            characters={state.characters}
            activeCharacterId={activeCharacter.id}
            userPersona={state.userPersona}
            onBack={() => navigateTo('home')}
            onSelectCharacter={handleSelectCharacter}
            onSaveCharacter={handleSaveCharacter}
            onCreateCharacter={handleCreateCharacter}
            onDeleteCharacter={handleDeleteCharacter}
            onSaveUserPersona={(userPersona) =>
              setState((prev) => ({ ...prev, userPersona }))
            }
          />
        )}

        {view === 'worldbook' && (
          <WorldbookApp
            timeText={timeText}
            entries={state.worldbook}
            activeCharacter={activeCharacter}
            recentMessages={activeCharMessages}
            scanDepth={state.engine.worldbookScanDepth}
            maxEntries={state.engine.maxWorldbookEntries}
            onBack={() => navigateTo('home')}
            onSaveEntries={(worldbook) => setState((prev) => ({ ...prev, worldbook }))}
          />
        )}

        {view === 'memory' && (
          <MemoryApp
            timeText={timeText}
            activeCharacter={activeCharacter}
            userPersona={state.userPersona}
            engine={state.engine}
            memories={state.memories}
            recentMessages={activeCharMessages}
            onBack={() => navigateTo('home')}
            onSaveMemories={(memories) => setState((prev) => ({ ...prev, memories }))}
          />
        )}

        {view === 'engine' && (
          <EngineApp
            timeText={timeText}
            state={state}
            engine={state.engine}
            activeCharacter={activeCharacter}
            userPersona={state.userPersona}
            worldbook={state.worldbook}
            memories={state.memories}
            messages={state.messages}
            onBack={() => navigateTo('home')}
            onSaveEngine={(engine) => setState((prev) => ({ ...prev, engine }))}
            onImportState={(next) => {
              setState(next);
              if (next.lastView) {
                setView(next.lastView);
              }
            }}
            onResetState={() => {
              const reset = clearAppState();
              setState(reset);
              setView('lock');
            }}
            autoPlayVoice={state.settings.autoPlayVoice ?? true}
            onToggleAutoPlayVoice={() =>
              setState((prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  autoPlayVoice: !(prev.settings.autoPlayVoice ?? true),
                },
              }))
            }
          />
        )}

        {view === 'locks' && (
          <LockedAppsApp
            timeText={timeText}
            lockedApps={state.lockedApps || {}}
            appLabels={LOCKABLE_APP_LABELS}
            activeCharacter={activeCharacter}
            onBack={() => navigateTo('home')}
            onGoWechatUnlock={(appId) => {
              setPendingUnlockAppId(appId);
              navigateTo('chat');
            }}
            onAttemptDirectUnlock={(appId) => setPendingLockModalApp(appId)}
            onForceSelfUnlock={handleUnlockApp}
          />
        )}

        {view === 'diary' && (
          <DiaryApp
            timeText={timeText}
            activeCharacter={activeCharacter}
            userPersona={state.userPersona}
            worldbook={state.worldbook}
            memories={state.memories}
            messages={state.messages}
            engine={state.engine}
            diaries={state.diaries}
            onBack={() => navigateTo('home')}
            onSaveDiaries={(diaries) => setState((prev) => ({ ...prev, diaries }))}
          />
        )}

        {view === 'schedule' && (
          <ScheduleApp
            timeText={timeText}
            activeCharacter={activeCharacter}
            userPersona={state.userPersona}
            worldbook={state.worldbook}
            memories={state.memories}
            engine={state.engine}
            weatherSnapshot={state.weatherCache}
            schedules={state.schedules || []}
            fixedRoutines={state.fixedRoutines || []}
            userSchedules={state.userSchedules || []}
            onBack={() => navigateTo('home')}
            onSaveSchedules={(schedules) => setState((prev) => ({ ...prev, schedules }))}
            onSaveFixedRoutines={(fixedRoutines) =>
              setState((prev) => ({ ...prev, fixedRoutines }))
            }
            onSaveUserSchedules={(userSchedules) =>
              setState((prev) => ({ ...prev, userSchedules }))
            }
          />
        )}

        {view === 'wish' && (
          <WishApp
            timeText={timeText}
            characterName={activeCharacter.remark || activeCharacter.nickname || activeCharacter.name}
            wishes={state.wishes || []}
            onBack={() => navigateTo('home')}
            onAddWish={(text) => {
              const nowTs = Date.now();
              const newWish: WishItem = {
                id: `wish_${nowTs}`,
                text,
                createdAt: nowTs,
              };
              const newMemory: MemoryItem = {
                id: `mem_wish_${nowTs}`,
                characterId: activeCharacter.id,
                title: '心愿清单',
                content: `${state.userPersona.name} 对着流星许下的愿望：「${text}」`,
                pinned: false,
                enabled: true,
                createdAt: nowTs,
                source: 'ai',
              };
              setState((prev) => ({
                ...prev,
                wishes: [newWish, ...(prev.wishes || [])],
                memories: [newMemory, ...prev.memories],
              }));
            }}
            onDeleteWish={(id) =>
              setState((prev) => ({
                ...prev,
                wishes: (prev.wishes || []).filter((w) => w.id !== id),
              }))
            }
          />
        )}

        {view === 'inspiration' && (
          <InspirationApp
            timeText={timeText}
            characterName={activeCharacter.remark || activeCharacter.nickname || activeCharacter.name}
            onBack={() => navigateTo('home')}
            onSendToChat={(text) => {
              const nowTs = Date.now();
              const msg: ChatMessage = {
                id: `msg_insp_${nowTs}`,
                characterId: activeCharacter.id,
                sender: 'user',
                text,
                timestamp: nowTs,
              };
              setState((prev) => ({
                ...prev,
                messages: [...prev.messages, msg],
              }));
              navigateTo('chat');
            }}
          />
        )}

        {view === 'music' && (
          <MusicApp
            timeText={timeText}
            tracks={state.musicTracks || DEFAULT_STATE.musicTracks || []}
            activeTrackId={state.activeTrackId || (state.musicTracks?.[0]?.id ?? '')}
            isPlaying={Boolean(state.isPlayingMusic)}
            currentTimeSec={musicProgress.currentSec}
            durationSec={musicProgress.durationSec}
            activeCharacter={activeCharacter}
            userPersona={state.userPersona}
            onBoostMood={handleBoostMood}
            onBack={() => navigateTo('home')}
            onSelectTrack={(trackId) =>
              setState((prev) => ({ ...prev, activeTrackId: trackId, isPlayingMusic: true }))
            }
            onTogglePlay={() =>
              setState((prev) => ({ ...prev, isPlayingMusic: !prev.isPlayingMusic }))
            }
            onPrevTrack={() => {
              const tracks = state.musicTracks || DEFAULT_STATE.musicTracks || [];
              if (tracks.length === 0) return;
              const curIdx = tracks.findIndex((t) => t.id === state.activeTrackId);
              const prevIdx = curIdx <= 0 ? tracks.length - 1 : curIdx - 1;
              setState((prev) => ({ ...prev, activeTrackId: tracks[prevIdx].id, isPlayingMusic: true }));
            }}
            onNextTrack={() => {
              const tracks = state.musicTracks || DEFAULT_STATE.musicTracks || [];
              if (tracks.length === 0) return;
              const curIdx = tracks.findIndex((t) => t.id === state.activeTrackId);
              const nextIdx = (curIdx + 1) % tracks.length;
              setState((prev) => ({ ...prev, activeTrackId: tracks[nextIdx].id, isPlayingMusic: true }));
            }}
            onAddTrack={(track: MusicTrackItem) =>
              setState((prev) => ({
                ...prev,
                musicTracks: [...(prev.musicTracks || DEFAULT_STATE.musicTracks || []), track],
                activeTrackId: track.id,
                isPlayingMusic: true,
              }))
            }
            onUpdateTrackDuration={(trackId, durationLabel) => {
              void updateTrackMetaDuration(trackId, durationLabel);
              setState((prev) => ({
                ...prev,
                musicTracks: (prev.musicTracks || DEFAULT_STATE.musicTracks || []).map((t) =>
                  t.id === trackId ? { ...t, durationLabel } : t
                ),
              }));
            }}
            onDeleteTrack={(trackId) => {
              const deleted = (state.musicTracks || []).find((t) => t.id === trackId);
              if (deleted?.localBlobId) {
                void deleteTrackAudioBlob(deleted.localBlobId);
              } else {
                void deleteTrackAudioBlob(trackId);
              }
              setState((prev) => {
                const tracks = (prev.musicTracks || DEFAULT_STATE.musicTracks || []).filter(
                  (t) => t.id !== trackId
                );
                return {
                  ...prev,
                  musicTracks: tracks,
                  activeTrackId:
                    prev.activeTrackId === trackId ? tracks[0]?.id || '' : prev.activeTrackId,
                  isPlayingMusic: prev.activeTrackId === trackId ? false : prev.isPlayingMusic,
                };
              });
            }}
          />
        )}

        {view === 'moments' && (
          <MomentsApp
            timeText={timeText}
            activeCharacter={activeCharacter}
            userPersona={state.userPersona}
            moments={state.moments || []}
            coverImage={state.momentsCoverImage}
            weatherSnapshot={state.weatherCache}
            gpsLocation={state.gpsLocation}
            outfit={state.companionOutfit}
            recentMessages={state.messages.filter((m) => m.characterId === activeCharacter.id)}
            memories={state.memories}
            wishes={state.wishes || []}
            engine={state.engine}
            sentCheckinPhotoKeys={state.sentCheckinPhotoKeys || []}
            usedMomentPhotoKeys={state.usedMomentPhotoKeys || []}
            onMarkMomentPhotoUsed={(photoKey) =>
              setState((prev) => ({
                ...prev,
                usedMomentPhotoKeys: Array.from(
                  new Set([...(prev.usedMomentPhotoKeys || []), photoKey])
                ),
              }))
            }
            onBack={() => navigateTo('home')}
            onUpdateMoments={(moments) => setState((prev) => ({ ...prev, moments }))}
            onUpdateCoverImage={(momentsCoverImage) =>
              setState((prev) => ({ ...prev, momentsCoverImage }))
            }
          />
        )}

        {/* 常驻挂载：切换任何 App 都不会重置 Q 版人物 3 分钟出场计时与状态 */}
        <FloatingCompanionRoam
          currentView={view === 'lock' ? 'home' : view}
          desktopPage={desktopPage}
          onChangeDesktopPage={setDesktopPage}
          hiddenOnScreen={
            view === 'lock' ||
            view === 'forum' ||
            view === 'game' ||
            Boolean(pendingLockModalApp) ||
            Boolean(adminLockPopup) ||
            Boolean(activeCall) ||
            Boolean(incomingCall) ||
            showLoadPhoneModal ||
            showUserPhoneCheckModal ||
            Boolean(angryIntrusion)
          }
          activeCharacter={activeCharacter}
          userPersona={state.userPersona}
          worldbook={state.worldbook}
          memories={state.memories}
          engine={state.engine}
          outfit={state.companionOutfit}
          weatherSnapshot={state.weatherCache}
          savedPos={state.companionRoamPos}
          isHidden={state.companionRoamHidden}
          summonSignal={chibiSummonSignal}
          onSavePos={(companionRoamPos) =>
            setState((prev) => ({ ...prev, companionRoamPos }))
          }
          onChangeHidden={(companionRoamHidden) =>
            setState((prev) => ({ ...prev, companionRoamHidden }))
          }
          onAngrySummonBlocked={() => setAngrySummonBanner(true)}
          onNavigateToApp={(appId, payload) => {
            if (appId === 'shop' && payload?.shopQuery) {
              setPendingProductJump({ query: payload.shopQuery, seq: Date.now() });
            }
            navigateTo(appId);
          }}
        />

        {/* Top Angry Chibi Summon Banner ("小家伙好像真的生气了…怎么办呢？") */}
        {angrySummonBanner && view !== 'lock' && !activeCall && !incomingCall && (
          <div
            data-no-dblclick="true"
            className="absolute top-3 inset-x-3 z-50 animate-bubble-pop"
          >
            <div className="rounded-[24px] bg-zinc-950/95 backdrop-blur-md text-zinc-100 p-3.5 shadow-2xl border border-zinc-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-white">
                  小家伙好像真的生气了…该怎么办？
                </span>
                <button
                  type="button"
                  aria-label="关闭提示"
                  onClick={() => setAngrySummonBanner(false)}
                  className="p-1 text-zinc-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={handleCoaxAngryChibi}
                  className="h-9 rounded-xl bg-white hover:bg-zinc-200 text-black text-xs font-extrabold"
                >
                  哄哄他
                </button>
                <button
                  type="button"
                  onClick={handleIgnoreAngryChibi}
                  className="h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-xs font-bold border border-zinc-800"
                >
                  不哄
                </button>
                <button
                  type="button"
                  onClick={() => setShowQuickGiftPicker(true)}
                  className="h-9 rounded-xl bg-rose-950/70 hover:bg-rose-900/70 text-rose-300 text-xs font-bold border border-rose-800/70 flex items-center justify-center gap-1"
                >
                  <Gift className="w-3.5 h-3.5" />
                  <span>给他买礼物</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Quick Gift Picker Modal when Buying a Gift to Coax Angry Chibi */}
        {showQuickGiftPicker && (
          <div
            data-no-dblclick="true"
            className="absolute inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-bubble-pop"
          >
            <div className="w-full max-w-[320px] max-h-[75%] rounded-[28px] bg-zinc-950 border border-zinc-800 shadow-2xl flex flex-col overflow-hidden">
              <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
                <div>
                  <div className="text-sm font-extrabold text-white">挑选赔礼送给他</div>
                  <div className="text-[11px] text-zinc-400">
                    钱包余额 ¥{state.walletBalance.toFixed(2)}
                    {activeFamilyCard.bound
                      ? ` · 亲属卡可用 ¥${Math.max(
                          0,
                          activeFamilyCard.monthlyLimit - activeFamilyCard.monthlySpent
                        ).toFixed(0)}`
                      : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowQuickGiftPicker(false)}
                  className="p-1 text-zinc-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2 phone-scroll">
                {SHOP_CATALOG.slice(0, 8).map((prod) => {
                  const canFamily =
                    activeFamilyCard.bound &&
                    activeFamilyCard.monthlyLimit - activeFamilyCard.monthlySpent >= prod.price;
                  const canWallet = state.walletBalance >= prod.price;
                  return (
                    <div
                      key={prod.id}
                      className="rounded-2xl bg-zinc-900 border border-zinc-800 p-2.5 flex items-center gap-2.5"
                    >
                      <img
                        src={prod.imageUrl}
                        alt={prod.name}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-xl object-contain bg-zinc-950 p-0.5 shrink-0 border border-zinc-800"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-white truncate">
                          {prod.name}
                        </div>
                        <div className="text-[11px] text-rose-400 font-extrabold tabular-nums mt-0.5">
                          ¥{prod.price.toFixed(2)}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canWallet && !canFamily}
                        onClick={() => handleSendQuickGift(prod, !canWallet && canFamily)}
                        className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-40 text-black text-[11px] font-extrabold shrink-0"
                      >
                        送给他
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Top Push Notification Banner */}
        {pushBanner && !activeCall && !incomingCall && (
          <div
            data-no-dblclick="true"
            className="absolute top-3 inset-x-3 z-50 animate-bubble-pop select-none"
            style={{
              transform: `translateY(${notifDragY}px)`,
              opacity: Math.max(0.25, 1 + notifDragY / 75),
              transition: notifSwipeStartYRef.current === null ? 'transform 160ms ease, opacity 160ms ease' : 'none',
            }}
            onPointerDown={(e) => {
              notifSwipeStartYRef.current = e.clientY;
              notifSwipedRef.current = false;
            }}
            onPointerMove={(e) => {
              if (notifSwipeStartYRef.current === null) return;
              const dy = e.clientY - notifSwipeStartYRef.current;
              if (dy < 0) {
                setNotifDragY(dy);
                if (dy < -10) notifSwipedRef.current = true;
              }
            }}
            onPointerUp={() => {
              const swiped = notifDragY < -28;
              notifSwipeStartYRef.current = null;
              setNotifDragY(0);
              if (swiped) {
                setPushBanner(null);
              }
            }}
            onPointerCancel={() => {
              notifSwipeStartYRef.current = null;
              setNotifDragY(0);
            }}
          >
            <div
              onClick={() => {
                if (notifSwipedRef.current) return;
                const act = pushBanner.targetAction;
                const targetApp = pushBanner.targetApp;
                setPushBanner(null);
                if (act === 'load_phone') {
                  setShowLoadPhoneModal(true);
                } else if (act === 'user_phone_check') {
                  setShowUserPhoneCheckModal(true);
                } else if (act === 'checkin_ask') {
                  setPendingCheckinPrompt(true);
                  navigateTo('chat');
                } else if (targetApp) {
                  navigateTo(targetApp);
                } else if (act === 'chat' || act === 'shop') {
                  navigateTo(act);
                }
              }}
              className="rounded-[24px] bg-zinc-950/95 backdrop-blur-md text-zinc-100 px-3.5 pt-3 pb-2 shadow-2xl border border-zinc-800 cursor-pointer"
            >
              <div className="flex items-start gap-2.5">
                {pushBanner.isSystem ? (
                  <div
                    aria-label="系统应用"
                    className="w-9 h-9 rounded-xl bg-zinc-800 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-2xs"
                  >
                    <Settings className="w-4.5 h-4.5" />
                  </div>
                ) : (
                  <div className="shrink-0 mt-0.5">
                    <AvatarImg
                      src={pushBanner.senderAvatar || activeCharacter.avatar}
                      name={pushBanner.senderName}
                      sizeClass="w-9 h-9"
                      roundedClass="rounded-xl"
                    />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-extrabold text-white truncate">
                        {pushBanner.senderName}
                      </span>
                      <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400 shrink-0">
                        {pushBanner.isSystem ? '系统' : '消息'}
                      </span>
                    </div>
                    <span className="text-[10px] text-zinc-500 shrink-0">刚刚</span>
                  </div>
                  <p className="text-[11.5px] text-zinc-300 leading-snug mt-0.5 line-clamp-2">
                    {pushBanner.body}
                  </p>
                </div>
              </div>
              <div className="w-8 h-1 rounded-full bg-zinc-700 mx-auto mt-2" />
            </div>
          </div>
        )}

        {/* System Administrator App Lock Alert Popup */}
        {adminLockPopup && (
          <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-5 animate-bubble-pop">
            <div className="w-full max-w-[306px] bg-zinc-950 rounded-[34px] p-5 shadow-2xl border border-zinc-800 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-rose-950/70 border border-rose-800/70 text-rose-400 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold tracking-[0.12em] text-rose-400">
                    权限接管 · 管理员管控
                  </div>
                  <h3 className="text-[15px] font-extrabold text-white truncate mt-0.5">
                    「{adminLockPopup.appLabel}」已被锁定
                  </h3>
                </div>
              </div>

              <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3.5 text-left space-y-1">
                <div className="text-[10.5px] font-bold text-zinc-400">
                  {activeCharacter.name} 的留条
                </div>
                <p className="text-xs text-zinc-200 leading-relaxed">
                  “{adminLockPopup.reason}”
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => setAdminLockPopup(null)}
                  className="h-11 rounded-[18px] bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-bold"
                >
                  暂不打开
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = adminLockPopup.appId;
                    setAdminLockPopup(null);
                    setPendingLockModalApp(target);
                  }}
                  className="h-11 rounded-[18px] bg-white hover:bg-zinc-200 text-black text-xs font-extrabold"
                >
                  去哄他开心
                </button>
              </div>
            </div>
          </div>
        )}

        {pendingLockModalApp && state.lockedApps?.[pendingLockModalApp] && (
          <AppLockModal
            appId={pendingLockModalApp}
            appLabel={LOCKABLE_APP_LABELS[pendingLockModalApp] || pendingLockModalApp}
            lockInfo={state.lockedApps[pendingLockModalApp]!}
            activeCharacter={activeCharacter}
            userPersona={state.userPersona}
            worldbook={state.worldbook}
            memories={state.memories}
            engine={state.engine}
            messages={state.messages}
            onUnlockApp={handleUnlockApp}
            onConsumeHint={handleConsumeLockHint}
            onGoToWechatUnlock={(appId) => {
              setPendingLockModalApp(null);
              setPendingUnlockAppId(appId);
              navigateTo('chat');
            }}
            onOpenUnlockedApp={(unlockedId) => {
              setPendingLockModalApp(null);
              navigateTo(unlockedId);
            }}
            onClose={() => setPendingLockModalApp(null)}
          />
        )}

        {/* Incoming Video / Voice Call Overlay from Load */}
        {incomingCall && !activeCall && (
          <div className="absolute inset-0 z-50 bg-black/96 backdrop-blur-md text-zinc-100 flex flex-col items-center justify-between py-14 px-6 animate-bubble-pop">
            <div className="flex flex-col items-center text-center space-y-4 mt-4">
              <div className="relative">
                <span className="absolute inset-0 rounded-full bg-white/10 animate-ping" />
                <AvatarImg
                  src={activeCharacter.avatar}
                  name={activeCharacter.name}
                  sizeClass="w-24 h-24"
                  roundedClass="rounded-full"
                />
              </div>
              <div>
                <h2 className="text-xl font-extrabold tracking-tight text-white">
                  {activeCharacter.nickname || activeCharacter.name}
                </h2>
                <p className="text-xs text-zinc-400 mt-1">
                  主动向你发起{incomingCall.mode === 'video' ? '视频通话' : '语音通话'}…
                </p>
              </div>
            </div>

            <div className="flex items-center justify-center gap-12 mb-4">
              <button
                type="button"
                onClick={() => setIncomingCall(null)}
                className="flex flex-col items-center gap-2"
              >
                <span className="w-14 h-14 rounded-full bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center shadow-lg">
                  <PhoneOff className="w-6 h-6" />
                </span>
                <span className="text-xs text-zinc-400">挂断</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  unlockVoicePlayback();
                  const accepted = incomingCall;
                  setIncomingCall(null);
                  setActiveCall({
                    mode: accepted.mode,
                    isIncomingFromChar: true,
                    initialOpeningLine: accepted.openingLine,
                    giftCoaxMode: accepted.giftCoaxMode,
                    giftName: accepted.giftName,
                  });
                }}
                className="flex flex-col items-center gap-2"
              >
                <span className="w-14 h-14 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center shadow-lg">
                  {incomingCall.mode === 'video' ? (
                    <Video className="w-6 h-6" />
                  ) : (
                    <Phone className="w-6 h-6" />
                  )}
                </span>
                <span className="text-xs text-zinc-400">接听</span>
              </button>
            </div>
          </div>
        )}

        {activeCall && (
          <CallOverlay
            initialMode={activeCall.mode}
            isIncomingFromChar={activeCall.isIncomingFromChar}
            initialOpeningLine={activeCall.initialOpeningLine}
            giftCoaxMode={activeCall.giftCoaxMode}
            giftName={activeCall.giftName}
            activeCharacter={activeCharacter}
            userPersona={state.userPersona}
            worldbook={state.worldbook}
            memories={state.memories}
            engine={state.engine}
            outfit={state.companionOutfit}
            messages={state.messages}
            weatherSnapshot={state.weatherCache}
            autoPlayVoice={state.settings.autoPlayVoice ?? true}
            onLockApp={handleLockApp}
            onAppendCallRecord={(recordText) => {
              const evt: ChatMessage = {
                id: `call_evt_${Date.now()}`,
                characterId: activeCharacter.id,
                sender: 'system_event',
                text: recordText,
                timestamp: Date.now(),
              };
              setState((prev) => ({ ...prev, messages: [...prev.messages, evt] }));
            }}
            onEndCall={(info) => {
              const wasIncoming = Boolean(activeCall.isIncomingFromChar);
              setActiveCall(null);
              const nowTs = Date.now();
              const callSummaryMsg: ChatMessage = {
                id: `call_sum_${nowTs}`,
                characterId: activeCharacter.id,
                sender: wasIncoming ? 'character' : 'user',
                text: info.mode === 'video' ? '视频通话已结束' : '语音通话已结束',
                timestamp: nowTs,
                card: {
                  kind: 'call_summary',
                  callMode: info.mode,
                  callDurationSec: info.durationSec,
                  callEndedReason: info.hangupReason,
                },
              };
              const followups: ChatMessage[] = [callSummaryMsg];
              if (info.endedBy === 'character') {
                const reasonText =
                  info.hangupReason || '我这边突然有点急事要处理，先挂一下，等会儿再来找你。';
                followups.push({
                  id: `call_why_${nowTs + 1}`,
                  characterId: activeCharacter.id,
                  sender: 'character',
                  text: `刚把电话挂了——${reasonText}`,
                  timestamp: nowTs + 1,
                });
                if (viewRef.current !== 'chat') {
                  triggerPushNotification(
                    activeCharacter.remark || activeCharacter.nickname || activeCharacter.name,
                    `刚把电话挂了——${reasonText}`,
                    { targetApp: 'chat' }
                  );
                }
              }
              setState((prev) => ({ ...prev, messages: [...prev.messages, ...followups] }));
            }}
          />
        )}

        {showLoadPhoneModal && (
          <LoadPhoneModal
            characterName={activeCharacter.nickname || activeCharacter.name}
            characterAvatar={activeCharacter.avatar}
            userPersonaName={state.userPersona.name}
            weatherSnapshot={state.weatherCache}
            recentMessages={activeCharMessages}
            onClose={() => setShowLoadPhoneModal(false)}
            onTalkAboutItem={(promptText) => {
              const userMsg: ChatMessage = {
                id: `msg_phone_${Date.now()}`,
                characterId: activeCharacter.id,
                sender: 'user',
                text: promptText,
                timestamp: Date.now(),
              };
              setState((prev) => ({
                ...prev,
                messages: [...prev.messages, userMsg],
              }));
              navigateTo('chat');
            }}
          />
        )}

        {showUserPhoneCheckModal && (
          <UserPhoneCheckModal
            characterName={activeCharacter.nickname || activeCharacter.name}
            characterAvatar={activeCharacter.avatar}
            userPersonaName={state.userPersona.name}
            autoPlayVoice={state.settings.autoPlayVoice !== false}
            autoBoughtProductName={userPhoneCheckBoughtItem}
            browserHistory={state.browserHistory}
            shopCart={state.shopCart}
            shopOrders={state.shopOrders}
            walletBalance={state.walletBalance}
            walletTransactions={state.walletTransactions}
            diaries={state.diaries}
            onClose={() => setShowUserPhoneCheckModal(false)}
          />
        )}
        {angryIntrusion && view !== 'lock' && (
          <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-bubble-pop">
            <div className="w-full max-w-[336px] rounded-[28px] bg-zinc-950 border border-zinc-800 shadow-[0_24px_60px_rgba(0,0,0,0.6)] overflow-hidden flex flex-col">
              <div className="px-4 py-3 bg-zinc-900 border-b border-zinc-800 flex items-center gap-3">
                <AvatarImg
                  src={activeCharacter.avatar}
                  name={activeCharacter.nickname || activeCharacter.name}
                  sizeClass="w-10 h-10"
                  roundedClass="rounded-xl"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold text-white">
                    {activeCharacter.nickname || activeCharacter.name} 从秘密基地追过来了
                  </div>
                  <div className="text-[10.5px] text-rose-400 font-semibold">
                    他看起来真的有点不高兴 · 哄好了才会离开
                  </div>
                </div>
              </div>

              <div className="p-3.5 space-y-2 max-h-[210px] overflow-y-auto phone-scroll bg-black">
                {angryIntrusion.turns.map((turn) => (
                  <div
                    key={turn.id}
                    className={`flex ${turn.sender === 'character' ? 'justify-start' : 'justify-end'}`}
                  >
                    <div
                      className={`max-w-[85%] px-3 py-2 rounded-2xl text-[12.5px] leading-relaxed ${
                        turn.sender === 'character'
                          ? 'bg-zinc-900 text-zinc-100 border border-zinc-800 rounded-tl-sm'
                          : 'bg-white text-black font-semibold rounded-tr-sm'
                      }`}
                    >
                      {turn.text}
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const text = angryIntrusion.input.trim();
                  if (!text || angryIntrusion.isSending) return;
                  playWechatSendChime();
                  const userTurn = {
                    id: `intrude_u_${Date.now()}`,
                    sender: 'user' as const,
                    text,
                  };
                  const nextTurns = [...angryIntrusion.turns, userTurn];
                  setAngryIntrusion((prev) =>
                    prev ? { ...prev, turns: nextTurns, input: '', isSending: true } : prev
                  );

                  try {
                    const assembled = buildRoleplayPrompt(
                      activeCharacter,
                      state.userPersona,
                      state.worldbook,
                      state.memories,
                      state.messages,
                      state.engine,
                      text,
                      { strictDialogueOnly: true }
                    );
                    const coaxInst = [
                      assembled.systemInstruction,
                      `【当前紧急情境 · 生气追到当前页面】`,
                      `刚才你因为真正感到生气和不悦，从陪伴界面直接追到了「${state.userPersona.name}」正在使用的屏幕前。`,
                      `只有对方真的认错、撒娇、安抚或说软话哄好你时，才勉强压下情绪离开（在回复末尾加 [哄好了]）；否则继续不悦追问，绝对不许加 [哄好了]。1~2句口语短话，严禁括号动作描写。`,
                    ].join('\n');

                    const res = await fetch('/api/chat', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        systemInstruction: coaxInst,
                        history: nextTurns.map((t) => ({
                          role: t.sender === 'character' ? 'model' : 'user',
                          text: t.text,
                        })),
                        thinkingLevel: state.engine.thinkingLevel,
                        customConfig: toCustomApiPayload(state.engine),
                      }),
                    });
                    const data = await res.json();
                    const raw = String(data?.reply || '').replace(/\|\|\|/g, ' ').trim();
                    const appeased =
                      /\[哄好了\]/.test(raw) ||
                      (nextTurns.filter((t) => t.sender === 'user').length >= 2 &&
                        /(对不起|别生气|抱抱|亲亲|错了|哄|原谅|贴贴|爱你|喜欢你)/.test(text));
                    const reply =
                      cleanDialogueReply(raw.replace(/\[哄好了\]/g, '').trim()) ||
                      (appeased ? '……下不为例。这次暂且放过你。' : '就这一句？我看起来像这么容易就消气的样子吗。');

                    if (appeased) {
                      triggerPushNotification(
                        activeCharacter.nickname || activeCharacter.name,
                        reply
                      );
                      setAngryIntrusion(null);
                    } else {
                      setAngryIntrusion((prev) =>
                        prev
                          ? {
                              ...prev,
                              isSending: false,
                              turns: [
                                ...prev.turns,
                                { id: `intrude_c_${Date.now()}`, sender: 'character', text: reply },
                              ],
                            }
                          : prev
                      );
                    }
                  } catch {
                    const quickGood = /(对不起|别生气|抱|亲|哄|原谅|贴贴|乖|爱你|喜欢)/.test(text);
                    if (quickGood) {
                      triggerPushNotification(
                        activeCharacter.nickname || activeCharacter.name,
                        '……啧，真是拿你没办法。这次先回去了。'
                      );
                      setAngryIntrusion(null);
                    } else {
                      setAngryIntrusion((prev) =>
                        prev
                          ? {
                              ...prev,
                              isSending: false,
                              turns: [
                                ...prev.turns,
                                {
                                  id: `intrude_c_${Date.now()}`,
                                  sender: 'character',
                                  text: '别敷衍我。老老实实说句软话哄哄我，我才走。',
                                },
                              ],
                            }
                          : prev
                      );
                    }
                  }
                }}
                className="p-3 bg-zinc-900 border-t border-zinc-800 flex items-center gap-2"
              >
                <input
                  type="text"
                  value={angryIntrusion.input}
                  onChange={(e) =>
                    setAngryIntrusion((prev) =>
                      prev ? { ...prev, input: e.target.value } : prev
                    )
                  }
                  placeholder="说句软话哄哄他才能离开…"
                  className="flex-1 h-10 px-3 rounded-xl bg-black border border-zinc-800 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600"
                />
                <button
                  type="submit"
                  disabled={!angryIntrusion.input.trim() || angryIntrusion.isSending}
                  className="w-10 h-10 rounded-xl bg-white hover:bg-zinc-200 disabled:opacity-40 text-black flex items-center justify-center shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        )}
      </main>

      {/* Desktop Companion Workbench (Hidden on mobile & when Pure mode is enabled) */}
      {!isPureDesktop && (
        <DesktopWorkbench
          state={state}
          currentView={view}
          onSelectCharacter={handleSelectCharacter}
          onNavigatePhone={(nextView) => navigateTo(nextView)}
          onToggleDesktopMode={() =>
            setState((prev) => ({
              ...prev,
              settings: { ...prev.settings, desktopMode: 'pure' },
            }))
          }
          onDownloadSingleHtml={handleDownloadSingleHtml}
        />
      )}
      </div>
    </div>
  );
}
