import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  ChevronLeft,
  Globe,
  Loader2,
  Plus,
  X,
  History,
  Lock,
  ArrowUpRight,
  Compass,
  BookOpen,
  CloudRain,
  Code2,
  Sparkles,
  Utensils,
  Bookmark,
  BookmarkCheck,
  Dices,
  Timer,
  CalendarHeart,
  RotateCcw,
  Play,
  Pause,
  Home,
  Flame,
  MessageCircle,
  Heart,
  Film,
  Music2,
  Camera,
  Gamepad2,
  Calculator,
  Send,
  Type,
  HelpCircle,
  StickyNote,
  Coins,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import { BrowserHistoryItem, EngineConfig } from '../../types';
import { toCustomApiPayload } from '../../utils/apiClient';
import { PhoneStatusBar } from '../PhoneStatusBar';
import {
  BUILTIN_FORUM_POSTS,
  BrowserForumComment,
  BrowserForumPost,
  EXPLORE_ARTICLES,
  INSPIRATION_CAPSULES,
  QUICK_PORTAL_ARTICLES,
  RichBrowserArticle,
} from '../../data/browserSites';

interface BrowserAppProps {
  timeText: string;
  history: BrowserHistoryItem[];
  engine: EngineConfig;
  onBack: () => void;
  onAddHistoryItem: (item: BrowserHistoryItem) => void;
}

const BOOKMARKS_STORAGE_KEY = 'load_browser_bookmarks_v1';
const FORUM_COMMENTS_STORAGE_KEY = 'load_browser_forum_comments_v1';
const QUICK_NOTES_STORAGE_KEY = 'load_browser_quick_notes_v1';

interface BrowserQuizItem {
  category: '常识' | '冷笑话' | '文字' | '逻辑' | '生活';
  question: string;
  options: string[];
  answerIndex: number;
  note: string;
}

const BROWSER_QUIZ_BANK: BrowserQuizItem[] = [
  {
    category: '冷笑话',
    question: '什么动物最容易被贴在墙上？',
    options: ['海豹（海报）', '壁虎', '树懒'],
    answerIndex: 0,
    note: '海豹谐音「海报」，所以会被贴在墙上。',
  },
  {
    category: '常识',
    question: '钢琴上一共有多少个琴键（标准 88 键）里含黑键多少个？',
    options: ['32 个', '36 个', '40 个'],
    answerIndex: 1,
    note: '标准钢琴由 52 个白键和 36 个黑键组成，共 88 键。',
  },
  {
    category: '文字',
    question: '「月落乌啼霜满天」的下一句是？',
    options: ['江枫渔火对愁眠', '孤帆远影碧空尽', '夜半钟声到客船'],
    answerIndex: 0,
    note: '出自张继《枫桥夜泊》，下一句是「江枫渔火对愁眠」。',
  },
  {
    category: '逻辑',
    question: '一本书共 100 页，你翻开看到左右两页页码之和是 89，这两页是第几页？',
    options: ['43 和 46', '44 和 45', '42 和 47'],
    answerIndex: 1,
    note: '相邻两页相差 1，44 + 45 = 89。',
  },
  {
    category: '冷笑话',
    question: '咖啡为什么会伤心哭泣？',
    options: ['因为太苦了', '因为被拿铁（拿铁=拿铁锤? 不，是「摩卡」太累）', '因为它被「磨」了'],
    answerIndex: 2,
    note: '因为刚被研磨过呀，心里全是粉末般的委屈。',
  },
  {
    category: '生活',
    question: '胶片相机常说的「35mm」指的是什么？',
    options: ['相机厚度', '底片宽度（含齿孔）', '镜头重量'],
    answerIndex: 1,
    note: '35mm 指 135 胶卷胶片条的标准宽度。',
  },
  {
    category: '文字',
    question: '以下哪个词语原本用来形容「天气刚刚好、风很温柔」？',
    options: ['惠风和畅', '沧海横流', '白驹过隙'],
    answerIndex: 0,
    note: '出自《兰亭集序》：「是日也，天朗气清，惠风和畅」。',
  },
  {
    category: '冷笑话',
    question: '小白加小白等于什么？',
    options: ['大白', '小白兔（two）', '双倍白'],
    answerIndex: 1,
    note: '小白 + 小白 = 小白 two（小白兔）。',
  },
];

function getBucketLabel(ts: number): string {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayMs = 24 * 60 * 60 * 1000;
  if (ts >= todayStart) return '今天';
  if (ts >= todayStart - dayMs) return '昨天';
  if (ts >= todayStart - dayMs * 2) return '前天';
  const d = new Date(ts);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

function formatClockOnly(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const QUICK_SITES = [
  {
    key: 'wiki',
    label: '空盒子Wiki',
    icon: Gamepad2,
    color: 'bg-zinc-950 text-white border-zinc-950',
  },
  {
    key: 'recipe',
    label: '深夜食谱',
    icon: Utensils,
    color: 'bg-zinc-600 text-white border-zinc-600',
  },
  {
    key: 'cinema',
    label: '胶片影评',
    icon: Film,
    color: 'bg-zinc-200 text-zinc-800 border-zinc-300',
  },
  {
    key: 'photo',
    label: '摄影暗房',
    icon: Camera,
    color: 'bg-white text-zinc-900 border-zinc-300',
  },
  {
    key: 'music',
    label: '听歌歌单',
    icon: Music2,
    color: 'bg-white text-zinc-900 border-zinc-300',
  },
  {
    key: 'weather',
    label: '气象天文',
    icon: CloudRain,
    color: 'bg-zinc-200 text-zinc-800 border-zinc-300',
  },
  {
    key: 'campus',
    label: '校园怪谈',
    icon: BookOpen,
    color: 'bg-zinc-600 text-white border-zinc-600',
  },
  {
    key: 'psychology',
    label: '恋爱心理',
    icon: Heart,
    color: 'bg-zinc-950 text-white border-zinc-950',
  },
];

const EXPLORE_CATS = ['全部', '空盒子', '美食', '影视文学', '生活美学', '科普奇闻', '情感心理'] as const;

const FORUM_BOARDS = [
  '全部',
  '空盒子讨论区',
  '恋爱吐槽树洞',
  '深夜便利店',
  '校园怪谈录',
  '影迷胶片角',
  '手作与日常',
];

const DAILY_FORTUNES = [
  { level: '大吉', text: '今天适合把藏在心里的话说出口，对方比你想象的更期待。', lucky: '热拿铁 · 浅米白' },
  { level: '中吉', text: '小小的撒娇会带来意想不到的偏爱，别总是自己憋着。', lucky: '黑冰美式 · 淡金色' },
  { level: '小吉', text: '慢一点也没关系，傍晚时分会有让你嘴角上扬的小消息。', lucky: '奶油可颂 · 浅烟灰' },
  { level: '上上签', text: '心有灵犀的一天，你刚想发消息，TA 可能正点开你的聊天框。', lucky: '晚风散步 · 珍珠白' },
];

const DECISION_PRESETS = [
  '草莓奶油小蛋糕',
  '冰镇海盐荔枝汽水',
  '热焦糖布丁',
  '抹茶红豆千层',
  '现烤可颂配热拿铁',
  '深夜关东煮萝卜',
];

export const BrowserApp: React.FC<BrowserAppProps> = ({
  timeText,
  history,
  engine,
  onBack,
  onAddHistoryItem,
}) => {
  const [openTabIds, setOpenTabIds] = useState<string[]>(() =>
    history.slice(0, 4).map((item) => item.id)
  );
  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'reader' | 'tabs' | 'history'>('reader');
  const [homeTab, setHomeTab] = useState<'explore' | 'forum' | 'bookmarks' | 'tools'>('explore');
  const [exploreCat, setExploreCat] = useState<string>('全部');
  const [forumBoard, setForumBoard] = useState<string>('全部');
  const [activeForumPost, setActiveForumPost] = useState<BrowserForumPost | null>(null);
  const [likedPostIds, setLikedPostIds] = useState<Record<string, boolean>>({});
  const [forumReplyInput, setForumReplyInput] = useState('');
  const [userForumComments, setUserForumComments] = useState<Record<string, BrowserForumComment[]>>(
    () => {
      try {
        const raw = localStorage.getItem(FORUM_COMMENTS_STORAGE_KEY);
        if (raw) return JSON.parse(raw);
      } catch {
        // ignore
      }
      return {};
    }
  );
  const [fortuneIdx, setFortuneIdx] = useState(() => new Date().getDate() % DAILY_FORTUNES.length);
  const [capsuleIdx, setCapsuleIdx] = useState(0);
  const [searchInput, setSearchInput] = useState('');
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [bookmarkIds, setBookmarkIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(bookmarkIds));
    } catch {
      // ignore
    }
  }, [bookmarkIds]);

  useEffect(() => {
    try {
      localStorage.setItem(FORUM_COMMENTS_STORAGE_KEY, JSON.stringify(userForumComments));
    } catch {
      // ignore
    }
  }, [userForumComments]);

  // Mini Tool 1: Decision Spinner
  const [customOptionsInput, setCustomOptionsInput] = useState(DECISION_PRESETS.join('、'));
  const [spinningChoice, setSpinningChoice] = useState(false);
  const [chosenResult, setChosenResult] = useState<string | null>(null);

  // Mini Tool 2: Countdown Day Calculator
  const [targetDateStr, setTargetDateStr] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  });
  const [countdownLabel, setCountdownLabel] = useState('下次见面的日子');

  // Mini Tool 3: Focus Pomodoro Timer
  const [focusSecLeft, setFocusSecLeft] = useState(25 * 60);
  const [focusRunning, setFocusRunning] = useState(false);

  // Mini Tool 4: Quick AA Bill Split
  const [splitTotal, setSplitTotal] = useState('168');
  const [splitPeople, setSplitPeople] = useState('2');

  // Reader Typography & Paper Theme
  const [readerTheme, setReaderTheme] = useState<'white' | 'mist' | 'ink'>('white');
  const [readerFontSize, setReaderFontSize] = useState<'sm' | 'md' | 'lg'>('md');

  // Fun Tool 5: Monochrome Trivia / Brain-Teaser Quiz
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPickedIdx, setQuizPickedIdx] = useState<number | null>(null);
  const [quizStreak, setQuizStreak] = useState(0);

  // Fun Tool 6: Coin Flip & Dice
  const [coinFace, setCoinFace] = useState<'正面' | '反面' | null>(null);
  const [dicePoint, setDicePoint] = useState<number | null>(null);

  // Fun Tool 7: Quick Persistent Notes
  const [noteInput, setNoteInput] = useState('');
  const [quickNotes, setQuickNotes] = useState<Array<{ id: string; text: string; createdAt: number }>>(() => {
    try {
      const raw = localStorage.getItem(QUICK_NOTES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(QUICK_NOTES_STORAGE_KEY, JSON.stringify(quickNotes));
    } catch {
      // ignore
    }
  }, [quickNotes]);

  useEffect(() => {
    if (!focusRunning) return;
    const tid = window.setInterval(() => {
      setFocusSecLeft((prev) => {
        if (prev <= 1) {
          setFocusRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(tid);
  }, [focusRunning]);

  const openTabs = useMemo(
    () =>
      openTabIds
        .map((id) => history.find((item) => item.id === id))
        .filter((item): item is BrowserHistoryItem => Boolean(item)),
    [openTabIds, history]
  );

  const activeTab = useMemo(
    () => (activeTabId ? history.find((item) => item.id === activeTabId) || null : null),
    [activeTabId, history]
  );

  const bookmarkedItems = useMemo(
    () => history.filter((item) => bookmarkIds.includes(item.id)),
    [history, bookmarkIds]
  );

  const filteredChannels = useMemo(
    () =>
      exploreCat === '全部'
        ? EXPLORE_ARTICLES
        : EXPLORE_ARTICLES.filter((c) => c.catGroup === exploreCat),
    [exploreCat]
  );

  const filteredForumPosts = useMemo(
    () =>
      forumBoard === '全部'
        ? BUILTIN_FORUM_POSTS
        : BUILTIN_FORUM_POSTS.filter((p) => p.board === forumBoard),
    [forumBoard]
  );

  const groupedHistory = useMemo(() => {
    const sorted = [...history].sort((a, b) => b.visitedAt - a.visitedAt);
    const map = new Map<string, BrowserHistoryItem[]>();
    for (const item of sorted) {
      const label = getBucketLabel(item.visitedAt);
      const bucket = map.get(label) || [];
      bucket.push(item);
      map.set(label, bucket);
    }
    return Array.from(map.entries());
  }, [history]);

  const toggleBookmark = (itemId: string) => {
    setBookmarkIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [itemId, ...prev]
    );
  };

  const openItemAsTab = (itemId: string) => {
    setOpenTabIds((prev) => (prev.includes(itemId) ? prev : [itemId, ...prev]));
    setActiveTabId(itemId);
    setActiveForumPost(null);
    setViewMode('reader');
    setErrorMsg('');
  };

  const openBuiltinArticle = (article: RichBrowserArticle) => {
    setErrorMsg('');
    setActiveForumPost(null);
    const existing = history.find((h) => h.title === article.title && h.domain === article.domain);
    if (existing) {
      openItemAsTab(existing.id);
      return;
    }
    const newItem: BrowserHistoryItem = {
      id: `bh_${article.id}_${Date.now()}`,
      title: article.title,
      domain: article.domain,
      category: article.category,
      visitedAt: Date.now(),
      durationLabel: article.readTime,
      summary: article.summary,
      content: article.content,
    };
    onAddHistoryItem(newItem);
    setOpenTabIds((prev) => [newItem.id, ...prev]);
    setActiveTabId(newItem.id);
    setViewMode('reader');
  };

  const closeTab = (itemId: string) => {
    const remaining = openTabIds.filter((id) => id !== itemId);
    setOpenTabIds(remaining);
    if (activeTabId === itemId) {
      setActiveTabId(remaining[0] || null);
    }
  };

  const visitQuery = async (rawQuery: string) => {
    const q = rawQuery.trim();
    if (!q || loadingSearch) return;
    setLoadingSearch(true);
    setErrorMsg('');
    setActiveForumPost(null);

    try {
      const res = await fetch('/api/browser-visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          customConfig: toCustomApiPayload(engine),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '访问页面失败');
      const newItem: BrowserHistoryItem = {
        id: `bh_${Date.now()}`,
        title: data.title || `${q} - 搜索结果`,
        domain: data.domain || 'search.local',
        category: data.category || '百科',
        visitedAt: Date.now(),
        durationLabel: '2 分钟阅读',
        summary: data.summary || '',
        content: data.content || '',
      };
      onAddHistoryItem(newItem);
      setOpenTabIds((prev) => [newItem.id, ...prev]);
      setActiveTabId(newItem.id);
      setViewMode('reader');
      setSearchInput('');
    } catch {
      // Graceful local fallback search page so searching always opens a readable page
      const lower = q.toLowerCase();
      const allBuiltin = [
        ...Object.values(QUICK_PORTAL_ARTICLES),
        ...EXPLORE_ARTICLES,
      ];
      const matched = allBuiltin.filter((a) =>
        `${a.title} ${a.tag} ${a.summary} ${a.content} ${a.query}`.toLowerCase().includes(lower)
      );

      const fallbackContent =
        matched.length > 0
          ? matched
              .slice(0, 3)
              .map((m) => `【站内关联 · ${m.title}】\n${m.summary}\n\n${m.content.slice(0, 260)}…`)
              .join('\n\n')
          : `【关于「${q}」的本地检索摘要】\n当前处于离线或未连接远程生成接口状态，暂未拉取外部网页正文。\n\n你可以：\n1. 返回浏览器首页逛逛「空盒子Wiki」「深夜食谱」「胶片影评」「校园怪谈」等完整专题页面；\n2. 在「热搜帖」里查看或参与大家正在讨论的话题；\n3. 在桌面「设定 → 接口设置」连通 API 后，再次点击搜索获取实时生成的长篇网页内容。`;

      const fallbackItem: BrowserHistoryItem = {
        id: `bh_local_${Date.now()}`,
        title: `${q} - 站内检索结果`,
        domain: 'search.local',
        category: matched[0]?.category || '百科',
        visitedAt: Date.now(),
        durationLabel: '1 分钟阅读',
        summary:
          matched.length > 0
            ? `为你找到 ${matched.length} 条站内关联内容，已整理重点摘要如下。`
            : `已为你整理关于「${q}」的站内浏览指引。`,
        content: fallbackContent,
      };
      onAddHistoryItem(fallbackItem);
      setOpenTabIds((prev) => [fallbackItem.id, ...prev]);
      setActiveTabId(fallbackItem.id);
      setViewMode('reader');
      setSearchInput('');
    } finally {
      setLoadingSearch(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    visitQuery(searchInput);
  };

  const handleAddForumReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeForumPost) return;
    const text = forumReplyInput.trim();
    if (!text) return;
    const nextComment: BrowserForumComment = {
      user: '我（匿名路过）',
      text,
      time: '刚刚',
    };
    setUserForumComments((prev) => ({
      ...prev,
      [activeForumPost.id]: [...(prev[activeForumPost.id] || []), nextComment],
    }));
    setForumReplyInput('');
  };

  const renderCategoryIcon = (category: string) => {
    if (category.includes('气象')) return <CloudRain className="w-4 h-4 text-zinc-700" />;
    if (category.includes('料理')) return <Utensils className="w-4 h-4 text-zinc-700" />;
    if (category.includes('技术')) return <Code2 className="w-4 h-4 text-zinc-900" />;
    if (category.includes('手工')) return <Sparkles className="w-4 h-4 text-zinc-700" />;
    if (category.includes('校园')) return <Compass className="w-4 h-4 text-zinc-800" />;
    if (category.includes('空盒子') || category.includes('攻略') || category.includes('乙游'))
      return <Gamepad2 className="w-4 h-4 text-zinc-900" />;
    if (category.includes('影评')) return <Film className="w-4 h-4 text-zinc-800" />;
    if (category.includes('情感')) return <Heart className="w-4 h-4 text-zinc-700" />;
    return <BookOpen className="w-4 h-4 text-zinc-600" />;
  };

  const handleSpinDecision = () => {
    if (spinningChoice) return;
    const pool = customOptionsInput
      .split(/[、,，\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (pool.length === 0) return;
    setSpinningChoice(true);
    let ticks = 0;
    const iv = window.setInterval(() => {
      setChosenResult(pool[Math.floor(Math.random() * pool.length)]);
      ticks++;
      if (ticks >= 12) {
        window.clearInterval(iv);
        setSpinningChoice(false);
      }
    }, 85);
  };

  const countdownDays = useMemo(() => {
    const today = new Date();
    const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const [y, m, d] = targetDateStr.split('-').map(Number);
    const t1 = new Date(y || today.getFullYear(), (m || 1) - 1, d || 1).getTime();
    return Math.round((t1 - t0) / 86400000);
  }, [targetDateStr]);

  const perPersonAmount = useMemo(() => {
    const t = Math.max(0, parseFloat(splitTotal) || 0);
    const p = Math.max(1, parseInt(splitPeople, 10) || 1);
    return (t / p).toFixed(2);
  }, [splitTotal, splitPeople]);

  /* -------------------- 2-Column Mobile Tab Switcher View -------------------- */
  if (viewMode === 'tabs') {
    return (
      <div className="flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden">
        <div className="bg-white border-b border-zinc-200 shrink-0">
          <PhoneStatusBar timeText={timeText} tone="dark" />
          <div className="h-[50px] px-2 flex items-center justify-between">
            <button
              type="button"
              onClick={onBack}
              className="min-w-[44px] min-h-[44px] px-2 flex items-center gap-0.5 text-sm font-bold text-zinc-700 hover:bg-zinc-100 rounded-xl whitespace-nowrap shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
              <span>桌面</span>
            </button>
            <h1 className="text-[15px] font-extrabold text-zinc-900 whitespace-nowrap">
              标签页 ({openTabs.length})
            </h1>
            <button
              type="button"
              onClick={() => setViewMode('history')}
              className="min-w-[44px] min-h-[44px] px-2.5 flex items-center gap-1 text-xs font-bold text-zinc-700 hover:bg-zinc-100 rounded-xl whitespace-nowrap shrink-0"
            >
              <History className="w-4 h-4" />
              <span>足迹</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-3.5 phone-scroll">
          {openTabs.length === 0 ? (
            <div className="bg-white rounded-3xl border border-zinc-200 p-8 text-center space-y-3 mt-4 shadow-xs">
              <Globe className="w-8 h-8 text-zinc-300 mx-auto" />
              <div className="text-sm font-bold text-zinc-900">暂无打开的标签页</div>
              <p className="text-xs text-zinc-400">
                点击下方新建标签页搜索或阅读精选专题，也可以从历史足迹重新打开
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveTabId(null);
                  setViewMode('reader');
                }}
                className="px-4 py-2 rounded-full bg-zinc-900 text-white text-xs font-extrabold whitespace-nowrap"
              >
                新建标签页
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {openTabs.map((tab) => {
                const isActive = tab.id === activeTabId;
                return (
                  <div
                    key={tab.id}
                    onClick={() => {
                      setActiveTabId(tab.id);
                      setActiveForumPost(null);
                      setViewMode('reader');
                    }}
                    className={`group rounded-2xl bg-white overflow-hidden cursor-pointer flex flex-col justify-between shadow-xs transition-all active:scale-[0.98] ${
                      isActive
                        ? 'ring-2 ring-zinc-900 border border-zinc-900'
                        : 'border border-zinc-200 hover:border-zinc-400'
                    }`}
                  >
                    <div className="px-2.5 py-2 bg-zinc-50 border-b border-zinc-200 flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {renderCategoryIcon(tab.category)}
                        <span className="text-[11px] font-semibold text-zinc-500 truncate font-mono">
                          {tab.domain}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label={`关闭标签 ${tab.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          closeTab(tab.id);
                        }}
                        className="w-6 h-6 rounded-full hover:bg-zinc-200 text-zinc-400 flex items-center justify-center shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                      <div className="space-y-1.5">
                        <h3 className="text-xs font-bold text-zinc-900 leading-snug line-clamp-2">
                          {tab.title}
                        </h3>
                        <p className="text-[11px] text-zinc-500 leading-relaxed line-clamp-3">
                          {tab.summary}
                        </p>
                      </div>
                      <div className="pt-2 border-t border-zinc-100 text-[10px] text-zinc-400 tabular-nums truncate">
                        {formatClockOnly(tab.visitedAt)} · {tab.category}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="h-[56px] px-3 bg-white border-t border-zinc-200 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveTabId(null);
              setActiveForumPost(null);
              setViewMode('reader');
            }}
            className="min-h-[44px] px-3 rounded-xl hover:bg-zinc-100 text-xs font-bold text-zinc-700 flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>新建标签</span>
          </button>

          {openTabs.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setOpenTabIds([]);
                setActiveTabId(null);
              }}
              className="min-h-[44px] px-3 rounded-xl hover:bg-zinc-100 text-xs font-bold text-zinc-700 whitespace-nowrap shrink-0"
            >
              全部关闭
            </button>
          )}

          <button
            type="button"
            onClick={() => setViewMode('reader')}
            className="min-h-[40px] px-4 rounded-full bg-zinc-900 text-white text-xs font-extrabold whitespace-nowrap shrink-0"
          >
            完成
          </button>
        </div>
      </div>
    );
  }

  /* -------------------- Timestamped History Drawer View -------------------- */
  if (viewMode === 'history') {
    return (
      <div className="flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden">
        <div className="bg-white border-b border-zinc-200 shrink-0">
          <PhoneStatusBar timeText={timeText} tone="dark" />
          <div className="h-[50px] px-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setViewMode('tabs')}
              className="min-w-[44px] min-h-[44px] px-2 flex items-center gap-0.5 text-sm font-bold text-zinc-700 hover:bg-zinc-100 rounded-xl whitespace-nowrap shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
              <span>标签页</span>
            </button>
            <h1 className="text-[15px] font-extrabold text-zinc-900 whitespace-nowrap">
              历史足迹 ({history.length})
            </h1>
            <button
              type="button"
              onClick={() => setViewMode('reader')}
              className="min-w-[44px] min-h-[44px] px-2.5 text-xs font-bold text-zinc-700 hover:bg-zinc-100 rounded-xl whitespace-nowrap shrink-0"
            >
              返回浏览
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4 phone-scroll pb-6">
          {groupedHistory.length === 0 ? (
            <div className="bg-white border border-zinc-200 rounded-2xl p-8 text-center text-xs text-zinc-400">
              还没有浏览记录
            </div>
          ) : (
            groupedHistory.map(([dayLabel, items]) => (
              <section key={dayLabel} className="space-y-1.5">
                <div className="px-1 text-xs font-bold text-zinc-400">
                  {dayLabel} · {items.length} 条记录
                </div>
                <div className="bg-white border border-zinc-200 rounded-2xl divide-y divide-zinc-100 overflow-hidden shadow-xs">
                  {items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openItemAsTab(item.id)}
                      className="w-full p-3.5 flex items-center gap-3 text-left hover:bg-zinc-50 transition-colors"
                    >
                      <div className="w-9 h-9 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center justify-center shrink-0">
                        {renderCategoryIcon(item.category)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-bold text-zinc-900 truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-zinc-400 mt-0.5 tabular-nums truncate">
                          {formatClockOnly(item.visitedAt)} · {item.domain} · {item.category}
                        </div>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-zinc-300 shrink-0" />
                    </button>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      </div>
    );
  }

  const isBookmarked = activeTab ? bookmarkIds.includes(activeTab.id) : false;
  const currentFortune = DAILY_FORTUNES[fortuneIdx];
  const currentCapsule = INSPIRATION_CAPSULES[capsuleIdx % INSPIRATION_CAPSULES.length];

  const activePostExtraComments = activeForumPost
    ? userForumComments[activeForumPost.id] || []
    : [];
  const activePostAllComments = activeForumPost
    ? [...activeForumPost.comments, ...activePostExtraComments]
    : [];

  return (
    <div className="flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden">
      {/* Crisp White Browser Chrome */}
      <div className="bg-white border-b border-zinc-200 shrink-0">
        <PhoneStatusBar timeText={timeText} tone="dark" />
        <div className="h-[50px] px-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={
              activeForumPost
                ? () => setActiveForumPost(null)
                : activeTab
                ? () => setActiveTabId(null)
                : onBack
            }
            className="min-w-[44px] min-h-[44px] px-2 flex items-center gap-0.5 text-sm font-bold text-zinc-700 hover:bg-zinc-100 rounded-xl whitespace-nowrap shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
            <span>{activeForumPost || activeTab ? '首页' : '桌面'}</span>
          </button>

          <div className="min-w-0 flex items-center justify-center gap-1.5 text-xs text-zinc-500 font-mono truncate">
            {activeForumPost ? (
              <span className="font-sans font-bold text-zinc-900 truncate">
                {activeForumPost.board}
              </span>
            ) : activeTab ? (
              <>
                <Lock className="w-3 h-3 text-zinc-700 shrink-0" />
                <span className="truncate">{activeTab.domain}</span>
              </>
            ) : (
              <span className="font-sans font-extrabold text-zinc-900 tracking-tight">
                墨迹浏览 · 探索空间
              </span>
            )}
          </div>

          <div className="flex items-center shrink-0">
            {activeTab && !activeForumPost && (
              <button
                type="button"
                aria-label="收藏网页"
                onClick={() => toggleBookmark(activeTab.id)}
                className="w-9 h-9 flex items-center justify-center text-zinc-700 hover:bg-zinc-100 rounded-xl"
              >
                {isBookmarked ? (
                  <BookmarkCheck className="w-4 h-4 text-zinc-950" />
                ) : (
                  <Bookmark className="w-4 h-4" />
                )}
              </button>
            )}
            <button
              type="button"
              aria-label="打开历史足迹"
              onClick={() => setViewMode('history')}
              className="w-9 h-9 flex items-center justify-center text-zinc-600 hover:bg-zinc-100 rounded-xl shrink-0"
            >
              <History className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Reader / Forum Post / Rich Start Page */}
      <div className="flex-1 overflow-y-auto px-3 py-3 phone-scroll">
        {errorMsg && (
          <div className="mb-3 px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100">
            {errorMsg}
          </div>
        )}

        {activeForumPost ? (
          <div className="space-y-3 pb-4">
            <article className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span className="px-2 py-0.5 rounded-md bg-zinc-900 text-white font-bold">
                  {activeForumPost.board}
                </span>
                <span>{activeForumPost.time}</span>
              </div>
              <h2 className="text-[16px] font-extrabold text-zinc-900 leading-snug">
                {activeForumPost.title}
              </h2>
              <div className="text-[11px] font-semibold text-zinc-500">
                楼主：{activeForumPost.author}
              </div>
              <p className="text-[13.5px] text-zinc-700 leading-relaxed whitespace-pre-wrap">
                {activeForumPost.body}
              </p>
              <div className="pt-2 border-t border-zinc-100 flex items-center gap-4 text-xs text-zinc-500">
                <button
                  type="button"
                  onClick={() =>
                    setLikedPostIds((prev) => ({
                      ...prev,
                      [activeForumPost.id]: !prev[activeForumPost.id],
                    }))
                  }
                  className={`flex items-center gap-1 font-bold ${
                    likedPostIds[activeForumPost.id] ? 'text-zinc-950' : 'text-zinc-500'
                  }`}
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${
                      likedPostIds[activeForumPost.id] ? 'fill-zinc-950' : ''
                    }`}
                  />
                  <span>
                    {activeForumPost.likes + (likedPostIds[activeForumPost.id] ? 1 : 0)}
                  </span>
                </button>
                <span className="flex items-center gap-1">
                  <MessageCircle className="w-3.5 h-3.5" />
                  {activeForumPost.replies + activePostExtraComments.length} 回复
                </span>
              </div>
            </article>

            <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3 shadow-xs">
              <div className="text-xs font-extrabold text-zinc-800">
                全部评论 ({activePostAllComments.length})
              </div>
              <div className="divide-y divide-zinc-100">
                {activePostAllComments.map((c, i) => (
                  <div key={i} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-zinc-800">{c.user}</span>
                      <span className="text-zinc-400">{c.time}</span>
                    </div>
                    <p className="text-xs text-zinc-600 leading-relaxed">{c.text}</p>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddForumReply} className="pt-2 border-t border-zinc-100 flex items-center gap-2">
                <input
                  type="text"
                  value={forumReplyInput}
                  onChange={(e) => setForumReplyInput(e.target.value)}
                  placeholder="发一条友善的跟帖评论…"
                  className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400"
                />
                <button
                  type="submit"
                  disabled={!forumReplyInput.trim()}
                  className="h-9 px-3 rounded-xl bg-zinc-900 disabled:opacity-35 text-white text-xs font-bold flex items-center gap-1 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>回复</span>
                </button>
              </form>
            </div>
          </div>
        ) : activeTab ? (
          <div className="space-y-4 pb-4">
            {/* Editorial Reader Controls (Paper Tone & Font Size) */}
            <div className="bg-white border border-zinc-200 rounded-2xl px-3 py-2 flex items-center justify-between gap-2 shadow-2xs">
              <div className="flex items-center gap-1">
                {(['white', 'mist', 'ink'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setReaderTheme(t)}
                    className={`px-2 py-1 rounded-lg text-[10.5px] font-bold border transition-colors ${
                      readerTheme === t
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-zinc-50 text-zinc-600 border-zinc-200'
                    }`}
                  >
                    {t === 'white' ? '纸白' : t === 'mist' ? '雾灰' : '曜黑'}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                <Type className="w-3.5 h-3.5 text-zinc-400 mr-0.5" />
                {(['sm', 'md', 'lg'] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setReaderFontSize(sz)}
                    className={`w-6 h-6 rounded-lg text-[10.5px] font-bold border transition-colors ${
                      readerFontSize === sz
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-zinc-50 text-zinc-600 border-zinc-200'
                    }`}
                  >
                    {sz === 'sm' ? '小' : sz === 'md' ? '中' : '大'}
                  </button>
                ))}
              </div>
            </div>

            <article
              className={`rounded-2xl p-5 space-y-4 shadow-xs border transition-colors ${
                readerTheme === 'ink'
                  ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
                  : readerTheme === 'mist'
                  ? 'bg-[#EAECEF] border-zinc-300 text-zinc-900'
                  : 'bg-white border-zinc-200 text-zinc-900'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`flex items-center gap-2 text-xs tabular-nums min-w-0 ${
                    readerTheme === 'ink' ? 'text-zinc-400' : 'text-zinc-500'
                  }`}
                >
                  {renderCategoryIcon(activeTab.category)}
                  <span className="font-semibold shrink-0">{activeTab.category}</span>
                  <span>·</span>
                  <span className="shrink-0">{formatClockOnly(activeTab.visitedAt)}</span>
                  <span>·</span>
                  <span className="truncate">{activeTab.durationLabel}</span>
                </div>
                <button
                  type="button"
                  onClick={() => toggleBookmark(activeTab.id)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 shrink-0 ${
                    readerTheme === 'ink'
                      ? 'border-zinc-700 text-zinc-200 hover:bg-zinc-900'
                      : 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                  }`}
                >
                  {isBookmarked ? (
                    <>
                      <BookmarkCheck className="w-3.5 h-3.5" />
                      <span>已收藏</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>收藏</span>
                    </>
                  )}
                </button>
              </div>

              <h2 className="text-lg font-extrabold leading-snug text-balance">
                {activeTab.title}
              </h2>

              <div
                className={`border rounded-xl p-3.5 text-xs leading-relaxed ${
                  readerTheme === 'ink'
                    ? 'bg-zinc-900 border-zinc-800 text-zinc-300'
                    : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                }`}
              >
                {activeTab.summary}
              </div>

              <div className="space-y-3">
                {activeTab.content.split(/\n{2,}/).map((block, idx) => {
                  const trimmed = block.trim();
                  if (!trimmed) return null;
                  const lines = trimmed.split('\n');
                  const firstLine = lines[0] || '';
                  const isSection = /^【[^】]+】/.test(firstLine);
                  const bodyTextClass =
                    readerFontSize === 'sm'
                      ? 'text-[12.5px]'
                      : readerFontSize === 'lg'
                      ? 'text-[15px]'
                      : 'text-[13.5px]';
                  if (isSection && lines.length > 1) {
                    return (
                      <div key={idx} className="space-y-1.5">
                        <h3 className={`${bodyTextClass} font-extrabold`}>{firstLine}</h3>
                        <p
                          className={`${bodyTextClass} leading-relaxed whitespace-pre-wrap ${
                            readerTheme === 'ink' ? 'text-zinc-300' : 'text-zinc-700'
                          }`}
                        >
                          {lines.slice(1).join('\n')}
                        </p>
                      </div>
                    );
                  }
                  return (
                    <p
                      key={idx}
                      className={`${bodyTextClass} leading-relaxed whitespace-pre-wrap ${
                        isSection
                          ? 'font-extrabold'
                          : readerTheme === 'ink'
                          ? 'text-zinc-200'
                          : 'text-zinc-800'
                      }`}
                    >
                      {trimmed}
                    </p>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-2">
                <span className="text-[11px] text-zinc-400">想看更多延伸细节？</span>
                <button
                  type="button"
                  disabled={loadingSearch}
                  onClick={() => visitQuery(`${activeTab.title} 深入解读`)}
                  className="px-3 py-1.5 rounded-xl bg-zinc-900 text-white text-[11px] font-bold flex items-center gap-1 disabled:opacity-50"
                >
                  {loadingSearch ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3" />
                  )}
                  <span>AI 延伸搜一搜</span>
                </button>
              </div>
            </article>

            <div className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2.5 shadow-xs">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-zinc-700">顺手再看一页</span>
                <button
                  type="button"
                  onClick={() => setViewMode('tabs')}
                  className="text-zinc-500 hover:text-zinc-900 font-bold whitespace-nowrap"
                >
                  管理全部标签 ({openTabs.length})
                </button>
              </div>
              <div className="divide-y divide-zinc-100">
                {history
                  .filter((item) => item.id !== activeTab.id)
                  .slice(0, 3)
                  .map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openItemAsTab(item.id)}
                      className="w-full py-2.5 flex items-center justify-between gap-2 text-left hover:opacity-80"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-zinc-900 truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-zinc-400 mt-0.5 truncate">
                          {item.domain} · {formatClockOnly(item.visitedAt)}
                        </div>
                      </div>
                      <ArrowUpRight className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                    </button>
                  ))}
              </div>
            </div>
          </div>
        ) : (
          /* Textured Monochrome Start Page: Explore | Forum | Bookmarks | Tools */
          <div className="space-y-3.5 pb-4">
            {/* Editorial Black Header Card: Daily Fortune + Quick Shortcuts */}
            <div className="bg-zinc-950 text-white border border-zinc-800 rounded-2xl p-4 space-y-3 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-white text-zinc-950 text-[10.5px] font-extrabold tracking-tight">
                    今日签 · {currentFortune.level}
                  </span>
                  <span className="text-[10.5px] text-zinc-400">{currentFortune.lucky}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFortuneIdx((i) => (i + 1) % DAILY_FORTUNES.length)}
                  className="text-[11px] font-bold text-zinc-300 hover:text-white underline underline-offset-2"
                >
                  换一签
                </button>
              </div>
              <p className="text-xs text-zinc-200 leading-relaxed font-medium">
                {currentFortune.text}
              </p>
            </div>

            {/* 8 Textured Monochrome Quick Site Shortcuts */}
            <div className="bg-white border border-zinc-200 rounded-2xl p-3 shadow-2xs">
              <div className="grid grid-cols-4 gap-2">
                {QUICK_SITES.map((site) => {
                  const Icon = site.icon;
                  const article = QUICK_PORTAL_ARTICLES[site.key];
                  return (
                    <button
                      key={site.key}
                      type="button"
                      onClick={() => article && openBuiltinArticle(article)}
                      className="flex flex-col items-center gap-1.5 py-2 rounded-xl hover:bg-zinc-50 active:scale-[0.97] transition-all"
                    >
                      <span
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center shadow-2xs ${site.color}`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="text-[10.5px] font-semibold text-zinc-800 truncate max-w-full">
                        {site.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4-Section Left-to-Right Black / Gray / White Switcher */}
            <div className="grid grid-cols-4 gap-1 bg-zinc-200 p-1 rounded-xl border border-zinc-300 shadow-2xs">
              {[
                { id: 'explore' as const, label: '探索' },
                { id: 'forum' as const, label: '热搜帖' },
                { id: 'bookmarks' as const, label: `书签(${bookmarkedItems.length})` },
                { id: 'tools' as const, label: '趣味箱' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setHomeTab(t.id)}
                  className={`h-8 rounded-lg text-[11.5px] font-bold transition-colors ${
                    homeTab === t.id
                      ? 'bg-zinc-950 text-white shadow-xs'
                      : 'bg-white text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {homeTab === 'explore' && (
              <>
                <div className="bg-white border border-zinc-200 rounded-3xl p-4 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-zinc-900 shrink-0">
                      <Compass className="w-4 h-4 text-zinc-700" />
                      <h2 className="text-sm font-extrabold">精选专题杂志</h2>
                    </div>
                    <span className="text-[10.5px] text-zinc-400">点击即看正文</span>
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 phone-scroll">
                    {EXPLORE_CATS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setExploreCat(c)}
                        className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold whitespace-nowrap shrink-0 border transition-colors ${
                          exploreCat === c
                            ? 'bg-zinc-950 text-white border-zinc-950'
                            : 'bg-zinc-100 text-zinc-700 border-zinc-200 hover:bg-zinc-200'
                        }`}
                      >
                        {c}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {filteredChannels.map((ch) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => openBuiltinArticle(ch)}
                        className="p-3 rounded-2xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-200/80 text-left space-y-1.5 transition-colors active:scale-[0.98]"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="inline-block px-1.5 py-0.5 rounded bg-white border border-zinc-200 text-[9.5px] font-bold text-zinc-500 truncate">
                            {ch.tag}
                          </span>
                          <span className="text-[9.5px] text-zinc-400 shrink-0">{ch.readTime}</span>
                        </div>
                        <div className="text-xs font-bold text-zinc-900 leading-snug line-clamp-2">
                          {ch.title}
                        </div>
                        <div className="text-[10.5px] text-zinc-400 line-clamp-2">{ch.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {history.length > 0 && (
                  <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-2 shadow-xs">
                    <div className="text-xs font-bold text-zinc-500">最近常看</div>
                    <div className="divide-y divide-zinc-100">
                      {history.slice(0, 4).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => openItemAsTab(item.id)}
                          className="w-full py-2.5 flex items-center justify-between gap-2 text-left"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-zinc-900 truncate">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-zinc-400 truncate">
                              {item.domain} · {formatClockOnly(item.visitedAt)}
                            </div>
                          </div>
                          <ArrowUpRight className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {homeTab === 'forum' && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 phone-scroll">
                  {FORUM_BOARDS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setForumBoard(b)}
                      className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold whitespace-nowrap shrink-0 border transition-colors ${
                        forumBoard === b
                          ? 'bg-zinc-900 text-white border-zinc-900'
                          : 'bg-white text-zinc-600 border-zinc-200'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>

                {filteredForumPosts.map((post) => {
                  const extraCount = (userForumComments[post.id] || []).length;
                  return (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => setActiveForumPost(post)}
                      className="w-full bg-white border border-zinc-200 rounded-2xl p-4 text-left space-y-2 shadow-xs hover:border-zinc-300 transition-colors"
                    >
                      <div className="flex items-center justify-between text-[10.5px]">
                        <span className="flex items-center gap-1 font-bold text-zinc-700">
                          {post.hot && <Flame className="w-3 h-3 text-zinc-900" />}
                          {post.board}
                        </span>
                        <span className="text-zinc-400">{post.time}</span>
                      </div>
                      <div className="text-[13.5px] font-extrabold text-zinc-900 leading-snug">
                        {post.title}
                      </div>
                      <p className="text-xs text-zinc-500 line-clamp-2 leading-relaxed">
                        {post.body}
                      </p>
                      <div className="flex items-center justify-between text-[11px] text-zinc-400 pt-1">
                        <span>@{post.author}</span>
                        <span className="flex items-center gap-3 tabular-nums">
                          <span className="flex items-center gap-0.5">
                            <Heart className="w-3 h-3" />{' '}
                            {post.likes + (likedPostIds[post.id] ? 1 : 0)}
                          </span>
                          <span className="flex items-center gap-0.5">
                            <MessageCircle className="w-3 h-3" /> {post.replies + extraCount}
                          </span>
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {homeTab === 'bookmarks' && (
              <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3 shadow-xs">
                <div className="flex items-center gap-2 text-zinc-900">
                  <BookmarkCheck className="w-5 h-5 text-zinc-900" />
                  <h2 className="text-base font-extrabold">我的网页书签</h2>
                </div>
                {bookmarkedItems.length === 0 ? (
                  <p className="text-xs text-zinc-400 py-6 text-center">
                    暂无收藏的网页，打开任意文章点击右上角书签即可加入收藏。
                  </p>
                ) : (
                  <div className="divide-y divide-zinc-100">
                    {bookmarkedItems.map((item) => (
                      <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => openItemAsTab(item.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="text-xs font-bold text-zinc-900 truncate">{item.title}</div>
                          <div className="text-[10.5px] text-zinc-400 truncate">
                            {item.domain} · {item.category}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleBookmark(item.id)}
                          className="p-1.5 text-zinc-400 hover:text-zinc-900 shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {homeTab === 'tools' && (
              <div className="space-y-3">
                {/* Fun Tool 1: Grayscale Trivia & Brain-Teaser Challenge */}
                {(() => {
                  const q = BROWSER_QUIZ_BANK[quizIdx % BROWSER_QUIZ_BANK.length];
                  return (
                    <div className="bg-zinc-200 text-zinc-800 border border-zinc-300 rounded-2xl p-4 space-y-2.5 shadow-2xs">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-zinc-700">
                          <HelpCircle className="w-4 h-4 text-zinc-600" />
                          <h3 className="text-sm font-extrabold">每日脑洞小测 · {q.category}</h3>
                        </div>
                        <span className="text-[10.5px] font-mono text-zinc-500 tabular-nums">
                          连对 {quizStreak}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-800 font-semibold leading-relaxed">
                        {q.question}
                      </p>
                      <div className="space-y-1.5">
                        {q.options.map((opt, idx) => {
                          const answered = quizPickedIdx !== null;
                          const isCorrect = idx === q.answerIndex;
                          const isPicked = quizPickedIdx === idx;
                          return (
                            <button
                              key={idx}
                              type="button"
                              disabled={answered}
                              onClick={() => {
                                setQuizPickedIdx(idx);
                                if (idx === q.answerIndex) {
                                  setQuizStreak((s) => s + 1);
                                } else {
                                  setQuizStreak(0);
                                }
                              }}
                              className={`w-full px-3 py-2 rounded-xl border text-left text-xs font-semibold transition-colors flex items-center justify-between gap-2 ${
                                !answered
                                  ? 'bg-zinc-100 border-zinc-300 text-zinc-700 hover:bg-zinc-300/60'
                                  : isCorrect
                                  ? 'bg-zinc-600 text-zinc-50 border-zinc-600 font-extrabold'
                                  : isPicked
                                  ? 'bg-zinc-300/60 border-zinc-300 text-zinc-500 line-through'
                                  : 'bg-zinc-100/70 border-zinc-300/70 text-zinc-400'
                              }`}
                            >
                              <span>{opt}</span>
                              {answered && isCorrect && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-zinc-100 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                      {quizPickedIdx !== null && (
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="text-[11px] text-zinc-600 leading-snug flex-1">
                            {q.note}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setQuizIdx((i) => i + 1);
                              setQuizPickedIdx(null);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-zinc-600 hover:bg-zinc-700 text-zinc-100 text-[11px] font-extrabold shrink-0"
                          >
                            下一题
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Fun Tool 2: Coin Flip & Lucky Dice */}
                <div className="bg-zinc-200 border border-zinc-300 rounded-2xl p-4 space-y-2.5 shadow-2xs">
                  <div className="flex items-center gap-2 text-zinc-700">
                    <Coins className="w-4 h-4 text-zinc-600" />
                    <h3 className="text-sm font-extrabold">硬币正反面 &amp; 幸运骰子</h3>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setCoinFace(Math.random() < 0.5 ? '正面' : '反面')}
                      className="h-11 rounded-xl bg-zinc-600 hover:bg-zinc-700 text-zinc-100 text-xs font-extrabold flex items-center justify-center gap-1.5"
                    >
                      <Coins className="w-3.5 h-3.5" />
                      <span>{coinFace ? `硬币：${coinFace}` : '抛一枚硬币'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDicePoint(1 + Math.floor(Math.random() * 6))}
                      className="h-11 rounded-xl bg-zinc-300 hover:bg-zinc-400/60 border border-zinc-400/60 text-zinc-700 text-xs font-extrabold flex items-center justify-center gap-1.5"
                    >
                      <Dices className="w-3.5 h-3.5" />
                      <span>{dicePoint ? `掷出 ${dicePoint} 点` : '掷一颗骰子'}</span>
                    </button>
                  </div>
                </div>

                {/* Fun Tool 3: Persistent Quick Notes */}
                <div className="bg-zinc-200 border border-zinc-300 rounded-2xl p-4 space-y-2.5 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-zinc-700">
                      <StickyNote className="w-4 h-4 text-zinc-600" />
                      <h3 className="text-sm font-extrabold">随手灵感便签</h3>
                    </div>
                    <span className="text-[10.5px] text-zinc-500 tabular-nums">
                      {quickNotes.length} 条
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const clean = noteInput.trim();
                          if (!clean) return;
                          setQuickNotes((prev) => [
                            { id: `note_${Date.now()}`, text: clean, createdAt: Date.now() },
                            ...prev,
                          ]);
                          setNoteInput('');
                        }
                      }}
                      placeholder="随手记一句灵感、待办或台词…"
                      className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-zinc-100 border border-zinc-300 text-xs text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-500"
                    />
                    <button
                      type="button"
                      disabled={!noteInput.trim()}
                      onClick={() => {
                        const clean = noteInput.trim();
                        if (!clean) return;
                        setQuickNotes((prev) => [
                          { id: `note_${Date.now()}`, text: clean, createdAt: Date.now() },
                          ...prev,
                        ]);
                        setNoteInput('');
                      }}
                      className="h-9 px-3 rounded-xl bg-zinc-600 hover:bg-zinc-700 disabled:opacity-40 text-zinc-100 text-xs font-bold shrink-0"
                    >
                      记下
                    </button>
                  </div>
                  {quickNotes.length > 0 && (
                    <div className="divide-y divide-zinc-300/70 max-h-36 overflow-y-auto phone-scroll">
                      {quickNotes.map((n) => (
                        <div key={n.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                          <span className="text-zinc-700 flex-1 break-words">{n.text}</span>
                          <button
                            type="button"
                            aria-label="删除便签"
                            onClick={() =>
                              setQuickNotes((prev) => prev.filter((item) => item.id !== n.id))
                            }
                            className="p-1 text-zinc-500 hover:text-zinc-800 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Tool 4: Grayscale Daily Mood Card */}
                <div className="bg-zinc-200 border border-zinc-300 rounded-2xl p-4 space-y-2.5 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-zinc-700">
                      <Sparkles className="w-4 h-4 text-zinc-600" />
                      <h3 className="text-sm font-extrabold">今日灵感灰阶卡片</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCapsuleIdx((i) => (i + 1) % INSPIRATION_CAPSULES.length)}
                      className="text-[11px] font-bold text-zinc-600 hover:text-zinc-800"
                    >
                      换一张
                    </button>
                  </div>
                  <div className="flex items-center gap-3 rounded-xl bg-zinc-100 border border-zinc-300 p-3">
                    <span className="w-9 h-9 rounded-lg shrink-0 bg-zinc-600 text-zinc-100 text-[10px] font-extrabold flex items-center justify-center">
                      No.{(capsuleIdx % INSPIRATION_CAPSULES.length) + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-extrabold text-zinc-800">
                        {currentCapsule.name}
                      </div>
                      <p className="text-[11px] text-zinc-600 leading-snug mt-0.5">
                        {currentCapsule.quote}
                      </p>
                      <div className="text-[10.5px] font-bold text-zinc-600 mt-1">
                        小建议：{currentCapsule.action}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Tool 5: Decision Picker */}
                <div className="bg-zinc-200 border border-zinc-300 rounded-2xl p-4 space-y-3 shadow-2xs">
                  <div className="flex items-center gap-2 text-zinc-700">
                    <Dices className="w-4 h-4 text-zinc-600" />
                    <h3 className="text-sm font-extrabold">帮我做决定抽签器</h3>
                  </div>
                  <textarea
                    rows={2}
                    value={customOptionsInput}
                    onChange={(e) => setCustomOptionsInput(e.target.value)}
                    placeholder="用顿号或逗号隔开可选项…"
                    className="w-full rounded-xl bg-zinc-100 border border-zinc-300 p-2.5 text-xs text-zinc-700 focus:outline-none focus:border-zinc-500"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1 rounded-xl bg-zinc-300/70 border border-zinc-300 px-3 py-2 text-xs font-extrabold text-zinc-700 truncate">
                      {chosenResult ? `选中：${chosenResult}` : '点击右侧按钮帮你选'}
                    </div>
                    <button
                      type="button"
                      onClick={handleSpinDecision}
                      className="h-9 px-4 rounded-xl bg-zinc-600 hover:bg-zinc-700 text-zinc-100 text-xs font-extrabold shrink-0"
                    >
                      {spinningChoice ? '抽签中…' : '抽一个'}
                    </button>
                  </div>
                </div>

                {/* Tool 6: Countdown Calculator */}
                <div className="bg-zinc-200 border border-zinc-300 rounded-2xl p-4 space-y-2.5 shadow-2xs">
                  <div className="flex items-center gap-2 text-zinc-700">
                    <CalendarHeart className="w-4 h-4 text-zinc-600" />
                    <h3 className="text-sm font-extrabold">纪念日 / 倒数日计算</h3>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={countdownLabel}
                      onChange={(e) => setCountdownLabel(e.target.value)}
                      className="h-9 px-3 rounded-xl bg-zinc-100 border border-zinc-300 text-xs text-zinc-700 focus:outline-none"
                    />
                    <input
                      type="date"
                      value={targetDateStr}
                      onChange={(e) => setTargetDateStr(e.target.value)}
                      className="h-9 px-2.5 rounded-xl bg-zinc-100 border border-zinc-300 text-xs text-zinc-700 tabular-nums focus:outline-none"
                    />
                  </div>
                  <div className="rounded-xl bg-zinc-100 border border-zinc-300 px-3 py-2 text-xs text-zinc-600 flex items-center justify-between">
                    <span className="truncate">{countdownLabel || '目标日期'}</span>
                    <span className="font-extrabold text-zinc-700 tabular-nums shrink-0">
                      {countdownDays === 0
                        ? '就是今天！'
                        : countdownDays > 0
                        ? `还有 ${countdownDays} 天`
                        : `已过去 ${Math.abs(countdownDays)} 天`}
                    </span>
                  </div>
                </div>

                {/* Tool 7: Focus Timer */}
                <div className="bg-zinc-200 border border-zinc-300 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-2xs">
                  <div>
                    <div className="flex items-center gap-1.5 text-zinc-700">
                      <Timer className="w-4 h-4 text-zinc-600" />
                      <h3 className="text-sm font-extrabold">专注倒计时</h3>
                    </div>
                    <div className="text-2xl font-extrabold text-zinc-700 tabular-nums mt-1">
                      {String(Math.floor(focusSecLeft / 60)).padStart(2, '0')}:
                      {String(focusSecLeft % 60).padStart(2, '0')}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFocusRunning((v) => !v)}
                      className="w-10 h-10 rounded-xl bg-zinc-600 hover:bg-zinc-700 text-zinc-100 flex items-center justify-center"
                    >
                      {focusRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFocusRunning(false);
                        setFocusSecLeft(25 * 60);
                      }}
                      className="w-10 h-10 rounded-xl bg-zinc-300 hover:bg-zinc-400/60 border border-zinc-400/60 text-zinc-700 flex items-center justify-center"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Tool 8: Quick AA Split Calculator */}
                <div className="bg-zinc-200 border border-zinc-300 rounded-2xl p-4 space-y-2.5 shadow-2xs">
                  <div className="flex items-center gap-2 text-zinc-700">
                    <Calculator className="w-4 h-4 text-zinc-600" />
                    <h3 className="text-sm font-extrabold">聚餐 AA 分账计算</h3>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={0}
                      value={splitTotal}
                      onChange={(e) => setSplitTotal(e.target.value)}
                      placeholder="总金额"
                      className="h-9 px-3 rounded-xl bg-zinc-100 border border-zinc-300 text-xs text-zinc-700 tabular-nums focus:outline-none"
                    />
                    <input
                      type="number"
                      min={1}
                      value={splitPeople}
                      onChange={(e) => setSplitPeople(e.target.value)}
                      placeholder="人数"
                      className="h-9 px-3 rounded-xl bg-zinc-100 border border-zinc-300 text-xs text-zinc-700 tabular-nums focus:outline-none"
                    />
                  </div>
                  <div className="rounded-xl bg-zinc-300/70 border border-zinc-300 px-3 py-2 text-xs text-zinc-700 flex items-center justify-between">
                    <span>人均应付</span>
                    <span className="font-extrabold tabular-nums">¥{perPersonAmount}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom White Browser Toolbar */}
      <div className="bg-white border-t border-zinc-200 px-2.5 py-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="回到浏览器首页"
            onClick={() => {
              setActiveTabId(null);
              setActiveForumPost(null);
            }}
            className="w-10 h-10 rounded-xl hover:bg-zinc-100 text-zinc-600 flex items-center justify-center shrink-0"
          >
            <Home className="w-4 h-4" />
          </button>

          <form onSubmit={handleSearchSubmit} className="flex-1 min-w-0">
            <div className="h-10 flex items-center gap-2 bg-zinc-100 rounded-full px-3 border border-zinc-200 focus-within:border-zinc-400 focus-within:bg-white transition-colors">
              <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="搜索话题、攻略或输入任何问题…"
                className="flex-1 min-w-0 bg-transparent text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
              />
              {loadingSearch ? (
                <Loader2 className="w-3.5 h-3.5 text-zinc-500 animate-spin shrink-0" />
              ) : (
                searchInput.trim() && (
                  <button
                    type="submit"
                    className="text-[11px] font-extrabold text-zinc-900 whitespace-nowrap shrink-0"
                  >
                    前往
                  </button>
                )
              )}
            </div>
          </form>

          <button
            type="button"
            aria-label="新建标签页"
            onClick={() => {
              setActiveTabId(null);
              setActiveForumPost(null);
            }}
            className="w-10 h-10 rounded-xl hover:bg-zinc-100 text-zinc-600 flex items-center justify-center shrink-0"
          >
            <Plus className="w-4 h-4" />
          </button>

          <button
            type="button"
            aria-label={`打开标签切换视图，当前 ${openTabs.length} 个标签`}
            onClick={() => setViewMode('tabs')}
            className="w-10 h-10 rounded-xl hover:bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0"
          >
            <span className="w-[22px] h-[22px] rounded-[6px] border-[1.75px] border-zinc-600 text-[11px] font-extrabold tabular-nums flex items-center justify-center leading-none">
              {openTabs.length}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
