export type PhoneAppId =
  | 'chat'
  | 'schedule'
  | 'shop'
  | 'wallet'
  | 'browser'
  | 'forum'
  | 'location'
  | 'game'
  | 'character'
  | 'worldbook'
  | 'memory'
  | 'engine'
  | 'diary'
  | 'locks'
  | 'wish'
  | 'inspiration'
  | 'music'
  | 'moments';

export interface CharacterCard {
  id: string;
  name: string;
  nickname: string;
  remark?: string;
  avatar: string;
  relationship: string;
  statusText: string;
  lockQuote: string;
  persona: string;
  speechStyle: string;
  exampleDialogue: string;
  tabooRules: string;
  firstMessage: string;
}

export interface UserPersona {
  name: string;
  avatar: string;
  description: string;
}

export type WorldbookMode = 'always' | 'keyword';
export type WorldbookPosition = 'before_persona' | 'after_persona' | 'before_history';

export interface WorldbookEntry {
  id: string;
  characterId: string; // 'global' or specific character id
  title: string;
  keywords: string; // comma-separated
  content: string;
  mode: WorldbookMode;
  position: WorldbookPosition;
  priority: number;
  enabled: boolean;
}

export interface MemoryItem {
  id: string;
  characterId: string;
  title: string;
  content: string;
  pinned: boolean;
  enabled: boolean;
  createdAt: number;
  source: 'manual' | 'ai';
}

export interface MessageQuote {
  id: string;
  senderName: string;
  text: string;
}

export type ChatCardKind =
  | 'transfer'
  | 'red_packet'
  | 'report'
  | 'timed_letter'
  | 'location'
  | 'shop_gift'
  | 'pay_request'
  | 'sticker'
  | 'voice'
  | 'call_summary'
  | 'weather_share'
  | 'remark_screenshot';

export type ReportCategory = '饮食报备' | '刷视频记录' | '行程位置' | '截图自证' | '照片报备';

export interface ChatCardPayload {
  kind: ChatCardKind;
  // transfer & red_packet
  amount?: number;
  note?: string;
  status?: 'pending' | 'accepted';
  ticketNo?: string;
  // report
  reportCategory?: ReportCategory;
  reportDetail?: string;
  reportImage?: string;
  photoCaption?: string;
  isCharPhoto?: boolean;
  // timed_letter
  letterTitle?: string;
  letterBody?: string;
  unlockAt?: number;
  opened?: boolean;
  letterReflection?: string;
  reflectedAt?: number;
  // weather_share
  weatherCity?: string;
  weatherCondition?: string;
  weatherTempC?: number;
  weatherTip?: string;
  weatherHumidity?: string;
  // location
  locationName?: string;
  locationNote?: string;
  locationLat?: number;
  locationLon?: number;
  // shop_gift & pay_request
  orderId?: string;
  productId?: string;
  productName?: string;
  productPrice?: number;
  productCategory?: string;
  addressTitle?: string;
  payForMode?: 'gift' | 'proxy_pay' | 'from_char';
  fromChar?: boolean;
  // check_phone invite
  phoneOfferReason?: string;
  // sticker (WeChat emoji & portable custom stickers)
  stickerId?: string;
  stickerLabel?: string;
  stickerImage?: string;
  stickerBuiltinKey?: string;
  // voice message card
  voiceKind?: 'speech' | 'singing' | 'recording';
  voiceJaText?: string;
  voiceZhText?: string;
  voiceDurationSec?: number;
  voiceTitle?: string;
  // call_summary
  callMode?: 'audio' | 'video';
  callDurationSec?: number;
  callEndedReason?: string;
  // remark_screenshot (Load sends screenshot of his WeChat remark for user)
  screenshotRemark?: string;
  screenshotUserName?: string;
  screenshotUserAvatar?: string;
  screenshotOwnerName?: string;
  screenshotCapturedAt?: number;
}

export interface BankServiceCardPayload {
  kind:
    | 'bank_receipt'
    | 'bank_bill'
    | 'bank_transfer_list'
    | 'bank_purchase_list'
    | 'bank_unbind_confirm';
  // bank_receipt
  amount?: number;
  targetLabel?: string;
  invoiceNo?: string;
  orderNo?: string;
  paidAt?: number;
  dailyRemainingCount?: number;
  // bank_bill
  totalIncome?: number;
  totalExpense?: number;
  currentBalance?: number;
  recentItems?: Array<{
    title: string;
    subtitle: string;
    amount: number;
    type: 'income' | 'expense';
    timestamp: number;
  }>;
  // bank_transfer_list (transfers to Load)
  transferItems?: Array<{
    id: string;
    title: string;
    subtitle: string;
    amount: number;
    type: 'income' | 'expense';
    timestamp: number;
  }>;
  // bank_purchase_list (user mall purchases & gifts bought for Load)
  purchaseItems?: Array<{
    id: string;
    title: string;
    subtitle: string;
    categoryLabel: string;
    amount: number;
    timestamp: number;
  }>;
  // bank_unbind_confirm
  cooldownHours?: number;
  confirmResolved?: boolean;
  hasLargeExpenseOver30k?: boolean;
  largeExpenseAmount?: number;
}

export interface BankServiceMessage {
  id: string;
  sender: 'user' | 'service';
  text: string;
  timestamp: number;
  card?: BankServiceCardPayload;
}

export interface BankServiceState {
  dailyRechargeDate: string;
  dailyRechargeCount: number;
  messages: BankServiceMessage[];
}

export interface CustomStickerItem {
  id: string;
  label: string;
  imageData?: string;
  builtinKey?: string;
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  characterId: string;
  sender: 'user' | 'character' | 'system_event';
  text: string;
  jaText?: string;
  timestamp: number;
  emotion?: LoadEmotion;
  action?: LoadAction;
  quoteTo?: MessageQuote;
  card?: ChatCardPayload;
}

export interface DiaryEntry {
  id: string;
  characterId: string;
  author: 'character' | 'user';
  title: string;
  content: string;
  createdAt: number;
}

export type WalletTxType = 'income' | 'expense';

export interface WalletTransaction {
  id: string;
  title: string;
  subtitle: string;
  amount: number;
  type: WalletTxType;
  category: 'transfer' | 'shop' | 'gift' | 'init' | 'red_packet' | 'family_card' | 'recharge';
  timestamp: number;
}

export interface ShopAddress {
  id: string;
  recipient: string;
  phone: string;
  districtName: string;
  streetDetail: string;
  mapSeed: number;
}

export interface ShopOrder {
  id: string;
  productId: string;
  productName: string;
  category: string;
  price: number;
  quantity: number;
  mode: 'self' | 'gift_for_char' | 'char_pay' | 'char_gift_to_user';
  status: 'paid' | 'waiting_char_pay' | 'paid_by_char';
  address: ShopAddress;
  createdAt: number;
}

export interface BrowserHistoryItem {
  id: string;
  title: string;
  domain: string;
  category: string;
  visitedAt: number;
  durationLabel: string;
  summary: string;
  content: string;
}

export interface ForumReply {
  id: string;
  author: string;
  avatarStyle: 'classic' | 'cool' | 'pastel' | 'ink';
  avatarSeed: number;
  content: string;
  createdAt: number;
  replyTo?: string;
}

export interface ForumPost {
  id: string;
  board: '校园日常' | '深夜树洞' | '奇怪见闻' | '二手闲置';
  author: string;
  avatarSeed: number;
  title: string;
  content: string;
  likes: number;
  likedByMe?: boolean;
  createdAt: number;
  replies: ForumReply[];
}

export interface ForumProfile {
  nickname: string;
  avatarStyle: 'classic' | 'cool' | 'pastel' | 'ink';
  mood: 'casual' | 'warm';
  initialized: boolean;
}

export type ThinkingPreset = 'LOW' | 'MEDIUM' | 'HIGH';
export type RpStyle = 'wechat_casual' | 'hybrid_action' | 'literary_rp';
export type ApiMode = 'builtin' | 'custom';
export type VoicePreset =
  | 'yandere_whisper'
  | 'soft_youth'
  | 'husky_low'
  | 'lazy_teasing'
  | 'fragile_clingy'
  | 'cold_commanding';
export type GeminiVoiceName =
  | 'Puck'
  | 'Fenrir'
  | 'Charon'
  | 'Zephyr'
  | 'Kore'
  | 'Orus'
  | 'Aoede'
  | 'Leda';
export type VoiceBreathLevel = 'off' | 'soft' | 'medium' | 'whisper';
export type VoiceProvider = 'keyless' | 'gemini';

export interface EngineConfig {
  thinkingLevel: ThinkingPreset;
  historyLimit: number;
  worldbookScanDepth: number;
  maxWorldbookEntries: number;
  splitBubbles: boolean;
  rpStyle: RpStyle;
  customSystemTail: string;
  voiceProvider?: VoiceProvider;
  voicePreset?: VoicePreset;
  voiceName?: GeminiVoiceName;
  voiceBreathLevel?: VoiceBreathLevel;
  apiMode?: ApiMode;
  customApiUrl?: string;
  customApiKey?: string;
  customModel?: string;
}

export type BubbleTheme = 'soft_lime' | 'wechat' | 'slate' | 'mist';
export type DesktopTheme = 'dark_editorial' | 'light_cream';
export type CompanionMode = 'chat' | 'study' | 'work' | 'sleep';
export type CompanionOutfit = 'casual' | 'uniform' | 'outing';
export type CompanionDecor =
  | 'pure_black'
  | 'wc_park_road'
  | 'wc_living_room'
  | 'wc_bedroom'
  | 'wc_sunset_street'
  | 'wc_cafe_window'
  | 'wc_night_study';
export type LoadEmotion =
  | 'gentle_peek'
  | 'neutral'
  | 'blush'
  | 'smirk'
  | 'angry'
  | 'peek'
  | 'blink'
  | 'sad'
  | 'sleepy';

export type LoadAction =
  | 'none'
  | 'stretch'
  | 'pat_head'
  | 'lean_in'
  | 'head_tilt'
  | 'adjust_collar'
  | 'relax_sigh'
  | 'read_notes'
  | 'window_gaze';

export interface PhoneSettings {
  lockWallpaper: string;
  desktopWallpaper: string;
  chatWallpaper?: string;
  autoPlayVoice?: boolean;
  cameraMonitorEnabled?: boolean;
  lockQuote: string;
  desktopFooterText: string;
  showLockPreview: boolean;
  bubbleTheme: BubbleTheme;
  screenWatchEnabled?: boolean;
  cameraMonitorDefaultedV2?: boolean;
  companionVoiceDefaultedV2?: boolean;
  companionDecorDefaultedPureBlack?: boolean;
  desktopTheme: DesktopTheme;
  desktopThemeCustomized?: boolean;
  gridColumns: 2 | 3;
  desktopMode: 'workbench' | 'pure';
  desktopGridOrder?: PhoneAppId[];
  desktopDockOrder?: PhoneAppId[];
  customAppIcons?: Partial<Record<PhoneAppId, string>>;
  disableLoadNotifications?: boolean;
}

export interface WishItem {
  id: string;
  text: string;
  createdAt: number;
  loadNote?: string;
}

export interface MomentsComment {
  id: string;
  authorType: 'user' | 'character';
  authorName: string;
  text: string;
  replyToName?: string;
  createdAt: number;
}

export interface MomentsPost {
  id: string;
  characterId: string;
  authorType: 'character' | 'user';
  authorName: string;
  authorAvatar: string;
  text: string;
  imageUrl?: string;
  imageDescription?: string;
  topicKind: 'daily' | 'about_user';
  location?: string;
  likedByUser: boolean;
  likedByChar: boolean;
  comments: MomentsComment[];
  createdAt: number;
  photoKey?: string;
}

export interface MusicTrackItem {
  id: string;
  title: string;
  artist: string;
  durationLabel: string;
  accentFrom: string;
  accentTo: string;
  audioUrl?: string;
  localBlobId?: string;
  isCustom?: boolean;
}

export interface AppLockInfo {
  lockedAt: number;
  unlockAt: number;
  durationMin: number;
  reason: string;
  question?: string;
  characterId: string;
  lockedByName: string;
  maxHints: 1 | 2;
  hintsUsed: number;
  hardCoax?: boolean;
}

export interface FamilyCardInfo {
  bound: boolean;
  characterId: string;
  cardNumber: string;
  monthlyLimit: number;
  monthlySpent: number;
  boundAt?: number;
  unboundAt?: number;
  unboundViaService?: boolean;
}

export interface NearbyPlaceItem {
  id: string;
  placeId?: string;
  name: string;
  category: 'restaurant' | 'convenience' | 'cafe' | 'park';
  lat: number;
  lon: number;
  distanceM: number;
  street?: string;
  formattedAddress?: string;
  googleMapsUri?: string;
}

export interface UserLocationSnapshot {
  lat: number;
  lon: number;
  city: string;
  district: string;
  street: string;
  addressLabel: string;
  source: 'gps' | 'manual' | 'fallback';
  nearbyPlaces: NearbyPlaceItem[];
  updatedAt: number;
}

export interface WeatherSnapshot {
  tempC: number;
  conditionText: string;
  isRainy: boolean;
  isCold: boolean;
  isDay: boolean;
  source: 'gps' | 'fallback';
  fetchedAt: number;
}

export interface ScheduleItem {
  id: string;
  characterId: string;
  dateStr: string;
  startTime: string;
  durationMin: number;
  title: string;
  location?: string;
  monologue?: string;
  importance?: 'normal' | 'important';
  iconKind?: 'sleep' | 'work' | 'meal' | 'leisure' | 'study';
  source?: 'ai' | 'manual';
}

export interface FixedRoutineItem {
  id: string;
  characterId: string;
  title: string;
  startTime: string;
  endTime: string;
  kind: 'sleep' | 'activity';
}

export interface UserScheduleItem {
  id: string;
  dateStr: string;
  startTime: string;
  endTime: string;
  location: string;
  title: string;
  createdAt: number;
}

export interface HeartVoiceState {
  text: string;
  updatedAt: number;
  characterId: string;
}

export type ShopNavTab = 'mall' | 'orders' | 'my_shop' | 'mine' | 'cart';

export interface BuyerProfile {
  nickname: string;
  avatar: string;
  bio: string;
}

export interface BuyerOrderExtra {
  stage: 'to_ship' | 'shipped' | 'to_pickup' | 'received';
  paid: boolean;
  paymentMethod: '刷卡支付' | '货到付款' | '亲属卡';
  shippedAt?: number;
  receivedAt?: number;
  receiptNo?: string;
}

export interface BuyerReview {
  id: string;
  orderId: string;
  productName: string;
  stars: number;
  ratingLabel: '好评' | '中评' | '差评';
  comment: string;
  createdAt: number;
  sellerAlias: string;
  sellerReply: string;
}

export interface SellerProduct {
  id: string;
  title: string;
  price: number;
  stock: number;
  specs: string;
  description: string;
  imageData: string;
  buyerCount: number;
  favoriteCount: number;
  viewCount: number;
  createdAt: number;
}

export interface SellerOrder {
  id: string;
  productId: string;
  productTitle: string;
  price: number;
  qty: number;
  total: number;
  buyerName: string;
  paymentMethod: 'card' | 'cod';
  paid: boolean;
  status: 'to_ship' | 'shipped' | 'received';
  recipientName: string;
  recipientPhone: string;
  createdAt: number;
  shippedAt?: number;
  deliverAt?: number;
  receivedAt?: number;
  receiptSent?: boolean;
  receiptNo?: string;
}

export interface ChatReceiptCard {
  receiptNo: string;
  shopName: string;
  productTitle: string;
  qty: number;
  total: number;
  paymentMethod: 'card' | 'cod';
  recipientName: string;
  recipientPhone: string;
  issuedAt: number;
}

export interface SellerInquiry {
  id: string;
  productId: string;
  productTitle: string;
  buyerAlias: string;
  messages: Array<{
    sender: 'buyer' | 'seller';
    text: string;
    at: number;
    receipt?: ChatReceiptCard;
  }>;
  unread: boolean;
  createdAt: number;
}

export interface SellerReview {
  id: string;
  productId: string;
  productTitle: string;
  buyerAlias: string;
  stars: number;
  comment: string;
  createdAt: number;
}

export interface MyShopState {
  shopName: string;
  shopAvatar: string;
  products: SellerProduct[];
  orders: SellerOrder[];
  inquiries: SellerInquiry[];
  reviews: SellerReview[];
}

export interface AppState {
  stateSavedAt?: number;
  activeCharacterId: string;
  hasRolledInitialOpening?: boolean;
  lastView?: 'lock' | 'home' | PhoneAppId;
  lockedApps?: Partial<Record<PhoneAppId, AppLockInfo>>;
  loadMsgSeenAt?: number;
  lockEscalation?: {
    stage: 0 | 1 | 2 | 3;
    startedAt: number;
    lastWarnAt: number;
    targetCharMsgId?: string;
  };
  familyCard?: FamilyCardInfo;
  bankService?: BankServiceState;
  sentCheckinPhotoKeys?: string[];
  weatherCache?: WeatherSnapshot;
  gpsLocation?: UserLocationSnapshot;
  loadPhoneUnlocked?: boolean;
  loadPhoneOfferedAt?: number;
  schedules?: ScheduleItem[];
  userSchedules?: UserScheduleItem[];
  fixedRoutines?: FixedRoutineItem[];
  currentHeartVoice?: HeartVoiceState;
  usedMomentPhotoKeys?: string[];
  walletBalance: number;
  walletName: string;
  walletCardNumber: string;
  walletCardMasked: boolean;
  walletTransactions: WalletTransaction[];
  shopCart: Array<{ productId: string; quantity: number }>;
  shopOrders: ShopOrder[];
  shopAddresses: ShopAddress[];
  myShopState?: MyShopState;
  buyerProfile?: BuyerProfile;
  buyerOrderExtras?: Record<string, BuyerOrderExtra>;
  buyerReviews?: BuyerReview[];
  shopLastTab?: ShopNavTab;
  browserHistory: BrowserHistoryItem[];
  forumProfile: ForumProfile;
  forumPosts: ForumPost[];
  companionMode: CompanionMode;
  companionOutfit: CompanionOutfit;
  companionDecor?: CompanionDecor;
  companionDefaultEmotion: LoadEmotion;
  companionRoamHidden?: boolean;
  companionRoamPos?: { x: number; y: number };
  companionMessages: ChatMessage[];
  customStickers?: CustomStickerItem[];
  characters: CharacterCard[];
  userPersona: UserPersona;
  worldbook: WorldbookEntry[];
  memories: MemoryItem[];
  messages: ChatMessage[];
  diaries: DiaryEntry[];
  wishes?: WishItem[];
  moments?: MomentsPost[];
  momentsCoverImage?: string;
  lastAutoMomentAt?: number;
  musicTracks?: MusicTrackItem[];
  activeTrackId?: string;
  isPlayingMusic?: boolean;
  userRemarksByChar?: Record<string, string>;
  engine: EngineConfig;
  settings: PhoneSettings;
}
