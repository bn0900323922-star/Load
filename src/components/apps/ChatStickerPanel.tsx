import React, { useRef, useState } from 'react';
import { ImagePlus, ArrowDownUp, Trash2, Check, X } from 'lucide-react';
import { CustomStickerItem } from '../../types';
import {
  BUILTIN_WECHAT_STICKERS,
  StickerArtwork,
  WECHAT_MINI_EMOJIS,
  WeChatEmojiIcon,
} from '../../data/wechatStickers';

interface ChatStickerPanelProps {
  customStickers: CustomStickerItem[];
  onInsertEmojiCode: (code: string) => void;
  onSendSticker: (sticker: { label: string; builtinKey?: string; imageData?: string; id: string }) => void;
  onUpdateCustomStickers: (next: CustomStickerItem[]) => void;
}

function compressStickerFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 220;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(48, Math.round(img.width * scale));
        const h = Math.max(48, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => reject(new Error('Invalid image'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Read failed'));
    reader.readAsDataURL(file);
  });
}

export const ChatStickerPanel: React.FC<ChatStickerPanelProps> = ({
  customStickers,
  onInsertEmojiCode,
  onSendSticker,
  onUpdateCustomStickers,
}) => {
  const [tab, setTab] = useState<'all' | 'meme' | 'emoji'>('all');
  const [manageMode, setManageMode] = useState(false);
  const [hiddenBuiltins, setHiddenBuiltins] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('xiaoshouji_hidden_builtin_stickers_v1');
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr.filter((x): x is string => typeof x === 'string');
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [portOpen, setPortOpen] = useState(false);
  const [portJsonText, setPortJsonText] = useState('');
  const [portStatus, setPortStatus] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const hideBuiltinSticker = (key: string) => {
    setHiddenBuiltins((prev) => {
      if (prev.includes(key)) return prev;
      const next = [...prev, key];
      try {
        localStorage.setItem('xiaoshouji_hidden_builtin_stickers_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const restoreBuiltinStickers = () => {
    setHiddenBuiltins([]);
    try {
      localStorage.removeItem('xiaoshouji_hidden_builtin_stickers_v1');
    } catch {
      // ignore
    }
  };

  const visibleBuiltins = BUILTIN_WECHAT_STICKERS.filter(
    (s) => !hiddenBuiltins.includes(s.key) && (tab === 'all' ? true : s.category === tab)
  );

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const added: CustomStickerItem[] = [];
    for (const file of files.slice(0, 8)) {
      try {
        const dataUrl = await compressStickerFile(file);
        const baseName = file.name.replace(/\.[^.]+$/, '').slice(0, 14) || '自定义表情';
        added.push({
          id: `stk_img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          label: baseName,
          imageData: dataUrl,
          createdAt: Date.now(),
        });
      } catch {
        // skip unreadable image
      }
    }

    if (added.length > 0) {
      onUpdateCustomStickers([...added, ...customStickers]);
    }
    e.target.value = '';
  };

  const handleExportPortablePack = () => {
    const payload = {
      type: 'xiaoshouji_wechat_stickers_v1',
      stickers: [
        ...customStickers.map((s) => ({
          label: s.label,
          imageData: s.imageData,
          builtinKey: s.builtinKey,
        })),
        ...BUILTIN_WECHAT_STICKERS.map((b) => ({
          label: b.label,
          builtinKey: b.key,
        })),
      ],
    };
    const serialized = JSON.stringify(payload, null, 2);
    setPortJsonText(serialized);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(serialized).catch(() => {});
      setPortStatus('已生成可移植表情包合集代码并复制到剪贴板');
    } else {
      setPortStatus('已生成可移植表情包合集代码，可全选复制');
    }
  };

  const handleImportPortablePack = () => {
    try {
      const parsed = JSON.parse(portJsonText.trim()) as
        | { stickers?: Array<{ label?: string; imageData?: string; builtinKey?: string }> }
        | Array<{ label?: string; imageData?: string; builtinKey?: string }>;
      const list = Array.isArray(parsed) ? parsed : parsed?.stickers;
      if (!Array.isArray(list) || list.length === 0) {
        setPortStatus('格式无效，请粘贴有效的表情包 JSON 合集');
        return;
      }
      const imported: CustomStickerItem[] = list
        .filter((item) => item && (item.imageData || item.builtinKey))
        .slice(0, 30)
        .map((item, i) => ({
          id: `stk_port_${Date.now()}_${i}`,
          label: String(item.label || '微信表情').slice(0, 16),
          imageData: typeof item.imageData === 'string' ? item.imageData : undefined,
          builtinKey: typeof item.builtinKey === 'string' ? item.builtinKey : undefined,
          createdAt: Date.now() + i,
        }));

      if (imported.length === 0) {
        setPortStatus('未找到可用的表情包内容');
        return;
      }
      onUpdateCustomStickers([...imported, ...customStickers]);
      setPortStatus(`成功移植导入 ${imported.length} 个表情包`);
      setPortJsonText('');
    } catch {
      setPortStatus('JSON 解析失败，请确认内容完整');
    }
  };

  return (
    <div className="mt-2 pt-2 border-t border-zinc-200 space-y-2">
      {/* Top Bar Tabs + Import/Port Tools */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-zinc-100 overflow-x-auto">
          {[
            { id: 'all' as const, label: '全部' },
            { id: 'meme' as const, label: '梗图' },
            { id: 'emoji' as const, label: '小表情' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold whitespace-nowrap transition-colors ${
                tab === item.id
                  ? 'bg-zinc-900 text-white'
                  : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleUploadFiles}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2 py-1 rounded-lg bg-zinc-100 border border-zinc-200 text-[11px] font-bold text-zinc-700 hover:bg-zinc-200 flex items-center gap-1"
          >
            <ImagePlus className="w-3 h-3" />
            <span>加图</span>
          </button>
          <button
            type="button"
            onClick={() => setManageMode((v) => !v)}
            className={`px-2 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 ${
              manageMode
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-zinc-100 border-zinc-200 text-zinc-700 hover:bg-zinc-200'
            }`}
          >
            <Trash2 className="w-3 h-3" />
            <span>{manageMode ? '完成' : '删除'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPortOpen((v) => !v);
              setPortStatus('');
            }}
            className={`px-2 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 ${
              portOpen
                ? 'bg-zinc-900 text-white border-zinc-900'
                : 'bg-zinc-100 border-zinc-200 text-zinc-700 hover:bg-zinc-200'
            }`}
          >
            <ArrowDownUp className="w-3 h-3" />
            <span>移植包</span>
          </button>
        </div>
      </div>

      {manageMode && (
        <div className="flex items-center justify-between px-2 py-1 rounded-lg bg-rose-50 border border-rose-200 text-[10.5px] text-rose-700">
          <span>点击表情右上角 × 即可自由删除</span>
          {hiddenBuiltins.length > 0 && (
            <button
              type="button"
              onClick={restoreBuiltinStickers}
              className="font-bold underline hover:text-rose-900"
            >
              恢复默认梗图 ({hiddenBuiltins.length})
            </button>
          )}
        </div>
      )}

      {/* Portable Sticker Pack Import/Export Drawer */}
      {portOpen && (
        <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-2.5 space-y-2 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="font-bold text-zinc-900">微信表情包移植（导入 / 导出）</span>
            <button
              type="button"
              onClick={() => setPortOpen(false)}
              className="text-zinc-400 hover:text-zinc-900"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <textarea
            rows={2}
            value={portJsonText}
            onChange={(e) => setPortJsonText(e.target.value)}
            placeholder="粘贴微信表情包合集 JSON 导入，或点下方导出当前包…"
            className="w-full rounded-lg bg-white border border-zinc-200 p-1.5 text-[10.5px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-400"
          />
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleExportPortablePack}
              className="flex-1 py-1.5 rounded-lg bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-700 font-bold"
            >
              导出合集代码
            </button>
            <button
              type="button"
              disabled={!portJsonText.trim()}
              onClick={handleImportPortablePack}
              className="flex-1 py-1.5 rounded-lg bg-zinc-900 text-white disabled:opacity-40 font-extrabold flex items-center justify-center gap-1"
            >
              <Check className="w-3 h-3" />
              <span>导入移植</span>
            </button>
          </div>
          {portStatus && <div className="text-[10.5px] text-emerald-600">{portStatus}</div>}
        </div>
      )}

      {/* Tab 1: Classic WeChat Mini Expressions */}
      {tab === 'emoji' ? (
        <div className="grid grid-cols-8 gap-1.5 max-h-[152px] overflow-y-auto phone-scroll py-1">
          {WECHAT_MINI_EMOJIS.map((item) => (
            <button
              key={item.code}
              type="button"
              title={item.label}
              onClick={() => onInsertEmojiCode(item.code)}
              className="h-9 rounded-xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 flex items-center justify-center active:scale-95 transition-transform"
            >
              <WeChatEmojiIcon mood={item.mood} size={22} />
            </button>
          ))}
        </div>
      ) : (
        /* Tab 2: Custom + Built-in WeChat & Meme Sticker Grid */
        <div className="grid grid-cols-3 gap-2 max-h-[186px] overflow-y-auto phone-scroll py-1 pr-0.5">
          {tab === 'all' &&
            customStickers.map((stk) => (
              <div key={stk.id} className="relative group">
                <button
                  type="button"
                  onClick={() => {
                    if (manageMode) {
                      onUpdateCustomStickers(customStickers.filter((x) => x.id !== stk.id));
                      return;
                    }
                    onSendSticker({
                      id: stk.id,
                      label: stk.label,
                      imageData: stk.imageData,
                      builtinKey: stk.builtinKey,
                    });
                  }}
                  className={`w-full rounded-xl bg-zinc-50 hover:bg-zinc-100 border p-1.5 flex flex-col items-center justify-center transition-transform active:scale-95 ${
                    manageMode ? 'border-rose-300 ring-1 ring-rose-200' : 'border-zinc-200'
                  }`}
                >
                  {stk.imageData ? (
                    <>
                      <img
                        src={stk.imageData}
                        alt={stk.label}
                        referrerPolicy="no-referrer"
                        className="w-16 h-14 object-contain rounded-lg"
                      />
                      <span className="mt-1 text-[10.5px] text-zinc-600 truncate max-w-full">
                        {stk.label}
                      </span>
                    </>
                  ) : (
                    <StickerArtwork builtinKey={stk.builtinKey || 'meme_secret_watch'} label={stk.label} />
                  )}
                </button>
                <button
                  type="button"
                  aria-label="删除表情"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateCustomStickers(customStickers.filter((x) => x.id !== stk.id));
                  }}
                  className={`absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rose-600 text-white items-center justify-center shadow-sm ${
                    manageMode ? 'flex' : 'hidden group-hover:flex'
                  }`}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}

          {visibleBuiltins.map((stk) => (
            <div key={stk.key} className="relative group">
              <button
                type="button"
                onClick={() => {
                  if (manageMode) {
                    hideBuiltinSticker(stk.key);
                    return;
                  }
                  onSendSticker({
                    id: `builtin_${stk.key}`,
                    label: stk.label,
                    builtinKey: stk.key,
                  });
                }}
                className={`w-full rounded-xl hover:opacity-95 transition-transform active:scale-95 flex items-center justify-center ${
                  manageMode ? 'ring-1 ring-rose-300 bg-rose-50/40' : ''
                }`}
              >
                <StickerArtwork builtinKey={stk.key} label={stk.label} />
              </button>
              <button
                type="button"
                aria-label="删除表情"
                onClick={(e) => {
                  e.stopPropagation();
                  hideBuiltinSticker(stk.key);
                }}
                className={`absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rose-600 text-white items-center justify-center shadow-sm ${
                  manageMode ? 'flex' : 'hidden group-hover:flex'
                }`}
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
