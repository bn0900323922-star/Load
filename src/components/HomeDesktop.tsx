import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Image as ImageIcon, Lock, RotateCcw, Upload, X } from 'lucide-react';
import { AppLockInfo, CharacterCard, DesktopTheme, PhoneAppId } from '../types';
import { compressImageFile } from '../utils/imageCompress';
import { PhoneStatusBar } from './PhoneStatusBar';
import { APP_ICON_STYLE_PRESETS, HomeAppIconArt } from './HomeIcons';
import { MoodStatusBar } from './MoodStatusBar';

interface HomeDesktopProps {
  timeText: string;
  wallpaper: string;
  desktopTheme: DesktopTheme;
  gridColumns: 2 | 3;
  footerText: string;
  activeCharacter: CharacterCard;
  unreadHint?: string;
  worldbookCount: number;
  memoryCount: number;
  walletBalance: number;
  shopCount: number;
  browserCount: number;
  wishCount?: number;
  musicTrackCount?: number;
  momentsCount?: number;
  companionSubtitle?: string;
  lockedApps?: Partial<Record<PhoneAppId, AppLockInfo>>;
  customAppIcons?: Partial<Record<PhoneAppId, string>>;
  currentPage: 0 | 1;
  onChangePage: (page: 0 | 1) => void;
  gridOrder?: PhoneAppId[];
  dockOrder?: PhoneAppId[];
  onUpdateIconOrder?: (gridOrder: PhoneAppId[], dockOrder: PhoneAppId[]) => void;
  onUpdateWallpaper?: (wallpaperValue: string) => void;
  onUpdateCustomAppIcon?: (appId: PhoneAppId, iconValue: string | null) => void;
  onOpenApp: (appId: PhoneAppId) => void;
  onLock: () => void;
  moodScore?: number;
  onChangeMoodScore?: (next: number) => void;
}

const DEFAULT_GRID_ORDER: PhoneAppId[] = [
  'forum',
  'wallet',
  'chat',
  'shop',
  'location',
  'schedule',
  'game',
  'browser',
  'memory',
  'diary',
  'wish',
  'inspiration',
  'music',
];

const DEFAULT_DOCK_ORDER: PhoneAppId[] = ['locks', 'engine', 'character', 'worldbook'];
const CANONICAL_DESKTOP_APPS: PhoneAppId[] = [...DEFAULT_GRID_ORDER, ...DEFAULT_DOCK_ORDER];
const CANONICAL_DESKTOP_SET = new Set<PhoneAppId>(CANONICAL_DESKTOP_APPS);

function normalizeDesktopSlots(
  rawGrid?: PhoneAppId[],
  rawDock?: PhoneAppId[]
): { grid: PhoneAppId[]; dock: PhoneAppId[] } {
  const baseDock =
    Array.isArray(rawDock) && rawDock.length > 0 ? rawDock : DEFAULT_DOCK_ORDER;
  const dock: PhoneAppId[] = baseDock.filter(
    (id, idx, arr) =>
      id !== 'moments' && CANONICAL_DESKTOP_SET.has(id) && arr.indexOf(id) === idx
  );
  [...DEFAULT_DOCK_ORDER, ...DEFAULT_GRID_ORDER].forEach((id) => {
    if (dock.length < 4 && !dock.includes(id)) dock.push(id);
  });
  const resolvedDock = dock.slice(0, 4);
  const dockSet = new Set<PhoneAppId>(resolvedDock);

  const baseGrid =
    Array.isArray(rawGrid) && rawGrid.length >= 8 ? rawGrid : DEFAULT_GRID_ORDER;
  const resolvedGrid: PhoneAppId[] = baseGrid.filter(
    (id, idx, arr) =>
      id !== 'moments' &&
      !dockSet.has(id) &&
      CANONICAL_DESKTOP_SET.has(id) &&
      arr.indexOf(id) === idx
  );

  CANONICAL_DESKTOP_APPS.forEach((id) => {
    if (!dockSet.has(id) && !resolvedGrid.includes(id)) {
      resolvedGrid.push(id);
    }
  });

  return { grid: resolvedGrid, dock: resolvedDock };
}

export const MONOCHROME_RIBBED_WALLPAPER_STYLE: React.CSSProperties = {
  backgroundColor: '#f8f9fb',
  backgroundImage: [
    'radial-gradient(ellipse 75% 55% at 18% 18%, rgba(255,255,255,0.98) 0%, rgba(244,245,248,0.85) 55%, transparent 82%)',
    'radial-gradient(ellipse 65% 50% at 84% 78%, rgba(235,238,244,0.85) 0%, rgba(248,249,251,0.4) 60%, transparent 90%)',
    'linear-gradient(180deg, #ffffff 0%, #f4f5f7 100%)',
  ].join(', '),
};

const QUICK_LIGHT_WALLPAPERS = [
  { id: 'pure_white', label: '极简纯白', value: 'linear-gradient(180deg, #ffffff 0%, #f4f5f7 100%)' },
  { id: 'light_cream', label: '浅灰奶白', value: '/src/assets/images/theme_wallpaper_light_1796446273674.jpg' },
  { id: 'linen_daylight', label: '晨光纱帘', value: '/src/assets/images/wallpaper_desktop_1796439321258.jpg' },
  { id: 'night_kt1', label: 'Empty Box 客厅', value: '/src/assets/images/emptybox_home_kt1_1796621336561.jpg' },
];

function getDesktopBgStyle(wallpaper: string): React.CSSProperties {
  if (!wallpaper || wallpaper === 'monochrome_ribbed_dark' || wallpaper === 'pure_white') {
    return MONOCHROME_RIBBED_WALLPAPER_STYLE;
  }
  if (wallpaper.includes('gradient')) {
    return { background: wallpaper };
  }
  return {
    backgroundImage: `url(${wallpaper})`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  };
}

interface DesktopAppMeta {
  id: PhoneAppId;
  label: string;
  subtitle: string;
  badgeCount?: number;
}

export const HomeDesktop: React.FC<HomeDesktopProps> = ({
  timeText,
  wallpaper,
  desktopTheme,
  footerText,
  activeCharacter,
  unreadHint,
  worldbookCount,
  memoryCount,
  walletBalance,
  shopCount,
  browserCount,
  wishCount = 0,
  musicTrackCount = 0,
  momentsCount = 0,
  companionSubtitle,
  lockedApps,
  customAppIcons,
  currentPage,
  onChangePage,
  gridOrder,
  dockOrder,
  onUpdateIconOrder,
  onUpdateWallpaper,
  onUpdateCustomAppIcon,
  onOpenApp,
  onLock,
  moodScore = 58,
  onChangeMoodScore,
}) => {
  const activeLockCount = Object.values(lockedApps || {}).filter(
    (info) => info && info.unlockAt > Date.now()
  ).length;

  const [isReordering, setIsReordering] = useState(false);
  const [wallpaperPickerOpen, setWallpaperPickerOpen] = useState(false);
  const [editingIconAppId, setEditingIconAppId] = useState<PhoneAppId | null>(null);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const [draggingSlot, setDraggingSlot] = useState<{
    zone: 'grid' | 'dock';
    index: number;
    appId: PhoneAppId;
    x: number;
    y: number;
  } | null>(null);

  const swipeStartRef = useRef<{ x: number; y: number; active: boolean; lockedHorizontal: boolean }>({
    x: 0,
    y: 0,
    active: false,
    lockedHorizontal: false,
  });
  const longPressTimerRef = useRef<number | null>(null);
  const wallpaperPressTimerRef = useRef<number | null>(null);
  const wallpaperInputRef = useRef<HTMLInputElement | null>(null);
  const iconPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const pendingOpenAppTimerRef = useRef<{ appId: PhoneAppId; timerId: number } | null>(null);
  const suppressNextClickRef = useRef(false);
  const lastEdgeFlipAtRef = useRef(0);

  useEffect(() => {
    return () => {
      if (pendingOpenAppTimerRef.current) {
        window.clearTimeout(pendingOpenAppTimerRef.current.timerId);
        pendingOpenAppTimerRef.current = null;
      }
    };
  }, []);

  const { grid: resolvedGridOrder, dock: resolvedDockOrder } = useMemo(
    () => normalizeDesktopSlots(gridOrder, dockOrder),
    [gridOrder, dockOrder]
  );

  const appMetaMap: Record<PhoneAppId, DesktopAppMeta> = {
    forum: { id: 'forum', label: '秘密基地', subtitle: companionSubtitle || '秘密基地' },
    schedule: { id: 'schedule', label: '日程', subtitle: '今日作息' },
    game: { id: 'game', label: '小游戏', subtitle: `${activeCharacter.name} 陪玩` },
    wallet: { id: 'wallet', label: '钱包', subtitle: `¥${walletBalance.toFixed(0)}` },
    chat: {
      id: 'chat',
      label: '微信',
      subtitle: unreadHint || '即时聊天',
      badgeCount: unreadHint ? 1 : undefined,
    },
    shop: { id: 'shop', label: '商城', subtitle: `${shopCount} 款好物` },
    location: { id: 'location', label: '位置', subtitle: '附近与行踪' },
    character: { id: 'character', label: '人设卡', subtitle: activeCharacter.name },
    worldbook: { id: 'worldbook', label: '世界书', subtitle: `${worldbookCount} 词条` },
    memory: { id: 'memory', label: '记忆本', subtitle: `${memoryCount} 条记忆` },
    diary: { id: 'diary', label: '日记', subtitle: '随手记' },
    browser: { id: 'browser', label: '浏览器', subtitle: `${browserCount} 条足迹` },
    engine: { id: 'engine', label: '设定', subtitle: '参数与存档' },
    locks: {
      id: 'locks',
      label: 'APP锁',
      subtitle: activeLockCount > 0 ? `${activeLockCount} 项锁定` : '无锁定',
      badgeCount: activeLockCount > 0 ? activeLockCount : undefined,
    },
    wish: { id: 'wish', label: '许愿', subtitle: `${wishCount} 个心愿` },
    inspiration: { id: 'inspiration', label: '灵感', subtitle: '梗与文案库' },
    music: { id: 'music', label: '播放器', subtitle: `${musicTrackCount} 首曲目` },
    moments: { id: 'moments', label: '朋友圈', subtitle: momentsCount > 0 ? `${momentsCount} 条动态` : '图文日常' },
  };

  const page1Apps = resolvedGridOrder.slice(0, 12).map((id) => appMetaMap[id]).filter(Boolean);
  const page2Apps = resolvedGridOrder.slice(12).map((id) => appMetaMap[id]).filter(Boolean);
  const dockApps = resolvedDockOrder.map((id) => appMetaMap[id]).filter(Boolean);

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const clearWallpaperLongPress = () => {
    if (wallpaperPressTimerRef.current) {
      window.clearTimeout(wallpaperPressTimerRef.current);
      wallpaperPressTimerRef.current = null;
    }
  };

  const swapSlots = (
    fromZone: 'grid' | 'dock',
    fromIdx: number,
    toZone: 'grid' | 'dock',
    toIdx: number
  ) => {
    if (!onUpdateIconOrder) return;
    if (fromZone === toZone && fromIdx === toIdx) return;

    const nextGrid: PhoneAppId[] = [...resolvedGridOrder];
    const nextDock: PhoneAppId[] = [...resolvedDockOrder];

    if (fromZone === 'grid' && toZone === 'grid') {
      const a = nextGrid[fromIdx];
      const b = nextGrid[toIdx];
      if (!a || !b) return;
      nextGrid[fromIdx] = b;
      nextGrid[toIdx] = a;
    } else if (fromZone === 'dock' && toZone === 'dock') {
      const a = nextDock[fromIdx];
      const b = nextDock[toIdx];
      if (!a || !b) return;
      nextDock[fromIdx] = b;
      nextDock[toIdx] = a;
    } else if (fromZone === 'grid' && toZone === 'dock') {
      const a = nextGrid[fromIdx];
      const b = nextDock[toIdx];
      if (!a || !b) return;
      nextGrid[fromIdx] = b;
      nextDock[toIdx] = a;
    } else if (fromZone === 'dock' && toZone === 'grid') {
      const a = nextDock[fromIdx];
      const b = nextGrid[toIdx];
      if (!a || !b) return;
      nextDock[fromIdx] = b;
      nextGrid[toIdx] = a;
    }

    const normalized = normalizeDesktopSlots(nextGrid, nextDock);
    onUpdateIconOrder(normalized.grid, normalized.dock);
  };

  const handleSlotPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    zone: 'grid' | 'dock',
    index: number,
    appId: PhoneAppId
  ) => {
    clearLongPress();
    clearWallpaperLongPress();
    suppressNextClickRef.current = false;

    if (isReordering) {
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore pointer capture issues
      }
      setDraggingSlot({ zone, index, appId, x: e.clientX, y: e.clientY });
      return;
    }

    const startX = e.clientX;
    const startY = e.clientY;
    longPressTimerRef.current = window.setTimeout(() => {
      if (pendingOpenAppTimerRef.current) {
        window.clearTimeout(pendingOpenAppTimerRef.current.timerId);
        pendingOpenAppTimerRef.current = null;
      }
      suppressNextClickRef.current = true;
      setIsSwiping(false);
      setDragOffsetPx(0);
      swipeStartRef.current.active = false;
      setIsReordering(true);
      setDraggingSlot({ zone, index, appId, x: startX, y: startY });
    }, 460);
  };

  const handleSlotPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingSlot) return;
    e.stopPropagation();
    suppressNextClickRef.current = true;
    setDraggingSlot((prev) => (prev ? { ...prev, x: e.clientX, y: e.clientY } : null));

    const now = Date.now();
    if (now - lastEdgeFlipAtRef.current > 700) {
      const parentRect = e.currentTarget.closest('.phone-page-viewport')?.getBoundingClientRect();
      if (parentRect) {
        if (currentPage === 0 && e.clientX > parentRect.right - 26) {
          lastEdgeFlipAtRef.current = now;
          onChangePage(1);
        } else if (currentPage === 1 && e.clientX < parentRect.left + 26) {
          lastEdgeFlipAtRef.current = now;
          onChangePage(0);
        }
      }
    }

    const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    const targetBtn = el?.closest('[data-drop-zone]') as HTMLElement | null;
    if (targetBtn) {
      const targetZone = targetBtn.dataset.dropZone as 'grid' | 'dock';
      const targetIdx = Number(targetBtn.dataset.dropIndex);
      if (
        (targetZone === 'grid' || targetZone === 'dock') &&
        !Number.isNaN(targetIdx) &&
        (targetZone !== draggingSlot.zone || targetIdx !== draggingSlot.index)
      ) {
        swapSlots(draggingSlot.zone, draggingSlot.index, targetZone, targetIdx);
        setDraggingSlot((prev) =>
          prev ? { ...prev, zone: targetZone, index: targetIdx } : null
        );
      }
    }
  };

  const handleSlotPointerUp = () => {
    clearLongPress();
    if (draggingSlot) {
      setDraggingSlot(null);
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 90);
    }
  };

  const handleSwipeDown = (e: React.PointerEvent<HTMLDivElement>) => {
    clearWallpaperLongPress();
    if (isReordering || draggingSlot) return;

    const targetEl = e.target as HTMLElement | null;
    const pressedAppSlot = Boolean(targetEl?.closest('button[data-drop-zone]'));

    if (!pressedAppSlot && !targetEl?.closest('button')) {
      wallpaperPressTimerRef.current = window.setTimeout(() => {
        swipeStartRef.current.active = false;
        setIsSwiping(false);
        setDragOffsetPx(0);
        setWallpaperPickerOpen(true);
      }, 500);
    }

    swipeStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      active: true,
      lockedHorizontal: false,
    };
    hasAutoFlippedGestureRef.current = false;
    setDragOffsetPx(0);
  };

  const wheelFlipAtRef = useRef(0);
  const hasAutoFlippedGestureRef = useRef(false);

  const handleSwipeMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!swipeStartRef.current.active || isReordering || draggingSlot) return;
    if (hasAutoFlippedGestureRef.current) return;
    const dx = e.clientX - swipeStartRef.current.x;
    const dy = e.clientY - swipeStartRef.current.y;
    if (Math.hypot(dx, dy) > 8) {
      clearWallpaperLongPress();
    }
    if (
      !swipeStartRef.current.lockedHorizontal &&
      Math.abs(dx) > 6 &&
      Math.abs(dx) >= Math.abs(dy) * 0.75
    ) {
      swipeStartRef.current.lockedHorizontal = true;
      setIsSwiping(true);
      clearLongPress();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // ignore pointer capture issues
      }
    }
    if (swipeStartRef.current.lockedHorizontal) {
      suppressNextClickRef.current = true;
      // Auto-flip immediately as soon as swipe direction toward the other page is sensed
      if (dx < -10 && currentPage === 0) {
        hasAutoFlippedGestureRef.current = true;
        swipeStartRef.current.active = false;
        setIsSwiping(false);
        setDragOffsetPx(0);
        onChangePage(1);
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 140);
        return;
      }
      if (dx > 10 && currentPage === 1) {
        hasAutoFlippedGestureRef.current = true;
        swipeStartRef.current.active = false;
        setIsSwiping(false);
        setDragOffsetPx(0);
        onChangePage(0);
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 140);
        return;
      }
      const resisting = (currentPage === 0 && dx > 0) || (currentPage === 1 && dx < 0);
      setDragOffsetPx(resisting ? dx * 0.25 : Math.max(-360, Math.min(360, dx)));
    }
  };

  const handleSwipeUp = (e: React.PointerEvent<HTMLDivElement>) => {
    clearLongPress();
    clearWallpaperLongPress();
    const s = swipeStartRef.current;
    const lastOffset = dragOffsetPx;
    swipeStartRef.current.active = false;
    setIsSwiping(false);
    setDragOffsetPx(0);

    if (hasAutoFlippedGestureRef.current) {
      hasAutoFlippedGestureRef.current = false;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 110);
      return;
    }

    if (!s.active || isReordering || draggingSlot) return;
    const rawDx = e.clientX - s.x;
    const dx = Math.abs(rawDx) > 4 ? rawDx : lastOffset;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) > 8 && (s.lockedHorizontal || Math.abs(dx) > Math.abs(dy) * 0.7)) {
      suppressNextClickRef.current = true;
      if (dx < 0 && currentPage === 0) {
        onChangePage(1);
      } else if (dx > 0 && currentPage === 1) {
        onChangePage(0);
      }
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 110);
    } else {
      suppressNextClickRef.current = false;
    }
  };

  const handleWheelSwipe = (e: React.WheelEvent<HTMLDivElement>) => {
    if (isReordering || draggingSlot) return;
    if (Math.abs(e.deltaX) < 18 || Math.abs(e.deltaX) < Math.abs(e.deltaY)) return;
    const now = Date.now();
    if (now - wheelFlipAtRef.current < 360) return;
    wheelFlipAtRef.current = now;
    if (e.deltaX > 0 && currentPage === 0) {
      onChangePage(1);
    } else if (e.deltaX < 0 && currentPage === 1) {
      onChangePage(0);
    }
  };

  const handleUploadWallpaperFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUpdateWallpaper) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateWallpaper(reader.result);
        setWallpaperPickerOpen(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const renderIconTile = (
    app: DesktopAppMeta,
    zone: 'grid' | 'dock',
    slotIndex: number,
    showLabel = true
  ) => {
    const lockInfo = lockedApps?.[app.id];
    const isAppLocked = Boolean(lockInfo && lockInfo.unlockAt > Date.now());
    const isDraggingThis =
      draggingSlot?.zone === zone && draggingSlot?.index === slotIndex;

    return (
      <button
        key={`${zone}-${app.id}-${slotIndex}`}
        type="button"
        data-drop-zone={zone}
        data-drop-index={slotIndex}
        onPointerDown={(e) => handleSlotPointerDown(e, zone, slotIndex, app.id)}
        onPointerMove={handleSlotPointerMove}
        onPointerUp={handleSlotPointerUp}
        onPointerCancel={handleSlotPointerUp}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (pendingOpenAppTimerRef.current) {
            window.clearTimeout(pendingOpenAppTimerRef.current.timerId);
            pendingOpenAppTimerRef.current = null;
          }
          clearLongPress();
          if (!isReordering) {
            setEditingIconAppId(app.id);
          }
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (suppressNextClickRef.current) {
            suppressNextClickRef.current = false;
            return;
          }
          if (isReordering) return;
          if (
            pendingOpenAppTimerRef.current &&
            pendingOpenAppTimerRef.current.appId === app.id
          ) {
            window.clearTimeout(pendingOpenAppTimerRef.current.timerId);
            pendingOpenAppTimerRef.current = null;
            setEditingIconAppId(app.id);
            return;
          }
          if (pendingOpenAppTimerRef.current) {
            window.clearTimeout(pendingOpenAppTimerRef.current.timerId);
            pendingOpenAppTimerRef.current = null;
          }
          const timerId = window.setTimeout(() => {
            if (pendingOpenAppTimerRef.current?.timerId === timerId) {
              pendingOpenAppTimerRef.current = null;
              onOpenApp(app.id);
            }
          }, 215);
          pendingOpenAppTimerRef.current = { appId: app.id, timerId };
        }}
        className={`group flex flex-col items-center justify-start focus-visible:outline-2 focus-visible:outline-white/80 rounded-2xl transition-transform select-none touch-manipulation ${
          isDraggingThis
            ? 'opacity-35 scale-95'
            : isReordering
            ? 'animate-[wiggle_0.34s_ease-in-out_infinite_alternate] cursor-grab active:cursor-grabbing'
            : 'active:scale-[0.94]'
        }`}
      >
        <div
          className={`relative w-[56px] h-[56px] rounded-[16px] transition-all duration-150 ${
            isReordering ? 'ring-2 ring-zinc-900/45' : 'group-hover:scale-[1.03]'
          } bg-white border border-zinc-200/90 shadow-[0_6px_16px_rgba(15,23,42,0.08)]`}
        >
          <div className="w-full h-full rounded-[15px] overflow-hidden relative bg-white">
            <HomeAppIconArt
              appId={app.id}
              theme={desktopTheme}
              characterAvatar={activeCharacter.avatar}
              customIcon={customAppIcons?.[app.id]}
            />
            {isAppLocked && (
              <div
                aria-label="已上锁"
                className="absolute inset-0 bg-white/86 backdrop-blur-[1px] flex flex-col items-center justify-center gap-0.5"
              >
                <Lock className="w-3.5 h-3.5 text-red-500" />
                <span className="pixel-lock-text text-[10px] font-bold leading-none">
                  已锁
                </span>
              </div>
            )}
          </div>

          {typeof app.badgeCount === 'number' && app.badgeCount > 0 && !isAppLocked && (
            <span
              aria-label={`${app.badgeCount}条新提醒`}
              className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#e23b32] text-white text-[10px] font-extrabold flex items-center justify-center shadow-sm ring-1 ring-white tabular-nums"
            >
              {app.badgeCount}
            </span>
          )}
        </div>

        {showLabel && (
          <span
            className={`mt-1.5 text-[11px] font-bold leading-tight whitespace-nowrap tracking-tight ${
              isAppLocked
                ? 'pixel-lock-text font-bold'
                : 'text-zinc-900 drop-shadow-[0_1px_1px_rgba(255,255,255,0.85)]'
            }`}
          >
            {app.label}
          </span>
        )}
      </button>
    );
  };

  return (
    <div
      style={getDesktopBgStyle(wallpaper)}
      className="phone-page-viewport relative flex-1 flex flex-col overflow-hidden select-none bg-[#f8f9fb]"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none bg-gradient-to-b from-white/35 via-white/10 to-white/45"
      />

      <PhoneStatusBar
        timeText={timeText}
        tone="dark"
        rightLabel="Load OS"
      />

      {/* Clean iPhone-style Top Strip */}
      <div className="relative z-10 px-4 pt-0.5 pb-1.5 flex items-center justify-end gap-2 min-h-[34px]">
        <div className="flex items-center gap-1.5 shrink-0">
          {isReordering && (
            <button
              type="button"
              onClick={() => setIsReordering(false)}
              className="h-7 px-3 rounded-full bg-zinc-900 text-white text-[11.5px] font-extrabold flex items-center gap-1 shadow-md active:scale-95 transition-transform"
            >
              <Check className="w-3 h-3" />
              <span>完成</span>
            </button>
          )}
          <button
            type="button"
            onClick={onLock}
            aria-label="锁屏"
            title="回到锁屏"
            className="w-7 h-7 rounded-full flex items-center justify-center backdrop-blur-md bg-white/80 text-zinc-800 border border-zinc-200 hover:bg-white shadow-xs transition-colors"
          >
            <Lock className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Main Home Content with Free Horizontal Swipe Pages & Long-Press Wallpaper / App Reorder */}
      <div
        onPointerDown={handleSwipeDown}
        onPointerMove={handleSwipeMove}
        onPointerUp={handleSwipeUp}
        onPointerCancel={handleSwipeUp}
        onWheel={handleWheelSwipe}
        className="relative z-10 flex-1 flex flex-col justify-between px-4 pt-2 pb-2.5 overflow-hidden touch-none"
      >
        <div className="flex-1 flex flex-col justify-start space-y-2.5">
          {isReordering && (
            <div className="text-center text-[11px] font-bold text-zinc-800 bg-white/95 border border-zinc-200 rounded-xl py-1 px-2.5 shadow-xs">
              拖动图标可跨页调换位置，点右上角「完成」退出整理
            </div>
          )}

          {/* Swipeable 2-Page Container */}
          <div className="overflow-hidden flex-1">
            <div
              className={`flex w-[200%] h-full ${
                isSwiping ? '' : 'transition-transform duration-300 ease-out'
              }`}
              style={{
                transform: `translateX(calc(-${currentPage * 50}% + ${dragOffsetPx}px))`,
              }}
            >
              {/* Page 1: 12 icons (3 rows x 4 cols) */}
              <div className="w-1/2 pr-1">
                <div className="grid grid-cols-4 gap-x-2.5 gap-y-4 pt-2">
                  {page1Apps.map((app, i) => renderIconTile(app, 'grid', i, true))}
                </div>
              </div>

              {/* Page 2: Row 1 Load Mood Status Bar, Row 2 Page 2 Apps */}
              <div className="w-1/2 pl-1 flex flex-col gap-3.5 pt-2">
                <MoodStatusBar
                  score={moodScore}
                  characterName={activeCharacter.remark || activeCharacter.name}
                  compact
                  onSelectPreset={onChangeMoodScore}
                />
                <div className="grid grid-cols-4 gap-x-2.5 gap-y-4">
                  {page2Apps.map((app, i) => renderIconTile(app, 'grid', 12 + i, true))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Pagination Indicator + Dock */}
        <div className="pt-2 space-y-2.5 shrink-0">
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={() => onOpenApp('engine')}
              className="text-[10.5px] font-bold px-3 py-0.5 rounded-lg transition-colors truncate max-w-full text-zinc-500 hover:text-zinc-900"
            >
              {footerText || '秘密基地 · 只属于 Load 与你的局部世界'}
            </button>

            <div className="flex items-center justify-center py-0.5">
              <div className="flex items-center gap-2 px-3 py-1 rounded-full backdrop-blur-md bg-white/80 border border-zinc-200 shadow-2xs">
                {[0, 1].map((pageIdx) => {
                  const active = currentPage === pageIdx;
                  return (
                    <button
                      key={pageIdx}
                      type="button"
                      aria-label={`切换到第 ${pageIdx + 1} 页`}
                      onClick={() => onChangePage(pageIdx as 0 | 1)}
                      className={`h-2 rounded-full transition-all ${
                        active ? 'w-5 bg-zinc-900' : 'w-2 bg-zinc-300'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          <div className="rounded-[24px] px-3.5 py-2.5 grid grid-cols-4 gap-2 backdrop-blur-xl bg-white/82 border border-zinc-200/90 shadow-[0_10px_28px_rgba(15,23,42,0.08)]">
            {dockApps.map((app, i) => renderIconTile(app, 'dock', i, false))}
          </div>
        </div>
      </div>

      {/* Floating Drag Ghost Preview */}
      {draggingSlot && (
        <div
          style={{
            left: draggingSlot.x - 32,
            top: draggingSlot.y - 32,
          }}
          className="pointer-events-none fixed z-50 w-16 h-16 rounded-[18px] overflow-hidden shadow-2xl scale-110 ring-2 ring-white/90 opacity-90"
        >
          <HomeAppIconArt
            appId={draggingSlot.appId}
            theme={desktopTheme}
            customIcon={customAppIcons?.[draggingSlot.appId]}
          />
        </div>
      )}

      {/* iPhone-style Long-Press Wallpaper Photo Picker */}
      {wallpaperPickerOpen && (
        <div
          onClick={() => setWallpaperPickerOpen(false)}
          className="absolute inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end justify-center p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-[26px] bg-white border border-zinc-200 p-4 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[14px] font-extrabold text-zinc-900">自定桌布照片</h3>
                <p className="text-[11px] font-semibold text-zinc-500">
                  长按桌面空白处可随时更换壁纸照片
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWallpaperPickerOpen(false)}
                className="w-7 h-7 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => wallpaperInputRef.current?.click()}
              className="w-full py-2.5 rounded-2xl bg-zinc-900 text-white text-[12.5px] font-extrabold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
            >
              <ImageIcon className="w-4 h-4" />
              <span>从手机相册选照片当桌布</span>
            </button>
            <input
              ref={wallpaperInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadWallpaperFile}
              className="hidden"
            />

            <div className="grid grid-cols-2 gap-2">
              {QUICK_LIGHT_WALLPAPERS.map((wp) => {
                const selected = wallpaper === wp.value;
                return (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => {
                      onUpdateWallpaper?.(wp.value);
                      setWallpaperPickerOpen(false);
                    }}
                    className={`rounded-xl p-2 text-left border transition-colors ${
                      selected
                        ? 'border-zinc-900 bg-zinc-100 text-zinc-900'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    <div
                      style={getDesktopBgStyle(wp.value)}
                      className="w-full h-11 rounded-lg mb-1.5 border border-zinc-200"
                    />
                    <span className="text-[11px] font-bold block truncate">{wp.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Double-Click Per-App Icon Style Customizer Modal */}
      {editingIconAppId && appMetaMap[editingIconAppId] && (
        <div
          onClick={() => setEditingIconAppId(null)}
          className="absolute inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end justify-center p-3"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-[26px] bg-white border border-zinc-200 p-4 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-11 h-11 rounded-[14px] overflow-hidden border border-zinc-200 shadow-xs shrink-0">
                  <HomeAppIconArt
                    appId={editingIconAppId}
                    theme={desktopTheme}
                    characterAvatar={activeCharacter.avatar}
                    customIcon={customAppIcons?.[editingIconAppId]}
                  />
                </div>
                <div className="min-w-0">
                  <h3 className="text-[14px] font-extrabold text-zinc-900 truncate">
                    修改「{appMetaMap[editingIconAppId].label}」图标样式
                  </h3>
                  <p className="text-[11px] font-medium text-zinc-500">
                    双击任意 App 图标可随时切换配色或上传自定义图片
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingIconAppId(null)}
                className="w-7 h-7 rounded-full bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-600 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {APP_ICON_STYLE_PRESETS.map((preset) => {
                const styleToken = `style:${preset.id}`;
                const active = customAppIcons?.[editingIconAppId] === styleToken;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      onUpdateCustomAppIcon?.(editingIconAppId, styleToken);
                    }}
                    className={`rounded-xl p-1.5 border flex flex-col items-center gap-1 transition-all ${
                      active
                        ? 'border-zinc-900 bg-zinc-100 ring-1 ring-zinc-900'
                        : 'border-zinc-200 bg-white hover:bg-zinc-50'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-[11px] overflow-hidden border border-zinc-200/80 shadow-2xs">
                      <HomeAppIconArt
                        appId={editingIconAppId}
                        theme={desktopTheme}
                        customIcon={styleToken}
                      />
                    </div>
                    <span className="text-[10px] font-bold text-zinc-700 truncate max-w-full">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => iconPhotoInputRef.current?.click()}
                className="flex-1 h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>上传本地图片当图标</span>
              </button>
              {customAppIcons?.[editingIconAppId] && (
                <button
                  type="button"
                  onClick={() => {
                    onUpdateCustomAppIcon?.(editingIconAppId, null);
                  }}
                  className="h-10 px-3 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>默认</span>
                </button>
              )}
            </div>
            <input
              ref={iconPhotoInputRef}
              type="file"
              accept="image/*"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file || !editingIconAppId) return;
                try {
                  const compressed = await compressImageFile(file, 256, 0.85);
                  if (compressed) {
                    onUpdateCustomAppIcon?.(editingIconAppId, compressed);
                    return;
                  }
                } catch {
                  // fallback below
                }
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === 'string' && editingIconAppId) {
                    onUpdateCustomAppIcon?.(editingIconAppId, reader.result);
                  }
                };
                reader.readAsDataURL(file);
              }}
              className="hidden"
            />
          </div>
        </div>
      )}
    </div>
  );
};

