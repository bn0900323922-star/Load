import React, { useEffect, useRef, useState } from 'react';
import {
  Send,
  X,
  CheckCircle2,
  Headset,
  ArrowLeftRight,
  ShoppingBag,
} from 'lucide-react';
import {
  BankServiceCardPayload,
  BankServiceMessage,
  BankServiceState,
  FamilyCardInfo,
  ShopOrder,
  WalletTransaction,
} from '../../types';
import { playDingDingChime, playWechatSendChime } from '../../utils/sound';
import { BankServiceCardRenderer } from './ChatCardRenderer';
import { AvatarImg } from '../AvatarImg';

export type RechargeTarget = 'wallet' | 'family_card' | 'self_card';

interface BankServicePanelProps {
  walletBalance: number;
  familyCard?: FamilyCardInfo;
  walletTransactions: WalletTransaction[];
  shopOrders?: ShopOrder[];
  loadDisplayName?: string;
  userAvatar?: string;
  userName?: string;
  bankService: BankServiceState;
  onUpdateBankService: (next: BankServiceState) => void;
  onBankRecharge: (target: RechargeTarget, amount: number) => void;
  onBankUnbindFamilyCard: () => void;
  onBankRebindFamilyCard: () => void;
}

const BANK_OPENING_TEXT =
  '你好，请问要办理什么业务呢？\n我们的服务有：充值、解绑亲属卡、查询转账记录、查询购买记录';

function getTodayDateStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatClock(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatFullDateTime(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes()
  ).padStart(2, '0')}`;
}

const TARGET_LABELS: Record<RechargeTarget, string> = {
  wallet: '零钱包',
  family_card: '亲属卡',
  self_card: '自己的银行卡',
};

const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;
const QUERY_WAIT_MS = 7_000;

export const BankServicePanel: React.FC<BankServicePanelProps> = ({
  familyCard,
  walletTransactions,
  shopOrders = [],
  loadDisplayName = 'Load',
  userAvatar = '',
  userName = '我',
  bankService,
  onUpdateBankService,
  onBankRecharge,
  onBankUnbindFamilyCard,
  onBankRebindFamilyCard,
}) => {
  const [input, setInput] = useState('');
  const [showRechargeModal, setShowRechargeModal] = useState(false);
  const [rechargeTarget, setRechargeTarget] = useState<RechargeTarget>('wallet');
  const [rechargeAmountStr, setRechargeAmountStr] = useState('');
  const [rechargeError, setRechargeError] = useState('');
  const [detailCard, setDetailCard] = useState<BankServiceCardPayload | null>(null);

  const listEndRef = useRef<HTMLDivElement>(null);
  const latestBankRef = useRef(bankService);
  latestBankRef.current = bankService;
  const latestTxRef = useRef(walletTransactions);
  latestTxRef.current = walletTransactions;
  const latestOrdersRef = useRef(shopOrders);
  latestOrdersRef.current = shopOrders;

  const purchaseTimerRef = useRef<number | null>(null);
  const transferTimerRef = useRef<number | null>(null);
  const queryBusyRef = useRef<{ transfer: boolean; purchase: boolean }>({
    transfer: false,
    purchase: false,
  });

  const todayStr = getTodayDateStr();
  const todayUsedCount =
    bankService.dailyRechargeDate === todayStr ? bankService.dailyRechargeCount : 0;
  const remainingToday = Math.max(0, 2 - todayUsedCount);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [bankService.messages.length]);

  // Seed opening message strictly ONCE if messages array is empty
  useEffect(() => {
    if (bankService.messages.length === 0) {
      onUpdateBankService({
        ...bankService,
        messages: [
          {
            id: 'bank_init_0',
            sender: 'service',
            text: BANK_OPENING_TEXT,
            timestamp: Date.now(),
          },
        ],
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    return () => {
      if (purchaseTimerRef.current) window.clearTimeout(purchaseTimerRef.current);
      if (transferTimerRef.current) window.clearTimeout(transferTimerRef.current);
    };
  }, []);

  const appendMessages = (
    msgs: BankServiceMessage[],
    extra?: Partial<Pick<BankServiceState, 'dailyRechargeDate' | 'dailyRechargeCount'>>
  ) => {
    const cur = latestBankRef.current;
    const next: BankServiceState = {
      dailyRechargeDate: extra?.dailyRechargeDate ?? cur.dailyRechargeDate,
      dailyRechargeCount: extra?.dailyRechargeCount ?? cur.dailyRechargeCount,
      messages: [...cur.messages, ...msgs],
    };
    latestBankRef.current = next;
    onUpdateBankService(next);
  };

  const handleConfirmRecharge = () => {
    setRechargeError('');
    const amt = Number(rechargeAmountStr);
    if (!Number.isFinite(amt) || amt <= 0) {
      setRechargeError('请输入大于 0 的有效金额。');
      return;
    }
    if (amt > 150000) {
      setRechargeError('单次充值金额不能超过 ¥150,000.00（15万）。');
      return;
    }
    if (todayUsedCount >= 2) {
      setRechargeError('今日转账/充值次数已达上限（2次/天），请明日再试。');
      return;
    }

    const rounded = Number(amt.toFixed(2));
    const nextCount = todayUsedCount + 1;
    const remAfter = Math.max(0, 2 - nextCount);
    const nowTs = Date.now();
    const targetLabel = TARGET_LABELS[rechargeTarget];

    onBankRecharge(rechargeTarget, rounded);
    playDingDingChime();
    setShowRechargeModal(false);
    setRechargeAmountStr('');

    const invoiceNo = `INV${String(nowTs).slice(-8)}`;
    const orderNo = `BK${nowTs}`;

    const userMsg: BankServiceMessage = {
      id: `bk_u_${nowTs}`,
      sender: 'user',
      text: `充值 ¥${rounded.toFixed(2)} 到「${targetLabel}」`,
      timestamp: nowTs,
    };

    const replyText =
      remAfter === 1
        ? `您的「${targetLabel}」已成功充值 ¥${rounded.toFixed(2)}，今日还剩余 1 次转账机会。`
        : `您的「${targetLabel}」已成功充值 ¥${rounded.toFixed(2)}，今日 2 次转账机会已使用完毕。`;

    const serviceMsg: BankServiceMessage = {
      id: `bk_s_${nowTs + 1}`,
      sender: 'service',
      text: replyText,
      timestamp: nowTs + 1,
      card: {
        kind: 'bank_receipt',
        amount: rounded,
        targetLabel,
        invoiceNo,
        orderNo,
        paidAt: nowTs,
        dailyRemainingCount: remAfter,
      },
    };

    appendMessages([userMsg, serviceMsg], {
      dailyRechargeDate: todayStr,
      dailyRechargeCount: nextCount,
    });
  };

  const handleRequestUnbindAsk = (userText: string) => {
    playWechatSendChime();
    const nowTs = Date.now();
    if (!familyCard?.bound) {
      appendMessages([
        { id: `bk_u_${nowTs}`, sender: 'user', text: userText, timestamp: nowTs },
        {
          id: `bk_s_${nowTs + 1}`,
          sender: 'service',
          text: '您名下的亲属卡当前已是未绑定状态，无需重复解绑。',
          timestamp: nowTs + 1,
        },
      ]);
      return;
    }

    appendMessages([
      {
        id: `bk_u_unbind_ask_${nowTs}`,
        sender: 'user',
        text: userText,
        timestamp: nowTs,
      },
      {
        id: `bk_s_unbind_ask_${nowTs + 1}`,
        sender: 'service',
        text: '请确认是否要解绑当前亲属卡？注意：解绑后需要等待 48 小时（2天）冷却时间才可重新绑定。',
        timestamp: nowTs + 1,
        card: {
          kind: 'bank_unbind_confirm',
          cooldownHours: 48,
          confirmResolved: false,
        },
      },
    ]);
  };

  const handleConfirmUnbindCard = (msgId: string, confirmed: boolean) => {
    playWechatSendChime();
    const nowTs = Date.now();
    const updatedMessages = latestBankRef.current.messages.map((m) =>
      m.id === msgId && m.card?.kind === 'bank_unbind_confirm'
        ? { ...m, card: { ...m.card, confirmResolved: true } }
        : m
    );

    if (confirmed && familyCard?.bound) {
      onBankUnbindFamilyCard();
      const nextState: BankServiceState = {
        ...latestBankRef.current,
        messages: [
          ...updatedMessages,
          {
            id: `bk_u_unbind_yes_${nowTs}`,
            sender: 'user',
            text: '确认解绑亲属卡',
            timestamp: nowTs,
          },
          {
            id: `bk_s_unbind_yes_${nowTs + 1}`,
            sender: 'service',
            text: '亲属卡已为您解绑。解绑后需冷却 48 小时（2天），冷却结束后方可重新绑定。',
            timestamp: nowTs + 1,
          },
        ],
      };
      latestBankRef.current = nextState;
      onUpdateBankService(nextState);
    } else {
      const nextState: BankServiceState = {
        ...latestBankRef.current,
        messages: [
          ...updatedMessages,
          {
            id: `bk_u_unbind_no_${nowTs}`,
            sender: 'user',
            text: '先不解绑了',
            timestamp: nowTs,
          },
          {
            id: `bk_s_unbind_no_${nowTs + 1}`,
            sender: 'service',
            text: '已取消本次解绑操作，您的亲属卡可继续正常使用。',
            timestamp: nowTs + 1,
          },
        ],
      };
      latestBankRef.current = nextState;
      onUpdateBankService(nextState);
    }
  };

  const handleRebindAction = (userText: string) => {
    playWechatSendChime();
    const nowTs = Date.now();
    if (familyCard?.bound) {
      appendMessages([
        { id: `bk_u_${nowTs}`, sender: 'user', text: userText, timestamp: nowTs },
        {
          id: `bk_s_${nowTs + 1}`,
          sender: 'service',
          text: '您的亲属卡当前已是绑定状态。',
          timestamp: nowTs + 1,
        },
      ]);
      return;
    }

    const unboundAt = familyCard?.unboundAt || 0;
    const elapsed = nowTs - unboundAt;
    if (unboundAt > 0 && elapsed < TWO_DAYS_MS) {
      const remainMs = TWO_DAYS_MS - elapsed;
      const totalHours = Math.floor(remainMs / (60 * 60 * 1000));
      const days = Math.floor(totalHours / 24);
      const hours = totalHours % 24;
      const mins = Math.max(1, Math.ceil((remainMs % (60 * 60 * 1000)) / 60000));
      appendMessages([
        { id: `bk_u_rebind_${nowTs}`, sender: 'user', text: userText, timestamp: nowTs },
        {
          id: `bk_s_rebind_${nowTs + 1}`,
          sender: 'service',
          text: `亲属卡解绑后需冷却 48 小时（2天）才可重新绑定，当前仍剩余 ${days} 天 ${hours} 小时 ${mins} 分钟。`,
          timestamp: nowTs + 1,
        },
      ]);
      return;
    }

    onBankRebindFamilyCard();
    appendMessages([
      { id: `bk_u_rebind_${nowTs}`, sender: 'user', text: userText, timestamp: nowTs },
      {
        id: `bk_s_rebind_${nowTs + 1}`,
        sender: 'service',
        text: '您的亲属卡已重新绑定成功，当前可正常使用额度进行消费。',
        timestamp: nowTs + 1,
      },
    ]);
  };

  const handleStartTransferQuery = (userText: string) => {
    if (queryBusyRef.current.transfer) return;
    queryBusyRef.current.transfer = true;
    playWechatSendChime();
    const nowTs = Date.now();

    appendMessages([
      {
        id: `bk_u_trq_${nowTs}`,
        sender: 'user',
        text: userText,
        timestamp: nowTs,
      },
      {
        id: `bk_s_trq_wait_${nowTs + 1}`,
        sender: 'service',
        text: '请稍等，正在为你查询',
        timestamp: nowTs + 1,
      },
    ]);

    if (transferTimerRef.current) window.clearTimeout(transferTimerRef.current);
    transferTimerRef.current = window.setTimeout(() => {
      queryBusyRef.current.transfer = false;
      const doneTs = Date.now();
      const loadTransferItems = latestTxRef.current.filter((t) => {
        if (t.type !== 'expense') return false;
        const isTransferCat =
          t.category === 'transfer' ||
          t.category === 'red_packet' ||
          t.category === 'family_card';
        if (!isTransferCat) return false;
        const targetMatch =
          t.title.includes('Load') ||
          t.title.includes(loadDisplayName) ||
          t.subtitle.includes('Load') ||
          t.title.includes('转账给') ||
          t.title.includes('发红包给');
        return targetMatch;
      });

      if (loadTransferItems.length === 0) {
        appendMessages([
          {
            id: `bk_s_trq_empty_${doneTs}`,
            sender: 'service',
            text: '没有查询到转给 Load 的转账记录。',
            timestamp: doneTs,
          },
        ]);
        return;
      }

      const totalAmt = loadTransferItems.reduce((acc, t) => acc + t.amount, 0);
      appendMessages([
        {
          id: `bk_s_trq_card_${doneTs}`,
          sender: 'service',
          text: `已查询到 ${loadTransferItems.length} 笔转给 Load 的记录（合计 ¥${totalAmt.toFixed(
            2
          )}），点击下方记录卡片可展开查看明细。`,
          timestamp: doneTs,
          card: {
            kind: 'bank_transfer_list',
            transferItems: loadTransferItems.map((t) => ({
              id: t.id,
              title: t.title,
              subtitle: t.subtitle,
              amount: t.amount,
              type: t.type,
              timestamp: t.timestamp,
            })),
          },
        },
      ]);
    }, QUERY_WAIT_MS);
  };

  const handleStartPurchaseQuery = (userText: string) => {
    if (queryBusyRef.current.purchase) return;
    queryBusyRef.current.purchase = true;
    playWechatSendChime();
    const nowTs = Date.now();

    appendMessages([
      {
        id: `bk_u_buy_${nowTs}`,
        sender: 'user',
        text: userText,
        timestamp: nowTs,
      },
      {
        id: `bk_s_buy_wait_${nowTs + 1}`,
        sender: 'service',
        text: '请稍等，正在为你查询',
        timestamp: nowTs + 1,
      },
    ]);

    if (purchaseTimerRef.current) window.clearTimeout(purchaseTimerRef.current);
    purchaseTimerRef.current = window.setTimeout(() => {
      queryBusyRef.current.purchase = false;
      const doneTs = Date.now();

      const relevantOrders = latestOrdersRef.current.filter(
        (o) => o.mode === 'self' || o.mode === 'gift_for_char'
      );

      const purchaseItems = relevantOrders.map((o) => ({
        id: o.id,
        title: o.productName,
        subtitle: `${o.address.recipient} · ${o.address.districtName}`,
        categoryLabel: o.mode === 'gift_for_char' ? '帮 Load 买单' : '个人购入商品',
        amount: Number((o.price * o.quantity).toFixed(2)),
        timestamp: o.createdAt,
      }));

      if (purchaseItems.length === 0) {
        appendMessages([
          {
            id: `bk_s_buy_empty_${doneTs}`,
            sender: 'service',
            text: '没有查询到购买商品或帮 Load 买东西的记录。',
            timestamp: doneTs,
          },
        ]);
        return;
      }

      const totalSpent = purchaseItems.reduce((acc, item) => acc + item.amount, 0);
      appendMessages([
        {
          id: `bk_s_buy_card_${doneTs}`,
          sender: 'service',
          text: `已查询到 ${purchaseItems.length} 笔购买与代买记录（合计 ¥${totalSpent.toFixed(
            2
          )}），点击下方记录卡片可展开查看明细。`,
          timestamp: doneTs,
          card: {
            kind: 'bank_purchase_list',
            purchaseItems,
          },
        },
      ]);
    }, QUERY_WAIT_MS);
  };

  const handleSendText = () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    setInput('');

    if (/(充值|充钱|转入)/.test(trimmed)) {
      playWechatSendChime();
      setRechargeError('');
      setShowRechargeModal(true);
      return;
    }

    if (/解绑/.test(trimmed)) {
      handleRequestUnbindAsk(trimmed);
      return;
    }

    if (/(重绑|重新绑定|绑定)/.test(trimmed)) {
      handleRebindAction(trimmed);
      return;
    }

    if (/(查询转账|转账记录|转账)/.test(trimmed)) {
      handleStartTransferQuery(trimmed);
      return;
    }

    if (/(查询购买|购买记录|购买|账单|买东西)/.test(trimmed)) {
      handleStartPurchaseQuery(trimmed);
      return;
    }

    playWechatSendChime();
    const nowTs = Date.now();
    appendMessages([
      { id: `bk_u_${nowTs}`, sender: 'user', text: trimmed, timestamp: nowTs },
      {
        id: `bk_s_${nowTs + 1}`,
        sender: 'service',
        text: '请发送需要办理的业务关键词：充值、解绑亲属卡、查询转账记录、查询购买记录。',
        timestamp: nowTs + 1,
      },
    ]);
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#F7F8FA] text-zinc-900">
      {/* Message List */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 phone-scroll bg-[#F7F8FA]">
        {bankService.messages.map((msg) => {
          const isMe = msg.sender === 'user';
          const displayText =
            msg.id === 'bank_init_0' ? BANK_OPENING_TEXT : msg.text;
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-2 ${isMe ? 'flex-row-reverse' : ''} animate-bubble-pop`}
            >
              {isMe ? (
                <AvatarImg
                  src={userAvatar}
                  name={userName || '我'}
                  sizeClass="w-8 h-8"
                  roundedClass="rounded-lg"
                />
              ) : (
                <div className="w-8 h-8 rounded-lg bg-white border border-zinc-200 text-zinc-700 flex items-center justify-center shrink-0">
                  <Headset className="w-4 h-4" />
                </div>
              )}

              <div className={`max-w-[78%] flex flex-col ${isMe ? 'items-end' : 'items-start'} gap-1.5`}>
                <div
                  className={`px-3 py-1.5 rounded-[18px] text-[12.5px] leading-[1.5] whitespace-pre-wrap break-words ${
                    isMe
                      ? 'bg-[#272420] text-[#F5C84B] border border-[#443C2D]'
                      : 'bg-white text-zinc-900 border border-zinc-200 shadow-[0_1px_2px_rgba(0,0,0,0.4)]'
                  }`}
                >
                  {displayText}
                </div>
                {msg.card && (
                  <BankServiceCardRenderer
                    card={msg.card}
                    onOpenCardDetail={(clickedCard) => setDetailCard(clickedCard)}
                    onConfirmUnbindCard={(confirmed) => handleConfirmUnbindCard(msg.id, confirmed)}
                  />
                )}
                <span className="text-[10px] text-zinc-500 tabular-nums px-1">
                  {formatClock(msg.timestamp)}
                </span>
              </div>
            </div>
          );
        })}

        <div ref={listEndRef} />
      </div>

      {/* Bottom Text Composer (No quick action buttons strip) */}
      <div className="px-2.5 py-2 bg-white border-t border-zinc-200 flex items-center gap-2 shrink-0">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSendText();
            }
          }}
          placeholder="请输入"
          className="flex-1 min-w-0 h-10 px-3.5 rounded-2xl bg-zinc-100 border border-zinc-200 text-[13px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400 focus:bg-white"
        />
        <button
          type="button"
          disabled={!input.trim()}
          onClick={handleSendText}
          className="h-10 px-3.5 rounded-2xl bg-zinc-100 hover:bg-zinc-200 disabled:opacity-40 text-zinc-900 text-xs font-extrabold flex items-center gap-1 shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span>发送</span>
        </button>
      </div>

      {/* Bank Recharge Modal */}
      {showRechargeModal && (
        <div className="absolute inset-0 z-40 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-[310px] rounded-[26px] bg-white border border-zinc-200 p-4 shadow-2xl space-y-3.5 animate-bubble-pop text-zinc-900">
            <div className="flex items-center justify-between">
              <div className="text-sm font-extrabold text-zinc-900">银行客服 · 账户充值</div>
              <button
                type="button"
                onClick={() => setShowRechargeModal(false)}
                className="p-1 text-zinc-500 hover:text-zinc-950"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-zinc-500">选择充值账户</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['wallet', 'family_card', 'self_card'] as RechargeTarget[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setRechargeTarget(t)}
                    className={`py-2 px-1 rounded-xl text-[11px] font-bold border transition-colors ${
                      rechargeTarget === t
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-zinc-100 text-zinc-500 border-zinc-200'
                    }`}
                  >
                    {t === 'self_card' ? '自己的卡' : TARGET_LABELS[t]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-zinc-500">
                <span>请输入充值金额（元）</span>
                <span className="tabular-nums">单笔上限 15万 · 今日剩 {remainingToday} 次</span>
              </div>
              <input
                type="number"
                min="1"
                max="150000"
                step="0.01"
                value={rechargeAmountStr}
                onChange={(e) => {
                  setRechargeError('');
                  setRechargeAmountStr(e.target.value);
                }}
                placeholder="输入 1 ~ 150000"
                className="w-full h-11 px-3 rounded-xl bg-zinc-100 border border-zinc-200 text-sm font-bold text-zinc-900 tabular-nums focus:outline-none focus:border-zinc-400"
              />
            </div>

            {rechargeError && (
              <div className="px-2.5 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-600">
                {rechargeError}
              </div>
            )}

            <button
              type="button"
              onClick={handleConfirmRecharge}
              className="w-full h-10 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>确认充值并开具电子发票</span>
            </button>
          </div>
        </div>
      )}

      {/* Clickable Record Detail Modal (Transfer & Purchase) */}
      {detailCard && (
        <div
          onClick={() => setDetailCard(null)}
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[330px] max-h-[80%] flex flex-col rounded-[26px] bg-white border border-zinc-200 shadow-2xl overflow-hidden animate-bubble-pop"
          >
            <div className="px-4 py-3 bg-zinc-100 border-b border-zinc-200 text-zinc-900 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 text-xs font-extrabold">
                {detailCard.kind === 'bank_transfer_list' ? (
                  <>
                    <ArrowLeftRight className="w-4 h-4 text-amber-700" />
                    <span>转给 {loadDisplayName} 的全部记录</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4 text-sky-600" />
                    <span>购买商品与代买记录明细</span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDetailCard(null)}
                className="p-1 rounded-full hover:bg-white/10 text-zinc-500 hover:text-zinc-950"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-2 phone-scroll bg-[#F7F8FA]">
              {detailCard.kind === 'bank_transfer_list' &&
                (detailCard.transferItems || []).map((t) => (
                  <div
                    key={t.id}
                    className="p-2.5 rounded-xl bg-white border border-zinc-200 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-zinc-900 truncate">
                        {t.title}
                      </span>
                      <span className="text-xs font-extrabold tabular-nums text-rose-600 shrink-0">
                        -¥{t.amount.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10.5px] text-zinc-500">
                      <span className="truncate">{t.subtitle}</span>
                      <span className="tabular-nums shrink-0">{formatFullDateTime(t.timestamp)}</span>
                    </div>
                  </div>
                ))}

              {detailCard.kind === 'bank_purchase_list' &&
                (detailCard.purchaseItems || []).map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl bg-white border border-zinc-200 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-zinc-900 truncate">
                        {item.title}
                      </span>
                      <span className="text-xs font-extrabold tabular-nums text-zinc-900 shrink-0">
                        -¥{item.amount.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10.5px] text-zinc-500">
                      <span className="px-1.5 py-0.5 rounded bg-zinc-200 text-zinc-800 font-bold">
                        {item.categoryLabel}
                      </span>
                      <span className="tabular-nums shrink-0">{formatFullDateTime(item.timestamp)}</span>
                    </div>
                    {item.subtitle && (
                      <div className="text-[10.5px] text-zinc-500 truncate">{item.subtitle}</div>
                    )}
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
