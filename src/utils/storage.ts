import { DEFAULT_STATE, generateRandomBankName } from '../defaults';
import {
  AppState,
  BuyerOrderExtra,
  BuyerProfile,
  BuyerReview,
  CompanionDecor,
  MusicTrackItem,
  MyShopState,
  PhoneAppId,
} from '../types';
import {
  clearProtectedMusicKeys,
  loadProtectedActiveTrackId,
  loadProtectedCustomTracksMeta,
  saveProtectedActiveTrackId,
  saveProtectedCustomTracksMeta,
} from './musicStorage';

const STORAGE_KEY = 'xiaoshouji_rp_state_v5';
const PREV_STORAGE_KEY = 'xiaoshouji_rp_state_v4';
const API_PROXY_PERSIST_KEY = 'xiaoshouji_api_proxy_persist_v1';
const USER_PERSONA_PERSIST_KEY = 'xiaoshouji_user_persona_persist_v1';
const WALLET_PERSIST_KEY = 'xiaoshouji_wallet_persist_v1';
const DESKTOP_LAYOUT_PERSIST_KEY = 'xiaoshouji_desktop_layout_v1';
const BUYER_PROFILE_PERSIST_KEY = 'xiaoshouji_buyer_profile_v1';
const BUYER_EXTRAS_PERSIST_KEY = 'xiaoshouji_buyer_order_extras_v1';
const BUYER_REVIEWS_PERSIST_KEY = 'xiaoshouji_buyer_reviews_v1';
const MY_SHOP_PERSIST_KEY = 'xiaoshouji_my_shop_v1';
const IDB_NAME = 'xiaoshouji_persistent_archive';
const IDB_STORE = 'state_snapshots';
const IDB_KEY = 'latest_state';

type PersistedProxyFields = Pick<
  AppState['engine'],
  'apiMode' | 'customApiUrl' | 'customApiKey' | 'customModel'
>;

interface PersistedWalletFields {
  walletBalance: number;
  walletName: string;
  walletCardNumber: string;
  familyCard?: AppState['familyCard'];
  updatedAt?: number;
}

function normalizeBankName(raw?: string): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  if (!s || s === '我的微聊钱包') {
    return '';
  }
  return s;
}

export function loadProtectedWallet(): PersistedWalletFields | null {
  try {
    const raw = localStorage.getItem(WALLET_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedWalletFields>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.walletBalance !== 'number' || !Number.isFinite(parsed.walletBalance)) {
      return null;
    }
    let resolvedBankName = normalizeBankName(parsed.walletName);
    let needsPersist = false;
    if (!resolvedBankName) {
      resolvedBankName = generateRandomBankName();
      needsPersist = true;
    }
    const result: PersistedWalletFields = {
      walletBalance: parsed.walletBalance,
      walletName: resolvedBankName,
      walletCardNumber:
        typeof parsed.walletCardNumber === 'string' && /^\d{16}$/.test(parsed.walletCardNumber)
          ? parsed.walletCardNumber
          : DEFAULT_STATE.walletCardNumber,
      familyCard:
        parsed.familyCard && typeof parsed.familyCard === 'object'
          ? {
              ...DEFAULT_STATE.familyCard!,
              ...parsed.familyCard,
              monthlyLimit:
                typeof parsed.familyCard.monthlyLimit === 'number' && Number.isFinite(parsed.familyCard.monthlyLimit)
                  ? parsed.familyCard.monthlyLimit
                  : DEFAULT_STATE.familyCard!.monthlyLimit,
              monthlySpent:
                typeof parsed.familyCard.monthlySpent === 'number' && Number.isFinite(parsed.familyCard.monthlySpent)
                  ? parsed.familyCard.monthlySpent
                  : DEFAULT_STATE.familyCard!.monthlySpent,
              bound:
                typeof parsed.familyCard.bound === 'boolean'
                  ? parsed.familyCard.bound
                  : DEFAULT_STATE.familyCard!.bound,
            }
          : undefined,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : undefined,
    };
    if (needsPersist) {
      localStorage.setItem(WALLET_PERSIST_KEY, JSON.stringify({ ...result, updatedAt: Date.now() }));
    }
    return result;
  } catch {
    return null;
  }
}

export function saveProtectedWallet(state: Pick<AppState, 'walletBalance' | 'walletName' | 'walletCardNumber' | 'familyCard'>): void {
  try {
    if (typeof state.walletBalance !== 'number' || !Number.isFinite(state.walletBalance)) return;
    const resolvedName = normalizeBankName(state.walletName) || generateRandomBankName();
    const payload: PersistedWalletFields = {
      walletBalance: state.walletBalance,
      walletName: resolvedName,
      walletCardNumber: state.walletCardNumber || DEFAULT_STATE.walletCardNumber,
      familyCard: state.familyCard ? { ...state.familyCard } : undefined,
      updatedAt: Date.now(),
    };
    localStorage.setItem(WALLET_PERSIST_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

interface PersistedDesktopLayout {
  desktopGridOrder: PhoneAppId[];
  desktopDockOrder: PhoneAppId[];
  updatedAt?: number;
}

export function loadProtectedDesktopLayout(): PersistedDesktopLayout | null {
  try {
    const raw = localStorage.getItem(DESKTOP_LAYOUT_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedDesktopLayout>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!Array.isArray(parsed.desktopGridOrder) || !Array.isArray(parsed.desktopDockOrder)) {
      return null;
    }
    return {
      desktopGridOrder: parsed.desktopGridOrder,
      desktopDockOrder: parsed.desktopDockOrder,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : undefined,
    };
  } catch {
    return null;
  }
}

export function saveProtectedDesktopLayout(
  desktopGridOrder: PhoneAppId[],
  desktopDockOrder: PhoneAppId[]
): void {
  try {
    if (!Array.isArray(desktopGridOrder) || !Array.isArray(desktopDockOrder)) return;
    const payload: PersistedDesktopLayout = {
      desktopGridOrder: [...desktopGridOrder],
      desktopDockOrder: [...desktopDockOrder],
      updatedAt: Date.now(),
    };
    localStorage.setItem(DESKTOP_LAYOUT_PERSIST_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function loadProtectedUserPersona(): AppState['userPersona'] | null {
  try {
    const raw = localStorage.getItem(USER_PERSONA_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppState['userPersona']>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name : DEFAULT_STATE.userPersona.name,
      avatar: typeof parsed.avatar === 'string' ? parsed.avatar : DEFAULT_STATE.userPersona.avatar,
      description:
        typeof parsed.description === 'string' ? parsed.description : DEFAULT_STATE.userPersona.description,
    };
  } catch {
    return null;
  }
}

export function saveProtectedUserPersona(userPersona: AppState['userPersona']): void {
  try {
    localStorage.setItem(USER_PERSONA_PERSIST_KEY, JSON.stringify(userPersona));
  } catch {
    // ignore storage errors
  }
}

export function loadProtectedProxyConfig(): PersistedProxyFields | null {
  try {
    const raw = localStorage.getItem(API_PROXY_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedProxyFields>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      apiMode: parsed.apiMode === 'custom' ? 'custom' : 'builtin',
      customApiUrl: typeof parsed.customApiUrl === 'string' ? parsed.customApiUrl : '',
      customApiKey: typeof parsed.customApiKey === 'string' ? parsed.customApiKey : '',
      customModel: typeof parsed.customModel === 'string' ? parsed.customModel : '',
    };
  } catch {
    return null;
  }
}

export function saveProtectedProxyConfig(engine: Partial<PersistedProxyFields>): void {
  try {
    const existing = loadProtectedProxyConfig();
    const resolvedMode =
      engine.apiMode === 'custom' || engine.apiMode === 'builtin'
        ? engine.apiMode
        : existing?.apiMode || 'builtin';
    const payload: PersistedProxyFields = {
      apiMode: resolvedMode,
      customApiUrl:
        typeof engine.customApiUrl === 'string' ? engine.customApiUrl : existing?.customApiUrl || '',
      customApiKey:
        typeof engine.customApiKey === 'string' ? engine.customApiKey : existing?.customApiKey || '',
      customModel:
        typeof engine.customModel === 'string' ? engine.customModel : existing?.customModel || '',
    };
    localStorage.setItem(API_PROXY_PERSIST_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
}

export function normalizeMyShopState(raw?: Partial<MyShopState> | null): MyShopState {
  const fallback = DEFAULT_STATE.myShopState!;
  if (!raw || typeof raw !== 'object') return fallback;
  return {
    shopName: typeof raw.shopName === 'string' && raw.shopName.trim() ? raw.shopName : fallback.shopName,
    shopAvatar: typeof raw.shopAvatar === 'string' ? raw.shopAvatar : '',
    products: Array.isArray(raw.products)
      ? raw.products.map((p) => ({
          ...p,
          viewCount:
            typeof p.viewCount === 'number'
              ? p.viewCount
              : Math.max((p.buyerCount || 0) + (p.favoriteCount || 0), 0),
        }))
      : [],
    orders: Array.isArray(raw.orders) ? raw.orders : [],
    inquiries: Array.isArray(raw.inquiries) ? raw.inquiries : [],
    reviews: Array.isArray(raw.reviews) ? raw.reviews : [],
  };
}

export function loadProtectedMyShopState(): MyShopState | null {
  try {
    const raw = localStorage.getItem(MY_SHOP_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MyShopState>;
    if (!parsed || typeof parsed !== 'object') return null;
    return normalizeMyShopState(parsed);
  } catch {
    return null;
  }
}

export function saveProtectedMyShopState(next: MyShopState): void {
  try {
    localStorage.setItem(MY_SHOP_PERSIST_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors; IndexedDB retains full snapshot
  }
}

export function normalizeBuyerProfile(raw?: Partial<BuyerProfile> | null): BuyerProfile {
  const fallback = DEFAULT_STATE.buyerProfile!;
  if (!raw || typeof raw !== 'object') return fallback;
  return {
    nickname: typeof raw.nickname === 'string' && raw.nickname.trim() ? raw.nickname : fallback.nickname,
    avatar: typeof raw.avatar === 'string' ? raw.avatar : fallback.avatar,
    bio: typeof raw.bio === 'string' && raw.bio.trim() ? raw.bio : fallback.bio,
  };
}

export function loadProtectedBuyerProfile(): BuyerProfile | null {
  try {
    const raw = localStorage.getItem(BUYER_PROFILE_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BuyerProfile>;
    if (!parsed || typeof parsed !== 'object') return null;
    return normalizeBuyerProfile(parsed);
  } catch {
    return null;
  }
}

export function saveProtectedBuyerProfile(profile: BuyerProfile): void {
  try {
    localStorage.setItem(BUYER_PROFILE_PERSIST_KEY, JSON.stringify(profile));
  } catch {
    // ignore quota errors
  }
}

export function loadProtectedBuyerOrderExtras(): Record<string, BuyerOrderExtra> | null {
  try {
    const raw = localStorage.getItem(BUYER_EXTRAS_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, BuyerOrderExtra>;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveProtectedBuyerOrderExtras(extras: Record<string, BuyerOrderExtra>): void {
  try {
    localStorage.setItem(BUYER_EXTRAS_PERSIST_KEY, JSON.stringify(extras));
  } catch {
    // ignore quota errors
  }
}

export function loadProtectedBuyerReviews(): BuyerReview[] | null {
  try {
    const raw = localStorage.getItem(BUYER_REVIEWS_PERSIST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BuyerReview[];
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveProtectedBuyerReviews(reviews: BuyerReview[]): void {
  try {
    localStorage.setItem(BUYER_REVIEWS_PERSIST_KEY, JSON.stringify(reviews));
  } catch {
    // ignore quota errors
  }
}

function saveProtectedShopBundle(state: Partial<AppState>): void {
  if (state.myShopState) {
    saveProtectedMyShopState(state.myShopState);
  }
  if (state.buyerProfile) {
    saveProtectedBuyerProfile(state.buyerProfile);
  }
  if (state.buyerOrderExtras) {
    saveProtectedBuyerOrderExtras(state.buyerOrderExtras);
  }
  if (state.buyerReviews) {
    saveProtectedBuyerReviews(state.buyerReviews);
  }
}

const VALID_EMOTIONS = new Set([
  'gentle_peek',
  'neutral',
  'blush',
  'smirk',
  'angry',
  'peek',
  'blink',
  'sad',
  'sleepy',
]);

const VALID_DECORS = new Set<CompanionDecor>([
  'pure_black',
  'wc_park_road',
  'wc_living_room',
  'wc_bedroom',
  'wc_sunset_street',
  'wc_cafe_window',
  'wc_night_study',
]);

export function mergeWithDefaults(parsed: Partial<AppState> | null | undefined): AppState {
  if (!parsed || typeof parsed !== 'object') return DEFAULT_STATE;
  const protectedWallet = loadProtectedWallet();
  const preferProtectedWallet = Boolean(
    protectedWallet &&
      ((typeof protectedWallet.updatedAt === 'number' &&
        protectedWallet.updatedAt >= (parsed.stateSavedAt || 0)) ||
        typeof parsed.walletBalance !== 'number' ||
        !Number.isFinite(parsed.walletBalance))
  );
  return {
    ...DEFAULT_STATE,
    ...parsed,
    hasRolledInitialOpening: Boolean(parsed.hasRolledInitialOpening),
    lastView: (() => {
      const lv = parsed.lastView as string | undefined;
      if (!lv || lv === 'appearance' || lv === 'export') return DEFAULT_STATE.lastView;
      return lv as AppState['lastView'];
    })(),
    lockedApps: (() => {
      if (!parsed.lockedApps || typeof parsed.lockedApps !== 'object') {
        return DEFAULT_STATE.lockedApps;
      }
      const now = Date.now();
      const cleaned: AppState['lockedApps'] = {};
      for (const [k, rawInfo] of Object.entries(parsed.lockedApps)) {
        if (!rawInfo || typeof rawInfo !== 'object') continue;
        if (['character', 'worldbook', 'engine', 'chat', 'locks', 'appearance', 'export'].includes(k)) {
          continue;
        }
        const lockedAt = typeof rawInfo.lockedAt === 'number' ? rawInfo.lockedAt : now;
        const durationMin = Math.min(30, Math.max(5, typeof rawInfo.durationMin === 'number' ? rawInfo.durationMin : 20));
        const unlockAt =
          typeof rawInfo.unlockAt === 'number'
            ? Math.min(rawInfo.unlockAt, lockedAt + 30 * 60 * 1000)
            : lockedAt + durationMin * 60 * 1000;
        if (unlockAt <= now) continue;
        cleaned[k as keyof typeof cleaned] = {
          lockedAt,
          unlockAt,
          durationMin,
          reason: String(rawInfo.reason || '被暂时收走了权限'),
          question: typeof rawInfo.question === 'string' ? rawInfo.question : undefined,
          characterId: String(rawInfo.characterId || DEFAULT_STATE.activeCharacterId),
          lockedByName: String(rawInfo.lockedByName || 'Load'),
          maxHints: rawInfo.maxHints === 2 ? 2 : 1,
          hintsUsed: typeof rawInfo.hintsUsed === 'number' ? rawInfo.hintsUsed : 0,
          hardCoax: Boolean(rawInfo.hardCoax),
        };
      }
      return cleaned;
    })(),
    walletBalance: (() => {
      if (preferProtectedWallet && protectedWallet) {
        return protectedWallet.walletBalance;
      }
      if (typeof parsed.walletBalance === 'number' && Number.isFinite(parsed.walletBalance)) {
        return parsed.walletBalance;
      }
      return protectedWallet ? protectedWallet.walletBalance : DEFAULT_STATE.walletBalance;
    })(),
    walletName: (() => {
      if (preferProtectedWallet && protectedWallet?.walletName) {
        return protectedWallet.walletName;
      }
      const parsedName = normalizeBankName(parsed.walletName);
      if (parsedName) return parsedName;
      if (protectedWallet?.walletName) return protectedWallet.walletName;
      const fresh = generateRandomBankName();
      return fresh;
    })(),
    walletCardNumber: (() => {
      if (preferProtectedWallet && protectedWallet?.walletCardNumber) {
        return protectedWallet.walletCardNumber;
      }
      return typeof parsed.walletCardNumber === 'string' && /^\d{16}$/.test(parsed.walletCardNumber)
        ? parsed.walletCardNumber
        : protectedWallet?.walletCardNumber || DEFAULT_STATE.walletCardNumber;
    })(),
    walletCardMasked:
      typeof parsed.walletCardMasked === 'boolean'
        ? parsed.walletCardMasked
        : DEFAULT_STATE.walletCardMasked,
    walletTransactions:
      Array.isArray(parsed.walletTransactions) && parsed.walletTransactions.length > 0
        ? parsed.walletTransactions
        : DEFAULT_STATE.walletTransactions,
    shopCart: Array.isArray(parsed.shopCart) ? parsed.shopCart : DEFAULT_STATE.shopCart,
    shopOrders: Array.isArray(parsed.shopOrders) ? parsed.shopOrders : DEFAULT_STATE.shopOrders,
    shopAddresses:
      Array.isArray(parsed.shopAddresses) && parsed.shopAddresses.length > 0
        ? parsed.shopAddresses
        : DEFAULT_STATE.shopAddresses,
    myShopState: (() => {
      const protectedShop = loadProtectedMyShopState();
      if (parsed.myShopState && typeof parsed.myShopState === 'object') {
        const normalized = normalizeMyShopState(parsed.myShopState);
        // Migrate existing standalone MY_SHOP_KEY data if AppState still holds empty defaults
        const parsedIsPristineDefault =
          normalized.shopName === '我的小铺' &&
          !normalized.shopAvatar &&
          normalized.products.length === 0 &&
          normalized.orders.length === 0 &&
          normalized.inquiries.length === 0 &&
          normalized.reviews.length === 0;
        if (parsedIsPristineDefault && protectedShop) {
          return protectedShop;
        }
        return normalized;
      }
      return protectedShop || DEFAULT_STATE.myShopState;
    })(),
    buyerProfile: (() => {
      const protectedProfile = loadProtectedBuyerProfile();
      if (parsed.buyerProfile && typeof parsed.buyerProfile === 'object') {
        const normalized = normalizeBuyerProfile(parsed.buyerProfile);
        const isPristine =
          normalized.nickname === DEFAULT_STATE.buyerProfile!.nickname &&
          !normalized.avatar &&
          normalized.bio === DEFAULT_STATE.buyerProfile!.bio;
        if (isPristine && protectedProfile) {
          return protectedProfile;
        }
        return normalized;
      }
      return protectedProfile || DEFAULT_STATE.buyerProfile;
    })(),
    buyerOrderExtras: (() => {
      const protectedExtras = loadProtectedBuyerOrderExtras();
      if (parsed.buyerOrderExtras && typeof parsed.buyerOrderExtras === 'object') {
        if (Object.keys(parsed.buyerOrderExtras).length === 0 && protectedExtras && Object.keys(protectedExtras).length > 0) {
          return protectedExtras;
        }
        return parsed.buyerOrderExtras;
      }
      return protectedExtras || DEFAULT_STATE.buyerOrderExtras;
    })(),
    buyerReviews: (() => {
      const protectedReviews = loadProtectedBuyerReviews();
      if (Array.isArray(parsed.buyerReviews)) {
        if (parsed.buyerReviews.length === 0 && protectedReviews && protectedReviews.length > 0) {
          return protectedReviews;
        }
        return parsed.buyerReviews;
      }
      return protectedReviews || DEFAULT_STATE.buyerReviews;
    })(),
    shopLastTab:
      parsed.shopLastTab === 'mall' ||
      parsed.shopLastTab === 'orders' ||
      parsed.shopLastTab === 'my_shop' ||
      parsed.shopLastTab === 'mine' ||
      parsed.shopLastTab === 'cart'
        ? parsed.shopLastTab
        : DEFAULT_STATE.shopLastTab,
    browserHistory:
      Array.isArray(parsed.browserHistory) && parsed.browserHistory.length > 0
        ? parsed.browserHistory
        : DEFAULT_STATE.browserHistory,
    forumProfile: { ...DEFAULT_STATE.forumProfile, ...(parsed.forumProfile || {}) },
    forumPosts:
      Array.isArray(parsed.forumPosts) && parsed.forumPosts.length > 0
        ? parsed.forumPosts
        : DEFAULT_STATE.forumPosts,
    companionMode:
      parsed.companionMode === 'chat' ||
      parsed.companionMode === 'study' ||
      parsed.companionMode === 'work' ||
      parsed.companionMode === 'sleep'
        ? parsed.companionMode
        : DEFAULT_STATE.companionMode,
    companionOutfit:
      parsed.companionOutfit === 'casual' ||
      parsed.companionOutfit === 'uniform' ||
      parsed.companionOutfit === 'outing'
        ? parsed.companionOutfit
        : DEFAULT_STATE.companionOutfit,
    companionDecor: (() => {
      const rawDecor = String(parsed.companionDecor || 'pure_black');
      return VALID_DECORS.has(rawDecor as CompanionDecor)
        ? (rawDecor as CompanionDecor)
        : 'pure_black';
    })(),
    customStickers: Array.isArray(parsed.customStickers)
      ? parsed.customStickers
      : DEFAULT_STATE.customStickers,
    companionDefaultEmotion:
      typeof parsed.companionDefaultEmotion === 'string' &&
      VALID_EMOTIONS.has(parsed.companionDefaultEmotion)
        ? parsed.companionDefaultEmotion
        : DEFAULT_STATE.companionDefaultEmotion,
    companionRoamHidden:
      typeof parsed.companionRoamHidden === 'boolean' ? parsed.companionRoamHidden : false,
    companionRoamPos:
      parsed.companionRoamPos &&
      typeof parsed.companionRoamPos.x === 'number' &&
      typeof parsed.companionRoamPos.y === 'number'
        ? parsed.companionRoamPos
        : undefined,
    companionMessages: Array.isArray(parsed.companionMessages)
      ? parsed.companionMessages
      : DEFAULT_STATE.companionMessages,
    userPersona: (() => {
      const protectedUser = loadProtectedUserPersona();
      const rawUser = parsed.userPersona;
      if (rawUser && typeof rawUser === 'object') {
        const mergedName =
          typeof rawUser.name === 'string' && rawUser.name.trim()
            ? rawUser.name
            : protectedUser?.name || DEFAULT_STATE.userPersona.name;
        const mergedAvatar =
          typeof rawUser.avatar === 'string' && rawUser.avatar !== DEFAULT_STATE.userPersona.avatar
            ? rawUser.avatar
            : protectedUser?.avatar || rawUser.avatar || DEFAULT_STATE.userPersona.avatar;
        const mergedDesc =
          typeof rawUser.description === 'string' && rawUser.description.trim()
            ? rawUser.description
            : protectedUser?.description || DEFAULT_STATE.userPersona.description;
        return {
          name: mergedName,
          avatar: mergedAvatar,
          description: mergedDesc,
        };
      }
      return protectedUser || DEFAULT_STATE.userPersona;
    })(),
    engine: (() => {
      const rawEngine = parsed.engine;
      const base = { ...DEFAULT_STATE.engine, ...(rawEngine || {}) };
      const protectedProxy = loadProtectedProxyConfig();
      const explicitMode =
        rawEngine?.apiMode === 'custom' || rawEngine?.apiMode === 'builtin'
          ? rawEngine.apiMode
          : undefined;
      const hasRawCustomValues = Boolean(
        rawEngine?.customApiUrl || rawEngine?.customApiKey || rawEngine?.customModel
      );
      const resolvedUrl = base.customApiUrl || protectedProxy?.customApiUrl || '';
      const resolvedKey = base.customApiKey || protectedProxy?.customApiKey || '';
      const resolvedModel = base.customModel || protectedProxy?.customModel || '';

      let finalMode = explicitMode || protectedProxy?.apiMode || base.apiMode || 'builtin';
      if (!explicitMode && (resolvedUrl || resolvedKey || resolvedModel) && protectedProxy?.apiMode === 'custom') {
        finalMode = 'custom';
      }
      if (explicitMode === 'custom') {
        finalMode = 'custom';
      } else if (explicitMode === 'builtin' && protectedProxy?.apiMode === 'custom' && !hasRawCustomValues) {
        finalMode = 'custom';
      }

      return {
        ...base,
        splitBubbles: true,
        voiceProvider: 'keyless',
        voicePreset: 'lazy_teasing',
        voiceName: 'Fenrir',
        voiceBreathLevel: base.voiceBreathLevel || 'whisper',
        apiMode: finalMode,
        customApiUrl: resolvedUrl,
        customApiKey: resolvedKey,
        customModel: resolvedModel,
      };
    })(),
    settings: (() => {
      const merged = { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) };
      if (!parsed.settings?.cameraMonitorDefaultedV2) {
        merged.cameraMonitorEnabled = true;
        merged.cameraMonitorDefaultedV2 = true;
      }
      if (!parsed.settings?.companionVoiceDefaultedV2) {
        merged.autoPlayVoice = true;
        merged.companionVoiceDefaultedV2 = true;
      }
      if (!parsed.settings?.companionDecorDefaultedPureBlack) {
        merged.companionDecorDefaultedPureBlack = true;
      }
      if (typeof merged.autoPlayVoice !== 'boolean') {
        merged.autoPlayVoice = true;
      }
      if ((merged.bubbleTheme as string) === 'rainy_night') {
        merged.bubbleTheme = 'soft_lime';
      }
      const whiteGradient = 'linear-gradient(180deg, #ffffff 0%, #f4f5f7 100%)';
      if (!parsed.settings?.desktopThemeCustomized) {
        merged.desktopTheme = 'light_cream';
        merged.desktopWallpaper = whiteGradient;
        merged.lockWallpaper = whiteGradient;
      }
      // Migrate old forced dark_editorial default to crisp white theme unless user uploaded a custom photo
      if (
        merged.desktopTheme === 'dark_editorial' &&
        !parsed.settings?.desktopWallpaper?.startsWith('data:')
      ) {
        merged.desktopTheme = 'light_cream';
        if (merged.desktopWallpaper === 'monochrome_ribbed_dark') {
          merged.desktopWallpaper = whiteGradient;
        }
        if (merged.lockWallpaper === 'monochrome_ribbed_dark') {
          merged.lockWallpaper = whiteGradient;
        }
      }
      const protectedLayout = loadProtectedDesktopLayout();
      const preferProtectedLayout = Boolean(
        protectedLayout &&
          ((typeof protectedLayout.updatedAt === 'number' &&
            protectedLayout.updatedAt >= (parsed.stateSavedAt || 0)) ||
            !Array.isArray(parsed.settings?.desktopGridOrder))
      );
      const rawDockInput = preferProtectedLayout
        ? protectedLayout?.desktopDockOrder
        : parsed.settings?.desktopDockOrder;
      const rawGridInput = preferProtectedLayout
        ? protectedLayout?.desktopGridOrder
        : parsed.settings?.desktopGridOrder;

      const defaultDock = (DEFAULT_STATE.settings.desktopDockOrder || []).filter(
        (id, idx, arr) => id !== 'moments' && arr.indexOf(id) === idx
      );
      const defaultGrid = (DEFAULT_STATE.settings.desktopGridOrder || []).filter(
        (id, idx, arr) =>
          id !== 'moments' && !defaultDock.includes(id) && arr.indexOf(id) === idx
      );
      const canonicalAll: PhoneAppId[] = [...defaultGrid, ...defaultDock];
      if (!canonicalAll.includes('engine')) {
        canonicalAll.push('engine');
      }
      const validAllSet = new Set<PhoneAppId>(canonicalAll);

      let resolvedDock: PhoneAppId[];
      if (Array.isArray(rawDockInput)) {
        const cleanedDock = rawDockInput.filter(
          (id, idx, arr) => id !== 'moments' && validAllSet.has(id) && arr.indexOf(id) === idx
        );
        [...defaultDock, ...defaultGrid].forEach((id) => {
          if (cleanedDock.length < 4 && !cleanedDock.includes(id)) cleanedDock.push(id);
        });
        resolvedDock = cleanedDock.slice(0, 4);
      } else {
        resolvedDock = [...defaultDock];
      }

      const dockSet = new Set<PhoneAppId>(resolvedDock);
      let resolvedGrid: PhoneAppId[];
      if (Array.isArray(rawGridInput)) {
        resolvedGrid = rawGridInput.filter(
          (id, idx, arr) =>
            id !== 'moments' &&
            !dockSet.has(id) &&
            validAllSet.has(id) &&
            arr.indexOf(id) === idx
        );
      } else {
        resolvedGrid = defaultGrid.filter((id) => !dockSet.has(id));
      }

      // Restore any canonical app (especially 'engine' / '设定') missing from both dock and grid
      canonicalAll.forEach((id) => {
        if (!dockSet.has(id) && !resolvedGrid.includes(id)) {
          resolvedGrid.push(id);
        }
      });

      merged.desktopDockOrder = resolvedDock;
      merged.desktopGridOrder = resolvedGrid;
      return merged;
    })(),
    characters:
      Array.isArray(parsed.characters) && parsed.characters.length > 0
        ? parsed.characters
        : DEFAULT_STATE.characters,
    worldbook: Array.isArray(parsed.worldbook) ? parsed.worldbook : DEFAULT_STATE.worldbook,
    memories: Array.isArray(parsed.memories) ? parsed.memories : DEFAULT_STATE.memories,
    messages: Array.isArray(parsed.messages) ? parsed.messages : DEFAULT_STATE.messages,
    diaries: Array.isArray(parsed.diaries) ? parsed.diaries : DEFAULT_STATE.diaries,
    schedules: Array.isArray(parsed.schedules) ? parsed.schedules : DEFAULT_STATE.schedules,
    userSchedules: Array.isArray(parsed.userSchedules) ? parsed.userSchedules : [],
    currentHeartVoice:
      parsed.currentHeartVoice && typeof parsed.currentHeartVoice === 'object'
        ? {
            text: String(parsed.currentHeartVoice.text || ''),
            updatedAt: Number(parsed.currentHeartVoice.updatedAt || 0),
            characterId: String(parsed.currentHeartVoice.characterId || DEFAULT_STATE.activeCharacterId),
          }
        : DEFAULT_STATE.currentHeartVoice,
    fixedRoutines:
      Array.isArray(parsed.fixedRoutines) && parsed.fixedRoutines.length > 0
        ? parsed.fixedRoutines
        : DEFAULT_STATE.fixedRoutines,
    familyCard: (() => {
      const protectedCard = protectedWallet?.familyCard;
      const rawCard = parsed.familyCard;
      if (preferProtectedWallet && protectedCard) {
        return protectedCard;
      }
      if (rawCard && typeof rawCard === 'object') {
        const resolvedBound =
          typeof rawCard.bound === 'boolean'
            ? rawCard.bound
            : typeof protectedCard?.bound === 'boolean'
            ? protectedCard.bound
            : true;
        return {
          ...DEFAULT_STATE.familyCard!,
          ...(protectedCard || {}),
          ...rawCard,
          monthlyLimit:
            typeof rawCard.monthlyLimit === 'number' && Number.isFinite(rawCard.monthlyLimit)
              ? rawCard.monthlyLimit
              : protectedCard?.monthlyLimit ?? DEFAULT_STATE.familyCard!.monthlyLimit,
          monthlySpent:
            typeof rawCard.monthlySpent === 'number' && Number.isFinite(rawCard.monthlySpent)
              ? rawCard.monthlySpent
              : protectedCard?.monthlySpent ?? DEFAULT_STATE.familyCard!.monthlySpent,
          bound: resolvedBound,
        };
      }
      return protectedCard || DEFAULT_STATE.familyCard;
    })(),
    bankService:
      parsed.bankService && typeof parsed.bankService === 'object'
        ? {
            dailyRechargeDate:
              typeof parsed.bankService.dailyRechargeDate === 'string'
                ? parsed.bankService.dailyRechargeDate
                : DEFAULT_STATE.bankService!.dailyRechargeDate,
            dailyRechargeCount:
              typeof parsed.bankService.dailyRechargeCount === 'number'
                ? parsed.bankService.dailyRechargeCount
                : 0,
            messages:
              Array.isArray(parsed.bankService.messages) && parsed.bankService.messages.length > 0
                ? parsed.bankService.messages.map((m) =>
                    m.id === 'bank_init_0'
                      ? {
                          ...m,
                          text: '你好，请问要办理什么业务呢？\n我们的服务有：充值、解绑亲属卡、查询转账记录、查询购买记录',
                        }
                      : m
                  )
                : DEFAULT_STATE.bankService!.messages,
          }
        : DEFAULT_STATE.bankService,
    wishes: Array.isArray(parsed.wishes) ? parsed.wishes : DEFAULT_STATE.wishes,
    moments: Array.isArray(parsed.moments) ? parsed.moments : DEFAULT_STATE.moments || [],
    momentsCoverImage:
      typeof parsed.momentsCoverImage === 'string' && parsed.momentsCoverImage
        ? parsed.momentsCoverImage === '/assets/images/emptybox_home_kt1_1796621336561.jpg'
          ? DEFAULT_STATE.momentsCoverImage
          : parsed.momentsCoverImage
        : DEFAULT_STATE.momentsCoverImage,
    musicTracks: (() => {
      const REMOVED_LEGACY_DEMO_IDS = new Set([
        'trk_rain_kt1',
        'trk_midnight_mint',
        'trk_obsidian_earring',
      ]);
      const baseList: MusicTrackItem[] = Array.isArray(parsed.musicTracks)
        ? parsed.musicTracks.filter((t) => !REMOVED_LEGACY_DEMO_IDS.has(t.id))
        : [];
      const sanitizedBase = baseList.map((t) =>
        t.localBlobId && t.audioUrl?.startsWith('blob:') ? { ...t, audioUrl: '' } : t
      );
      const existingIds = new Set(sanitizedBase.map((t) => t.id));
      const protectedCustom = loadProtectedCustomTracksMeta().filter((t) => !existingIds.has(t.id));
      return [...sanitizedBase, ...protectedCustom];
    })(),
    activeTrackId: (() => {
      const REMOVED_LEGACY_DEMO_IDS = new Set([
        'trk_rain_kt1',
        'trk_midnight_mint',
        'trk_obsidian_earring',
      ]);
      const protectedId = loadProtectedActiveTrackId();
      if (protectedId && !REMOVED_LEGACY_DEMO_IDS.has(protectedId)) return protectedId;
      const rawId = typeof parsed.activeTrackId === 'string' ? parsed.activeTrackId : '';
      return REMOVED_LEGACY_DEMO_IDS.has(rawId) ? '' : rawId;
    })(),
    isPlayingMusic: Boolean(parsed.isPlayingMusic),
    userRemarksByChar:
      parsed.userRemarksByChar && typeof parsed.userRemarksByChar === 'object'
        ? parsed.userRemarksByChar
        : DEFAULT_STATE.userRemarksByChar,
    sentCheckinPhotoKeys: Array.isArray(parsed.sentCheckinPhotoKeys)
      ? parsed.sentCheckinPhotoKeys
      : DEFAULT_STATE.sentCheckinPhotoKeys,
    usedMomentPhotoKeys: Array.isArray(parsed.usedMomentPhotoKeys)
      ? parsed.usedMomentPhotoKeys
      : [],
  };
}

function openArchiveDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeIndexedDbBackup(serialized: string): Promise<void> {
  try {
    const db = await openArchiveDb();
    if (!db) return;
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(serialized, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // ignore backup failures
  }
}

export async function restoreFromIndexedDbBackup(): Promise<AppState | null> {
  try {
    const db = await openArchiveDb();
    if (!db) return null;
    const raw = await new Promise<string | null>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    });
    db.close();
    if (!raw) return null;
    return mergeWithDefaults(JSON.parse(raw) as Partial<AppState>);
  } catch {
    return null;
  }
}

export function hasLocalStorageSave(): boolean {
  try {
    return Boolean(localStorage.getItem(STORAGE_KEY) || localStorage.getItem(PREV_STORAGE_KEY));
  } catch {
    return false;
  }
}

export function loadAppState(): AppState {
  const protectedProxy = loadProtectedProxyConfig();
  const protectedUser = loadProtectedUserPersona();
  const protectedWallet = loadProtectedWallet();
  const protectedMyShop = loadProtectedMyShopState();
  const protectedBuyerProfile = loadProtectedBuyerProfile();
  const protectedBuyerExtras = loadProtectedBuyerOrderExtras();
  const protectedBuyerReviews = loadProtectedBuyerReviews();
  const fallbackWalletPatch = protectedWallet
    ? {
        walletBalance: protectedWallet.walletBalance,
        walletName: protectedWallet.walletName,
        walletCardNumber: protectedWallet.walletCardNumber,
        ...(protectedWallet.familyCard ? { familyCard: protectedWallet.familyCard } : {}),
      }
    : {};
  const fallbackShopPatch = {
    ...(protectedMyShop ? { myShopState: protectedMyShop } : {}),
    ...(protectedBuyerProfile ? { buyerProfile: protectedBuyerProfile } : {}),
    ...(protectedBuyerExtras ? { buyerOrderExtras: protectedBuyerExtras } : {}),
    ...(protectedBuyerReviews ? { buyerReviews: protectedBuyerReviews } : {}),
  };
  const protectedCustomTracks = loadProtectedCustomTracksMeta();
  const protectedActiveTrack = loadProtectedActiveTrackId();
  const fallbackMusicTracks = [
    ...(DEFAULT_STATE.musicTracks || []),
    ...protectedCustomTracks.filter(
      (ct) => !(DEFAULT_STATE.musicTracks || []).some((dt) => dt.id === ct.id)
    ),
  ];
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(PREV_STORAGE_KEY);
    if (!raw) {
      const freshState: AppState = {
        ...DEFAULT_STATE,
        musicTracks: fallbackMusicTracks,
        activeTrackId: protectedActiveTrack || DEFAULT_STATE.activeTrackId,
        ...fallbackWalletPatch,
        ...fallbackShopPatch,
        ...(protectedUser ? { userPersona: protectedUser } : {}),
        ...(protectedProxy ? { engine: { ...DEFAULT_STATE.engine, ...protectedProxy } } : {}),
      };
      saveProtectedWallet(freshState);
      return freshState;
    }
    const mergedState = mergeWithDefaults(JSON.parse(raw) as Partial<AppState>);
    saveProtectedWallet(mergedState);
    return mergedState;
  } catch {
    const fallbackState: AppState = {
      ...DEFAULT_STATE,
      musicTracks: fallbackMusicTracks,
      activeTrackId: protectedActiveTrack || DEFAULT_STATE.activeTrackId,
      ...fallbackWalletPatch,
      ...fallbackShopPatch,
      ...(protectedUser ? { userPersona: protectedUser } : {}),
      ...(protectedProxy ? { engine: { ...DEFAULT_STATE.engine, ...protectedProxy } } : {}),
    };
    saveProtectedWallet(fallbackState);
    return fallbackState;
  }
}

export function saveAppState(state: AppState): void {
  // Always persist critical isolated keys first so quota errors on the monolithic state never drop them
  if (state.engine) {
    saveProtectedProxyConfig(state.engine);
  }
  if (state.userPersona) {
    saveProtectedUserPersona(state.userPersona);
  }
  saveProtectedWallet(state);
  if (state.settings?.desktopGridOrder && state.settings?.desktopDockOrder) {
    saveProtectedDesktopLayout(state.settings.desktopGridOrder, state.settings.desktopDockOrder);
  }
  saveProtectedShopBundle(state);
  saveProtectedCustomTracksMeta(state.musicTracks || []);
  saveProtectedActiveTrackId(state.activeTrackId || '');

  let serialized = '';
  try {
    const sanitizedMusicTracks = (state.musicTracks || []).map((t) =>
      t.localBlobId ? { ...t, audioUrl: '' } : t
    );
    const stampedState: AppState = {
      ...state,
      musicTracks: sanitizedMusicTracks,
      stateSavedAt: Date.now(),
    };
    serialized = JSON.stringify(stampedState);
  } catch (err) {
    console.error('序列化本地数据失败:', err);
    return;
  }

  try {
    localStorage.setItem(STORAGE_KEY, serialized);
  } catch (err) {
    console.error('保存 localStorage 失败（已转存 IndexedDB）:', err);
  }

  if (serialized) {
    void writeIndexedDbBackup(serialized);
  }
}

export function clearAppState(): AppState {
  const protectedProxy = loadProtectedProxyConfig();
  const protectedUser = loadProtectedUserPersona();
  const protectedWallet = loadProtectedWallet();
  const protectedMyShop = loadProtectedMyShopState();
  const protectedBuyerProfile = loadProtectedBuyerProfile();
  const protectedBuyerExtras = loadProtectedBuyerOrderExtras();
  const protectedBuyerReviews = loadProtectedBuyerReviews();
  clearProtectedMusicKeys();
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(PREV_STORAGE_KEY);
  } catch {
    // ignore
  }
  return {
    ...DEFAULT_STATE,
    ...(protectedWallet
      ? {
          walletBalance: protectedWallet.walletBalance,
          walletName: protectedWallet.walletName,
          walletCardNumber: protectedWallet.walletCardNumber,
          ...(protectedWallet.familyCard ? { familyCard: protectedWallet.familyCard } : {}),
        }
      : {}),
    ...(protectedMyShop ? { myShopState: protectedMyShop } : {}),
    ...(protectedBuyerProfile ? { buyerProfile: protectedBuyerProfile } : {}),
    ...(protectedBuyerExtras ? { buyerOrderExtras: protectedBuyerExtras } : {}),
    ...(protectedBuyerReviews ? { buyerReviews: protectedBuyerReviews } : {}),
    ...(protectedUser ? { userPersona: protectedUser } : {}),
    ...(protectedProxy ? { engine: { ...DEFAULT_STATE.engine, ...protectedProxy } } : {}),
  };
}
