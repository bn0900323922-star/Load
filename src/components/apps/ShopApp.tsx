import React, { useMemo, useState } from 'react';
import {
  Search,
  ShoppingBag,
  ShoppingCart,
  MapPin,
  User,
  Check,
  Gift,
  HandCoins,
  Plus,
  Trash2,
  Shuffle,
  X,
  PackageCheck,
  Store,
  Pencil,
} from 'lucide-react';
import {
  FICTIONAL_DISTRICT_POOL,
  SHOP_CATEGORIES,
  SHOP_CATALOG,
  ShopCategory,
  ShopProduct,
} from '../../data/shopCatalog';
import {
  BuyerOrderExtra,
  BuyerProfile,
  BuyerReview,
  CharacterCard,
  FamilyCardInfo,
  MyShopState,
  ShopAddress,
  ShopNavTab,
  ShopOrder,
  UserPersona,
} from '../../types';
import { AppHeader } from '../AppHeader';
import { AddressMapImage, ProductPhoto } from './ShopVisuals';
import { PaymentTicketModal } from './ChatInteractiveModals';
import {
  BuyerProfileView,
  MyShopView,
  loadMyShopState,
  saveMyShopState,
} from './ShopMarketplaceViews';

interface ShopAppProps {
  timeText: string;
  activeCharacter: CharacterCard;
  walletBalance: number;
  familyCard?: FamilyCardInfo;
  userPersona?: UserPersona;
  cart: Array<{ productId: string; quantity: number }>;
  orders: ShopOrder[];
  addresses: ShopAddress[];
  pendingProductJump?: { query: string; seq: number } | null;
  navTab?: ShopNavTab;
  onChangeNavTab?: (next: ShopNavTab) => void;
  myShopState?: MyShopState;
  onUpdateMyShopState?: (updater: (prev: MyShopState) => MyShopState) => void;
  buyerProfile?: BuyerProfile;
  onUpdateBuyerProfile?: (next: BuyerProfile) => void;
  buyerOrderExtras?: Record<string, BuyerOrderExtra>;
  onUpdateBuyerOrderExtras?: (
    updater: (prev: Record<string, BuyerOrderExtra>) => Record<string, BuyerOrderExtra>
  ) => void;
  buyerReviews?: BuyerReview[];
  onUpdateBuyerReviews?: (next: BuyerReview[]) => void;
  onBack: () => void;
  onUpdateCart: (next: Array<{ productId: string; quantity: number }>) => void;
  onUpdateAddresses: (next: ShopAddress[]) => void;
  onSelfPurchase: (
    items: Array<{ product: ShopProduct; qty: number }>,
    address: ShopAddress,
    usedFamilyCard?: boolean
  ) => void;
  onGiftToCharacter: (
    product: ShopProduct,
    address: ShopAddress,
    usedFamilyCard?: boolean
  ) => void;
  onRequestProxyPay: (product: ShopProduct, address: ShopAddress) => void;
  onSellerIncome?: (amount: number, title: string, subtitle: string) => void;
  onTopUpBalance?: () => void;
  onGoToChat: () => void;
}

export const ShopApp: React.FC<ShopAppProps> = ({
  timeText,
  activeCharacter,
  walletBalance,
  familyCard,
  cart,
  orders,
  addresses,
  pendingProductJump,
  navTab: controlledNavTab,
  onChangeNavTab,
  myShopState: controlledShopState,
  onUpdateMyShopState,
  buyerProfile,
  onUpdateBuyerProfile,
  buyerOrderExtras,
  onUpdateBuyerOrderExtras,
  buyerReviews,
  onUpdateBuyerReviews,
  onBack,
  onUpdateCart,
  onUpdateAddresses,
  onSelfPurchase,
  onGiftToCharacter,
  onRequestProxyPay,
  onSellerIncome,
  onGoToChat,
}) => {
  const [localNavTab, setLocalNavTab] = useState<ShopNavTab>('mall');
  const navTab = controlledNavTab || localNavTab;
  const setNavTab = (next: ShopNavTab) => {
    if (onChangeNavTab) {
      onChangeNavTab(next);
    } else {
      setLocalNavTab(next);
    }
  };
  const [localShopState, setLocalShopState] = useState<MyShopState>(() => loadMyShopState());
  const shopState = controlledShopState || localShopState;
  const [category, setCategory] = useState<'全部' | ShopCategory>('全部');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'latest' | 'hot'>('latest');
  const [visibleLimit, setVisibleLimit] = useState(40);
  const [selectedProduct, setSelectedProduct] = useState<ShopProduct | null>(null);
  const [selectedAddressId, setSelectedAddressId] = useState(addresses[0]?.id || '');
  const [paySheetMode, setPaySheetMode] = useState<
    null | { kind: 'self_single' | 'gift' | 'cart'; product?: ShopProduct }
  >(null);
  const [deductToast, setDeductToast] = useState('');
  const [cardSwipeAnim, setCardSwipeAnim] = useState<null | {
    amount: number;
    cardLabel: string;
    itemTitle: string;
    phase: 'swiping' | 'done';
  }>(null);
  const swipeTimerRef = React.useRef<number | null>(null);
  const swipeDoneTimerRef = React.useRef<number | null>(null);
  const [editingAddress, setEditingAddress] = useState(false);
  const [editingTargetId, setEditingTargetId] = useState<string | null>(null);
  const [newRecipient, setNewRecipient] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newDistrict, setNewDistrict] = useState(FICTIONAL_DISTRICT_POOL[0]);
  const [newStreet, setNewStreet] = useState('');

  React.useEffect(() => {
    return () => {
      if (swipeTimerRef.current) window.clearTimeout(swipeTimerRef.current);
      if (swipeDoneTimerRef.current) window.clearTimeout(swipeDoneTimerRef.current);
    };
  }, []);

  const handleUpdateShopState = (updater: (prev: MyShopState) => MyShopState) => {
    if (onUpdateMyShopState) {
      onUpdateMyShopState(updater);
      return;
    }
    setLocalShopState((prev) => {
      const next = updater(prev);
      saveMyShopState(next);
      return next;
    });
  };

  const unreadShopBadge = useMemo(() => {
    const unreadInq = shopState.inquiries.filter((i) => i.unread).length;
    const pendingShip = shopState.orders.filter((o) => o.status === 'to_ship').length;
    return unreadInq + pendingShip;
  }, [shopState.inquiries, shopState.orders]);

  const currentAddress =
    addresses.find((a) => a.id === selectedAddressId) ||
    addresses.find((a) => a.id === 'addr_gps_sync') ||
    addresses[0];

  const lastHandledJumpSeqRef = React.useRef(0);

  React.useEffect(() => {
    const gpsAddr = addresses.find((a) => a.id === 'addr_gps_sync');
    if (gpsAddr && (!selectedAddressId || selectedAddressId === 'addr_default_1')) {
      setSelectedAddressId(gpsAddr.id);
    }
  }, [addresses, selectedAddressId]);

  React.useEffect(() => {
    if (!pendingProductJump || pendingProductJump.seq <= lastHandledJumpSeqRef.current) return;
    lastHandledJumpSeqRef.current = pendingProductJump.seq;

    const rawQ = String(pendingProductJump.query || '').trim().toLowerCase();
    setNavTab('mall');
    setPaySheetMode(null);
    if (!rawQ) return;

    const tokens = rawQ
      .replace(/(我想吃|想吃|想要|想喝|买|带我去|帮我挑|看看|一个|一份|随机)/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    const searchTerm = tokens[0] || rawQ;

    const matches = SHOP_CATALOG.filter((p) => {
      const hay = `${p.name} ${p.category} ${p.description} ${p.tagLabel || ''}`.toLowerCase();
      if (hay.includes(searchTerm)) return true;
      if (searchTerm.includes('甜点') || searchTerm.includes('甜品')) {
        return hay.includes('蛋糕') || hay.includes('甜点');
      }
      if (searchTerm.includes('喝') || searchTerm.includes('水') || searchTerm.includes('饮')) {
        return hay.includes('咖啡') || hay.includes('苏打') || hay.includes('茶') || hay.includes('保温杯');
      }
      if (searchTerm.includes('饿') || searchTerm.includes('夜宵') || searchTerm.includes('饭')) {
        return p.category === '零食夜宵';
      }
      return false;
    });

    const pool = matches.length > 0 ? matches : SHOP_CATALOG;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    if (picked) {
      setCategory(picked.category);
      setQuery('');
      setSelectedProduct(picked);
      setDeductToast(`Load 穿梭为你挑了「${picked.name}」`);
      window.setTimeout(() => setDeductToast(''), 3200);
    }
  }, [pendingProductJump]);

  const featuredProducts = useMemo(
    () => SHOP_CATALOG.filter((p) => p.featured).slice(0, 10),
    []
  );
  const hotProducts = useMemo(
    () => SHOP_CATALOG.filter((p) => p.hot).slice(0, 10),
    []
  );

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const excludeSpotlightIds =
      category === '全部' && !q
        ? new Set([
            ...featuredProducts.map((p) => p.id),
            ...hotProducts.map((p) => p.id),
          ])
        : null;

    const list = SHOP_CATALOG.filter((p) => {
      if (excludeSpotlightIds && excludeSpotlightIds.has(p.id)) return false;
      if (category !== '全部' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.shopName.toLowerCase().includes(q)
      );
    });
    if (sortBy === 'hot') {
      return [...list].sort((a, b) => b.soldCount - a.soldCount);
    }
    return list;
  }, [category, query, sortBy, featuredProducts, hotProducts]);

  const cartItems = useMemo(
    () =>
      cart
        .map((c) => ({
          qty: c.quantity,
          product: SHOP_CATALOG.find((p) => p.id === c.productId),
        }))
        .filter((x): x is { qty: number; product: ShopProduct } => Boolean(x.product)),
    [cart]
  );

  const cartTotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.product.price * item.qty, 0),
    [cartItems]
  );

  const cartTotalCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const showToast = (msg: string) => {
    setDeductToast(msg);
    setTimeout(() => setDeductToast(''), 3200);
  };

  const addToCart = (productId: string) => {
    const existing = cart.find((c) => c.productId === productId);
    if (existing) {
      onUpdateCart(
        cart.map((c) => (c.productId === productId ? { ...c, quantity: c.quantity + 1 } : c))
      );
    } else {
      onUpdateCart([...cart, { productId, quantity: 1 }]);
    }
    showToast('已加入购物车');
  };

  const handleRandomDistrict = () => {
    const idx = Math.floor(Math.random() * FICTIONAL_DISTRICT_POOL.length);
    setNewDistrict(FICTIONAL_DISTRICT_POOL[idx]);
  };

  const handleOpenNewAddress = () => {
    setEditingTargetId(null);
    setNewRecipient('');
    setNewPhone('');
    setNewDistrict(FICTIONAL_DISTRICT_POOL[0]);
    setNewStreet('');
    setEditingAddress(true);
  };

  const handleStartEditAddress = (addr: ShopAddress) => {
    setEditingTargetId(addr.id);
    setNewRecipient(addr.recipient);
    setNewPhone(addr.phone);
    setNewDistrict(addr.districtName);
    setNewStreet(addr.streetDetail);
    setEditingAddress(true);
  };

  const handleSaveNewAddress = () => {
    if (!newRecipient.trim() || !newStreet.trim()) return;
    if (editingTargetId) {
      const updated = addresses.map((a) =>
        a.id === editingTargetId
          ? {
              ...a,
              recipient: newRecipient.trim(),
              phone: newPhone.trim() || a.phone,
              districtName: newDistrict.trim() || a.districtName,
              streetDetail: newStreet.trim(),
            }
          : a
      );
      onUpdateAddresses(updated);
      setSelectedAddressId(editingTargetId);
      setEditingTargetId(null);
      setEditingAddress(false);
      setNewRecipient('');
      setNewPhone('');
      setNewStreet('');
      showToast('收货地址已修改');
      return;
    }

    const addr: ShopAddress = {
      id: `addr_${Date.now()}`,
      recipient: newRecipient.trim(),
      phone: newPhone.trim() || '139****' + String(Math.floor(1000 + Math.random() * 9000)),
      districtName: newDistrict.trim() || FICTIONAL_DISTRICT_POOL[0],
      streetDetail: newStreet.trim(),
      mapSeed: Math.floor(Math.random() * 900) + 100,
    };
    onUpdateAddresses([addr, ...addresses]);
    setSelectedAddressId(addr.id);
    setEditingTargetId(null);
    setEditingAddress(false);
    setNewRecipient('');
    setNewPhone('');
    setNewStreet('');
    showToast('已保存新收货地址');
  };

  const handleDeleteAddress = (addrId: string) => {
    if (addresses.length <= 1) {
      showToast('至少保留一个默认收货地址');
      return;
    }
    const next = addresses.filter((a) => a.id !== addrId);
    onUpdateAddresses(next);
    if (selectedAddressId === addrId && next[0]) {
      setSelectedAddressId(next[0].id);
    }
    if (editingTargetId === addrId) {
      setEditingAddress(false);
      setEditingTargetId(null);
    }
    showToast('已删除该收货地址');
  };

  const handleTopBack = () => {
    if (paySheetMode) {
      setPaySheetMode(null);
      return;
    }
    if (selectedProduct) {
      setSelectedProduct(null);
      return;
    }
    if (editingAddress) {
      setEditingAddress(false);
      setEditingTargetId(null);
      return;
    }
    if (navTab !== 'mall') {
      setNavTab('mall');
      return;
    }
    onBack();
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden relative">
      <AppHeader
        timeText={timeText}
        title={
          navTab === 'cart'
            ? '购物车'
            : navTab === 'orders'
            ? '地址与订单'
            : navTab === 'my_shop'
            ? '我的小铺'
            : navTab === 'mine'
            ? '买家主页'
            : '商城'
        }
        backLabel="返回"
        onBack={handleTopBack}
        rightSlot={
          <button
            type="button"
            aria-label={`打开购物车，当前 ${cartTotalCount} 件商品`}
            onClick={() => setNavTab('cart')}
            className={`relative min-w-[44px] min-h-[44px] px-2 flex items-center justify-center rounded-xl transition-colors ${
              navTab === 'cart'
                ? 'bg-rose-50 text-rose-600'
                : 'text-zinc-700 hover:bg-zinc-100'
            }`}
          >
            <ShoppingCart className="w-5 h-5" />
            {cartTotalCount > 0 && (
              <span className="absolute top-1.5 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold tabular-nums flex items-center justify-center leading-none">
                {cartTotalCount > 99 ? '99+' : cartTotalCount}
              </span>
            )}
          </button>
        }
      />

      {deductToast && (
        <div className="mx-3 mt-2 px-3.5 py-2.5 rounded-xl bg-zinc-900 text-white text-xs font-bold flex items-center justify-between gap-2 shadow-md z-30 shrink-0">
          <span className="flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            {deductToast}
          </span>
          <button
            type="button"
            onClick={() => setDeductToast('')}
            className="text-white/70 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {navTab === 'mall' && (
        <>
          {/* Category Tabs */}
          <div className="bg-white border-b border-zinc-200 px-3 pt-2 pb-1.5 overflow-x-auto flex items-center gap-4 shrink-0">
            {SHOP_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategory(cat);
                  setVisibleLimit(40);
                }}
                className={`pb-1.5 text-xs font-bold whitespace-nowrap border-b-2 transition-colors shrink-0 ${
                  category === cat
                    ? 'text-zinc-900 border-zinc-900'
                    : 'text-zinc-400 border-transparent hover:text-zinc-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="bg-white px-3 py-2 border-b border-zinc-100 shrink-0">
            <div className="flex items-center gap-2 bg-zinc-100 border border-zinc-200 rounded-xl px-3 py-1.5">
              <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜点想买的东西…"
                className="flex-1 bg-transparent text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4 phone-scroll pb-4 bg-[#F7F8FA]">
            {category === '全部' && !query.trim() && (
              <>
                <section className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <h2 className="text-sm font-extrabold text-zinc-900">官方精选</h2>
                    <span className="text-[11px] text-zinc-400">日常好物</span>
                  </div>
                  <div className="flex gap-2.5 overflow-x-auto pb-1">
                    {featuredProducts.map((p) => (
                      <button
                        key={`feat_${p.id}`}
                        type="button"
                        onClick={() => setSelectedProduct(p)}
                        className="group w-[132px] shrink-0 bg-white rounded-2xl border border-zinc-200 overflow-hidden text-left shadow-xs"
                      >
                        <ProductPhoto
                          imageUrl={p.imageUrl}
                          alt={p.name}
                          productId={p.id}
                          shape={p.shape}
                          tagLabel={p.tagLabel}
                          accentColor={p.accentColor}
                          bgTint={p.bgTint}
                          className="w-full aspect-square"
                        />
                        <div className="p-2.5 space-y-1">
                          <div className="text-xs font-bold text-zinc-900 truncate">
                            {p.name}
                          </div>
                          <div className="text-[10px] text-zinc-400 tabular-nums">
                            已售 {p.soldCount}
                          </div>
                          <div className="text-xs font-extrabold text-zinc-900 tabular-nums">
                            ¥{p.price.toFixed(2)}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>

                <section className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <h2 className="text-sm font-extrabold text-zinc-900">热门好物</h2>
                    <span className="text-[11px] text-zinc-400">支持代付 / 送礼</span>
                  </div>
                  <div className="flex gap-2.5 overflow-x-auto pb-1">
                    {hotProducts.map((p) => (
                      <button
                        key={`hot_${p.id}`}
                        type="button"
                        onClick={() => setSelectedProduct(p)}
                        className="group w-[132px] shrink-0 bg-white rounded-2xl border border-zinc-200 overflow-hidden text-left shadow-xs"
                      >
                        <ProductPhoto
                          imageUrl={p.imageUrl}
                          alt={p.name}
                          productId={p.id}
                          shape={p.shape}
                          tagLabel={p.tagLabel}
                          accentColor={p.accentColor}
                          bgTint={p.bgTint}
                          className="w-full aspect-square"
                        />
                        <div className="p-2.5 space-y-1">
                          <div className="text-xs font-bold text-zinc-900 truncate">
                            {p.name}
                          </div>
                          <div className="text-[10px] text-zinc-400 truncate">{p.shopName}</div>
                          <div className="text-xs font-extrabold text-zinc-900 tabular-nums">
                            ¥{p.price.toFixed(2)}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}

            <section className="space-y-2.5">
              <div className="flex items-center justify-between px-0.5">
                <h2 className="text-sm font-extrabold text-zinc-900">
                  {category === '全部' ? '全部商品' : category} ({filteredProducts.length})
                </h2>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSortBy('latest')}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                      sortBy === 'latest'
                        ? 'bg-zinc-900 text-white'
                        : 'text-zinc-500 hover:text-zinc-800'
                    }`}
                  >
                    最新
                  </button>
                  <button
                    type="button"
                    onClick={() => setSortBy('hot')}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                      sortBy === 'hot'
                        ? 'bg-zinc-900 text-white'
                        : 'text-zinc-500 hover:text-zinc-800'
                    }`}
                  >
                    最热
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {filteredProducts.slice(0, visibleLimit).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProduct(p)}
                    className="group bg-white rounded-2xl border border-zinc-200 overflow-hidden text-left shadow-xs hover:border-zinc-400 transition-colors flex flex-col"
                  >
                    <ProductPhoto
                      imageUrl={p.imageUrl}
                      alt={p.name}
                      productId={p.id}
                      shape={p.shape}
                      tagLabel={p.tagLabel}
                      accentColor={p.accentColor}
                      bgTint={p.bgTint}
                      className="w-full aspect-square"
                    />
                    <div className="p-2.5 flex-1 flex flex-col justify-between gap-1.5">
                      <div>
                        <div className="text-xs font-bold text-zinc-900 line-clamp-2 leading-snug">
                          {p.name}
                        </div>
                        <div className="text-[10px] text-zinc-400 mt-1 truncate">
                          {p.category} · {p.shopName}
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-0.5">
                        <span className="text-sm font-extrabold text-zinc-900 tabular-nums">
                          ¥{p.price.toFixed(2)}
                        </span>
                        <span className="text-[10px] text-zinc-400 tabular-nums">
                          售{p.soldCount}
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              {visibleLimit < filteredProducts.length && (
                <button
                  type="button"
                  onClick={() => setVisibleLimit((prev) => prev + 60)}
                  className="w-full h-10 rounded-xl bg-white border border-zinc-200 text-xs font-bold text-zinc-700 hover:bg-zinc-50"
                >
                  加载更多商品（剩余 {filteredProducts.length - visibleLimit} 件）
                </button>
              )}
            </section>
          </div>
        </>
      )}

      {navTab === 'orders' && (
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 phone-scroll bg-[#F7F8FA]">
          <div className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2.5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-zinc-500" />
                收货地址与虚拟地图 ({addresses.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  if (editingAddress) {
                    setEditingAddress(false);
                    setEditingTargetId(null);
                  } else {
                    handleOpenNewAddress();
                  }
                }}
                className="text-xs font-bold text-zinc-700 underline underline-offset-2"
              >
                {editingAddress ? '取消' : '新增地址'}
              </button>
            </div>

            {editingAddress && (
              <div className="p-3 bg-zinc-50 border border-zinc-200 rounded-xl space-y-2">
                <div className="text-[11px] font-bold text-zinc-600">
                  {editingTargetId ? '修改收货地址' : '新增收货地址'}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    value={newRecipient}
                    onChange={(e) => setNewRecipient(e.target.value)}
                    placeholder="收件人称呼（如：我 / Load）"
                    className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg text-zinc-900 placeholder:text-zinc-400"
                  />
                  <input
                    type="text"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="联系电话（选填）"
                    className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg text-zinc-900 placeholder:text-zinc-400"
                  />
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newDistrict}
                    onChange={(e) => setNewDistrict(e.target.value)}
                    placeholder="城市/片区/路名"
                    className="flex-1 px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg text-zinc-900"
                  />
                  <button
                    type="button"
                    onClick={handleRandomDistrict}
                    className="px-2.5 rounded-lg bg-white border border-zinc-300 text-xs text-zinc-700 flex items-center gap-1 shrink-0 hover:bg-zinc-100"
                  >
                    <Shuffle className="w-3 h-3" />
                    随机
                  </button>
                </div>
                <input
                  type="text"
                  value={newStreet}
                  onChange={(e) => setNewStreet(e.target.value)}
                  placeholder="详细街道与门牌号（如：7栋 302室）"
                  className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-lg text-zinc-900 placeholder:text-zinc-400"
                />
                <button
                  type="button"
                  onClick={handleSaveNewAddress}
                  className="w-full h-9 rounded-lg bg-zinc-900 text-white text-xs font-extrabold"
                >
                  {editingTargetId ? '保存修改' : '保存地址与地图坐标'}
                </button>
              </div>
            )}

            {addresses.map((addr) => (
              <div
                key={addr.id}
                onClick={() => setSelectedAddressId(addr.id)}
                className={`p-3 rounded-xl border space-y-2 cursor-pointer transition-colors ${
                  currentAddress?.id === addr.id
                    ? 'border-zinc-900 bg-zinc-50'
                    : 'border-zinc-200 bg-white'
                }`}
              >
                <AddressMapImage districtName={addr.districtName} seed={addr.mapSeed} />
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-bold text-zinc-900 flex items-center gap-1.5 min-w-0 truncate">
                    <span className="truncate">
                      {addr.recipient} · {addr.phone}
                    </span>
                    {addr.id === 'addr_gps_sync' && (
                      <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-600 border border-sky-200 text-[10px] font-bold shrink-0">
                        定位同步
                      </span>
                    )}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    {currentAddress?.id === addr.id && (
                      <span className="text-[11px] font-bold text-emerald-600">当前使用</span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStartEditAddress(addr);
                      }}
                      className="px-2 py-0.5 rounded-md bg-zinc-100 hover:bg-zinc-200 text-[10.5px] font-bold text-zinc-700 inline-flex items-center gap-1"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>修改</span>
                    </button>
                    {addresses.length > 1 && addr.id !== 'addr_gps_sync' && (
                      <button
                        type="button"
                        aria-label="删除地址"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteAddress(addr.id);
                        }}
                        className="p-1 text-zinc-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-[11px] text-zinc-500">
                  {addr.districtName} {addr.streetDetail}
                </p>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold text-zinc-500 px-1">
              虚拟订单记录 ({orders.length})
            </h3>
            {orders.length === 0 ? (
              <div className="bg-white border border-zinc-200 rounded-2xl p-6 text-center text-xs text-zinc-400">
                暂无下单记录，去商城挑点东西吧
              </div>
            ) : (
              orders.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2 shadow-xs"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-zinc-900 flex items-center gap-1">
                      <PackageCheck className="w-3.5 h-3.5 text-emerald-500" />
                      {ord.mode === 'char_gift_to_user'
                        ? `${activeCharacter.name} 从商城买给你的礼物`
                        : ord.mode === 'gift_for_char'
                        ? `送给 ${activeCharacter.name}`
                        : ord.mode === 'char_pay'
                        ? `请 ${activeCharacter.name} 代付`
                        : '自购虚拟商品'}
                    </span>
                    <span className="text-[11px] text-zinc-500">
                      {ord.status === 'paid_by_char'
                        ? `${activeCharacter.name} 已代付`
                        : ord.status === 'waiting_char_pay'
                        ? '待对方回复确认'
                        : '已扣款 · 备货中'}
                    </span>
                  </div>
                  <div className="text-xs text-zinc-900 font-bold">
                    {ord.productName} × {ord.quantity}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span className="truncate max-w-[200px]">
                      发货至：{ord.address.districtName}
                    </span>
                    <span className="font-extrabold text-zinc-900 tabular-nums">
                      ¥{(ord.price * ord.quantity).toFixed(2)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {navTab === 'cart' && (
        <div className="flex-1 flex flex-col overflow-hidden bg-[#F7F8FA]">
          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5 phone-scroll">
            {cartItems.length === 0 ? (
              <div className="bg-white border border-zinc-200 rounded-2xl p-8 text-center text-xs text-zinc-400">
                购物车还是空的，去商城逛逛吧
              </div>
            ) : (
              cartItems.map(({ product, qty }) => (
                <div
                  key={product.id}
                  className="bg-white border border-zinc-200 rounded-2xl p-3 flex items-center gap-3 shadow-xs"
                >
                  <ProductPhoto
                    imageUrl={product.imageUrl}
                    alt={product.name}
                    productId={product.id}
                    shape={product.shape}
                    tagLabel={product.tagLabel}
                    accentColor={product.accentColor}
                    bgTint={product.bgTint}
                    className="w-16 h-16 rounded-xl shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-zinc-900 truncate">
                      {product.name}
                    </div>
                    <div className="text-xs font-extrabold text-zinc-600 tabular-nums mt-1">
                      ¥{product.price.toFixed(2)} × {qty}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="移出购物车"
                    onClick={() =>
                      onUpdateCart(cart.filter((c) => c.productId !== product.id))
                    }
                    className="p-2 text-zinc-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          {cartItems.length > 0 && (
            <div className="bg-white border-t border-zinc-200 p-3 flex items-center justify-between gap-3 shrink-0">
              <div>
                <div className="text-[11px] text-zinc-400">虚拟合计</div>
                <div className="text-base font-extrabold text-zinc-900 tabular-nums">
                  ¥{cartTotal.toFixed(2)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPaySheetMode({ kind: 'cart' })}
                className="h-10 px-5 rounded-full bg-zinc-900 text-white text-xs font-extrabold"
              >
                去付款 ({cartItems.length})
              </button>
            </div>
          )}
        </div>
      )}

      {navTab === 'my_shop' && (
        <MyShopView
          shopState={shopState}
          onUpdateShopState={handleUpdateShopState}
          onSellerIncome={(amount, title, subtitle) => {
            onSellerIncome?.(amount, title, subtitle);
          }}
          onShowToast={showToast}
        />
      )}

      {navTab === 'mine' && (
        <BuyerProfileView
          orders={orders}
          sellerOrders={shopState.orders}
          profile={buyerProfile}
          orderExtras={buyerOrderExtras}
          reviews={buyerReviews}
          onUpdateProfile={onUpdateBuyerProfile}
          onUpdateOrderExtras={onUpdateBuyerOrderExtras}
          onUpdateReviews={onUpdateBuyerReviews}
          onGoToMyShop={() => setNavTab('my_shop')}
          onGoToChat={onGoToChat}
          onShowToast={showToast}
        />
      )}

      {/* Bottom Tab Bar (底栏购物车替换为「我的小铺」，「我的」改为「买家主页」) */}
      <div className="bg-white border-t border-zinc-200 grid grid-cols-4 h-14 shrink-0">
        {[
          { id: 'mall' as const, label: '商城', icon: <ShoppingBag className="w-4 h-4" />, badge: 0 },
          { id: 'orders' as const, label: '地址与单', icon: <MapPin className="w-4 h-4" />, badge: 0 },
          {
            id: 'my_shop' as const,
            label: '我的小铺',
            icon: <Store className="w-4 h-4" />,
            badge: unreadShopBadge,
          },
          { id: 'mine' as const, label: '买家主页', icon: <User className="w-4 h-4" />, badge: 0 },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setNavTab(tab.id)}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors ${
              navTab === tab.id ? 'text-zinc-900' : 'text-zinc-400 hover:text-zinc-700'
            }`}
          >
            <span className="relative">
              {tab.icon}
              {tab.badge > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center leading-none">
                  {tab.badge > 9 ? '9+' : tab.badge}
                </span>
              )}
            </span>
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Product Detail Bottom Sheet */}
      {selectedProduct && currentAddress && (
        <div
          className="absolute inset-0 z-30 bg-black/45 backdrop-blur-xs flex items-end justify-center"
          onClick={() => setSelectedProduct(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[88%] bg-white border-t border-zinc-200 rounded-t-[28px] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="overflow-y-auto p-4 space-y-3.5 phone-scroll">
              <div className="relative rounded-2xl overflow-hidden border border-zinc-200">
                <ProductPhoto
                  imageUrl={selectedProduct.imageUrl}
                  alt={selectedProduct.name}
                  productId={selectedProduct.id}
                  shape={selectedProduct.shape}
                  tagLabel={selectedProduct.tagLabel}
                  accentColor={selectedProduct.accentColor}
                  bgTint={selectedProduct.bgTint}
                  className="w-full aspect-square"
                />
                <button
                  type="button"
                  onClick={() => setSelectedProduct(null)}
                  className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/55 text-white flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xl font-extrabold text-zinc-900 tabular-nums">
                      ¥{selectedProduct.price.toFixed(2)}
                    </span>
                    <span className="text-[11px] font-bold text-zinc-400">
                      明码标价 · 虚拟免运费
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-400">
                    已售 {selectedProduct.soldCount}
                  </span>
                </div>
                <div className="text-[11px] text-zinc-500 mt-1">
                  {selectedProduct.category} · {selectedProduct.shopName}
                </div>
                <h3 className="text-base font-extrabold text-zinc-900 mt-1">
                  {selectedProduct.name}
                </h3>
                <p className="text-xs text-zinc-600 leading-relaxed mt-1">
                  {selectedProduct.description}
                </p>
              </div>

              <div className="bg-zinc-50 border border-zinc-200 rounded-2xl p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-zinc-800">发货地址（虚拟地图）</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedProduct(null);
                      setNavTab('orders');
                    }}
                    className="text-zinc-500 underline underline-offset-2"
                  >
                    切换/管理地址
                  </button>
                </div>
                <AddressMapImage
                  districtName={currentAddress.districtName}
                  seed={currentAddress.mapSeed}
                />
                <div className="text-[11px] text-zinc-500">
                  收件人：{currentAddress.recipient} · {currentAddress.districtName}{' '}
                  {currentAddress.streetDetail}
                </div>
              </div>
            </div>

            <div className="p-3 border-t border-zinc-200 bg-white space-y-2 shrink-0">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPaySheetMode({ kind: 'gift', product: selectedProduct });
                    setSelectedProduct(null);
                  }}
                  className="h-10 rounded-xl border border-zinc-300 text-zinc-800 text-xs font-bold flex items-center justify-center gap-1 hover:bg-zinc-50"
                >
                  <Gift className="w-3.5 h-3.5" />
                  <span>帮 {activeCharacter.name} 买</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRequestProxyPay(selectedProduct, currentAddress);
                    showToast(`已向 ${activeCharacter.name} 发送代付请求`);
                    setSelectedProduct(null);
                    onGoToChat();
                  }}
                  className="h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1"
                >
                  <HandCoins className="w-3.5 h-3.5" />
                  <span>请 {activeCharacter.name} 代付</span>
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => addToCart(selectedProduct.id)}
                  className="col-span-1 h-10 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 text-zinc-800 text-xs font-bold flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>加购</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaySheetMode({ kind: 'self_single', product: selectedProduct });
                    setSelectedProduct(null);
                  }}
                  className="col-span-2 h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold"
                >
                  立即购买（¥{selectedProduct.price.toFixed(2)}）
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {paySheetMode && currentAddress && (
        <PaymentTicketModal
          mode="transfer"
          recipientName={
            paySheetMode.kind === 'gift'
              ? `送给 ${activeCharacter.name} · 虚拟商城`
              : '虚拟商城订单'
          }
          balance={walletBalance}
          familyCardBound={Boolean(familyCard?.bound)}
          familyCardRemaining={
            familyCard
              ? Math.max(0, familyCard.monthlyLimit - familyCard.monthlySpent)
              : 0
          }
          familyCardOwnerName={activeCharacter.nickname || activeCharacter.name}
          initialAmount={
            paySheetMode.kind === 'cart'
              ? cartTotal
              : paySheetMode.product?.price || 0
          }
          initialNote={
            paySheetMode.kind === 'cart'
              ? `商城结算 ${cartItems.length} 件商品`
              : paySheetMode.product?.name || '商品购买'
          }
          skipAmountStep
          onClose={() => setPaySheetMode(null)}
          onConfirm={(_payload, usedFamilyCard) => {
            const snapshotMode = paySheetMode;
            const snapshotAddr = currentAddress;
            const snapshotCart = [...cartItems];
            const snapshotCartTotal = cartTotal;
            const amount =
              snapshotMode.kind === 'cart'
                ? snapshotCartTotal
                : snapshotMode.product?.price || 0;
            const itemTitle =
              snapshotMode.kind === 'cart'
                ? `购物车 ${snapshotCart.length} 件商品`
                : snapshotMode.product?.name || '商城好物';
            const cardLabel = usedFamilyCard
              ? `${activeCharacter.name} 的亲属卡`
              : '我的银行卡 / 钱包';
            const payViaLabel = usedFamilyCard
              ? `${activeCharacter.name} 的亲属卡已买单`
              : '已从钱包扣款';

            setPaySheetMode(null);
            if (swipeTimerRef.current) window.clearTimeout(swipeTimerRef.current);
            if (swipeDoneTimerRef.current) window.clearTimeout(swipeDoneTimerRef.current);

            setCardSwipeAnim({ amount, cardLabel, itemTitle, phase: 'swiping' });

            swipeTimerRef.current = window.setTimeout(() => {
              setCardSwipeAnim((prev) => (prev ? { ...prev, phase: 'done' } : null));
              if (snapshotMode.kind === 'cart') {
                onSelfPurchase(snapshotCart, snapshotAddr, usedFamilyCard);
                showToast(`${payViaLabel} ¥${snapshotCartTotal.toFixed(2)}，发往 ${snapshotAddr.districtName}`);
                onUpdateCart([]);
              } else if (snapshotMode.kind === 'self_single' && snapshotMode.product) {
                onSelfPurchase([{ product: snapshotMode.product, qty: 1 }], snapshotAddr, usedFamilyCard);
                showToast(
                  `${payViaLabel} ¥${snapshotMode.product.price.toFixed(2)}，发往 ${snapshotAddr.districtName}`
                );
              } else if (snapshotMode.kind === 'gift' && snapshotMode.product) {
                onGiftToCharacter(snapshotMode.product, snapshotAddr, usedFamilyCard);
                showToast(
                  `${payViaLabel} ¥${snapshotMode.product.price.toFixed(2)}，礼物已发到微信对话`
                );
              }
            }, 2200);

            swipeDoneTimerRef.current = window.setTimeout(() => {
              setCardSwipeAnim(null);
            }, 3000);
          }}
        />
      )}

      {/* 3-Second Card Swipe Payment Animation Overlay */}
      {cardSwipeAnim && (
        <div className="absolute inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="w-full max-w-[296px] rounded-[28px] bg-white border border-zinc-200 p-5 shadow-2xl text-center space-y-4">
            <div className="relative h-36 flex items-center justify-center overflow-hidden rounded-2xl bg-zinc-50 border border-zinc-100">
              {/* POS Reader slot line */}
              <div className="absolute inset-x-8 bottom-3 h-1.5 rounded-full bg-zinc-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ease-linear ${
                    cardSwipeAnim.phase === 'done'
                      ? 'w-full bg-emerald-500 duration-300'
                      : 'w-full bg-zinc-900 duration-[2200ms]'
                  }`}
                  style={{
                    animation:
                      cardSwipeAnim.phase === 'swiping'
                        ? 'shopCardBar 2.2s linear forwards'
                        : undefined,
                  }}
                />
              </div>
              {/* Animated Bank Card */}
              <div
                className={`w-48 h-28 rounded-2xl p-3.5 text-left text-white shadow-xl flex flex-col justify-between transition-all duration-500 ${
                  cardSwipeAnim.phase === 'done'
                    ? 'bg-emerald-600 scale-95'
                    : 'bg-zinc-900'
                }`}
                style={{
                  animation:
                    cardSwipeAnim.phase === 'swiping'
                      ? 'shopCardSwipe 2.2s ease-in-out infinite'
                      : undefined,
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="w-7 h-5 rounded-md bg-amber-300/90 border border-amber-100/60" />
                  <span className="text-[10px] font-mono tracking-widest text-white/75">
                    {cardSwipeAnim.phase === 'done' ? 'APPROVED' : 'TAP / SWIPE'}
                  </span>
                </div>
                <div>
                  <div className="text-[10px] text-white/70 truncate">{cardSwipeAnim.cardLabel}</div>
                  <div className="text-base font-extrabold tabular-nums tracking-tight">
                    ¥{cardSwipeAnim.amount.toFixed(2)}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-sm font-extrabold text-zinc-900">
                {cardSwipeAnim.phase === 'done' ? '刷卡成功 ✓' : '正在刷卡支付…'}
              </div>
              <div className="text-[11.5px] text-zinc-500 truncate px-2">
                {cardSwipeAnim.itemTitle}
              </div>
            </div>
            <style>{`
              @keyframes shopCardSwipe {
                0% { transform: translateX(-28px) rotate(-5deg); opacity: 0.85; }
                45% { transform: translateX(0px) translateY(3px) rotate(0deg); opacity: 1; }
                75% { transform: translateX(26px) rotate(4deg); opacity: 0.95; }
                100% { transform: translateX(-28px) rotate(-5deg); opacity: 0.85; }
              }
              @keyframes shopCardBar {
                0% { width: 6%; }
                100% { width: 100%; }
              }
            `}</style>
          </div>
        </div>
      )}
    </div>
  );
};
