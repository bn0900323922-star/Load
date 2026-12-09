import React, { useState } from 'react';
import { X, Upload, RotateCcw, Image as ImageIcon, Check, Palette } from 'lucide-react';
import { DesktopTheme, PhoneAppId } from '../types';
import { WALLPAPER_PRESETS } from '../defaults';
import { compressImageFile } from '../utils/imageCompress';
import { HomeAppIconArt } from './HomeIcons';

interface ThemeCustomizerModalProps {
  desktopWallpaper: string;
  chatWallpaper: string;
  desktopTheme: DesktopTheme;
  customAppIcons: Partial<Record<PhoneAppId, string>>;
  onUpdateDesktopWallpaper: (val: string) => void;
  onUpdateChatWallpaper: (val: string) => void;
  onUpdateCustomAppIcon: (appId: PhoneAppId, iconDataUrl: string | null) => void;
  onClose: () => void;
}

const APP_ITEMS: Array<{ id: PhoneAppId; label: string }> = [
  { id: 'forum', label: '秘密基地' },
  { id: 'chat', label: '微信' },
  { id: 'moments', label: '朋友圈' },
  { id: 'wish', label: '许愿' },
  { id: 'inspiration', label: '灵感' },
  { id: 'music', label: '播放器' },
  { id: 'wallet', label: '钱包' },
  { id: 'shop', label: '商城' },
  { id: 'location', label: '位置' },
  { id: 'schedule', label: '日程' },
  { id: 'game', label: '小游戏' },
  { id: 'browser', label: '浏览器' },
  { id: 'locks', label: '锁记录' },
  { id: 'memory', label: '记忆本' },
  { id: 'diary', label: '日记' },
  { id: 'character', label: '人设卡' },
  { id: 'worldbook', label: '世界书' },
  { id: 'engine', label: '设定' },
];

export const ThemeCustomizerModal: React.FC<ThemeCustomizerModalProps> = ({
  desktopWallpaper,
  chatWallpaper,
  desktopTheme,
  customAppIcons,
  onUpdateDesktopWallpaper,
  onUpdateChatWallpaper,
  onUpdateCustomAppIcon,
  onClose,
}) => {
  const [tab, setTab] = useState<'wallpaper' | 'chat_bg' | 'icons'>('wallpaper');
  const [notice, setNotice] = useState('');

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 2000);
  };

  const handleUploadDesktopBg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const compressed = await compressImageFile(file, 900, 0.82);
    if (compressed) {
      onUpdateDesktopWallpaper(compressed);
      flash('桌布已更换并保存');
    }
  };

  const handleUploadChatBg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const compressed = await compressImageFile(file, 900, 0.82);
    if (compressed) {
      onUpdateChatWallpaper(compressed);
      flash('聊天室背景图已更新');
    }
  };

  const handleUploadAppIcon = async (
    e: React.ChangeEvent<HTMLInputElement>,
    appId: PhoneAppId
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const compressed = await compressImageFile(file, 220, 0.88);
    if (compressed) {
      onUpdateCustomAppIcon(appId, compressed);
      flash('应用图标已更换');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="自定义手机外观"
      onClick={onClose}
      className="absolute inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[360px] max-h-[82%] rounded-[28px] bg-zinc-950 border border-zinc-800 shadow-2xl flex flex-col overflow-hidden animate-bubble-pop text-white"
      >
        <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between shrink-0 bg-black">
          <div className="flex items-center gap-2 text-sm font-extrabold text-white">
            <Palette className="w-4 h-4 text-violet-400" />
            <span>个性化装扮中心</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="w-8 h-8 rounded-xl flex items-center justify-center text-zinc-400 hover:bg-zinc-900 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 pt-2.5 pb-2 bg-zinc-950 border-b border-zinc-800 shrink-0">
          <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-900 border border-zinc-800 rounded-xl">
            {(
              [
                { id: 'wallpaper', label: '桌面桌布' },
                { id: 'chat_bg', label: '聊天背景图' },
                { id: 'icons', label: 'App 图标' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  tab === t.id ? 'bg-white text-black shadow-2xs' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 phone-scroll bg-black">
          {notice && (
            <div className="px-3 py-2 rounded-xl bg-emerald-950/60 border border-emerald-800/60 text-emerald-300 text-xs font-bold flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              <span>{notice}</span>
            </div>
          )}

          {tab === 'wallpaper' && (
            <div className="space-y-3">
              <label className="w-full h-11 rounded-2xl border border-dashed border-zinc-700 bg-zinc-950 hover:bg-zinc-900 text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4 text-violet-400" />
                <span>从本地相册上传自定义桌布</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleUploadDesktopBg(e)}
                  className="hidden"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                {WALLPAPER_PRESETS.map((preset) => {
                  const selected = desktopWallpaper === preset.value;
                  const bgStyle: React.CSSProperties =
                    preset.value === 'monochrome_ribbed_dark'
                      ? { background: '#18181b' }
                      : preset.value.includes('gradient')
                      ? { background: preset.value }
                      : {
                          backgroundImage: `url(${preset.value})`,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                        };
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        onUpdateDesktopWallpaper(preset.value);
                        flash(`已切换桌布：${preset.label}`);
                      }}
                      className={`rounded-2xl overflow-hidden border text-left transition-all ${
                        selected ? 'border-white ring-2 ring-white/25' : 'border-zinc-800'
                      }`}
                    >
                      <div className="h-20 w-full" style={bgStyle} />
                      <div className="px-2.5 py-1.5 bg-zinc-950 text-[11px] font-bold text-zinc-200 flex items-center justify-between">
                        <span>{preset.label}</span>
                        {selected && <Check className="w-3.5 h-3.5 text-white" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'chat_bg' && (
            <div className="space-y-3">
              <label className="w-full h-11 rounded-2xl border border-dashed border-zinc-700 bg-zinc-950 hover:bg-zinc-900 text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer">
                <ImageIcon className="w-4 h-4 text-violet-400" />
                <span>上传微信聊天室背景图</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleUploadChatBg(e)}
                  className="hidden"
                />
              </label>

              {chatWallpaper && (
                <div className="rounded-2xl border border-zinc-800 overflow-hidden bg-zinc-950">
                  <img
                    src={chatWallpaper}
                    alt="当前聊天室背景图"
                    className="w-full h-36 object-cover"
                  />
                  <div className="p-2.5 flex items-center justify-between bg-zinc-950 border-t border-zinc-800">
                    <span className="text-[11px] text-zinc-400">当前聊天室已启用背景图</span>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateChatWallpaper('');
                        flash('已恢复默认纯净聊天背景');
                      }}
                      className="text-xs font-bold text-rose-400 hover:underline flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>清除</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: '纯黑默认', val: '' },
                  {
                    label: '柔雾紫夜',
                    val: 'linear-gradient(180deg, #1b162d 0%, #2a2146 50%, #141122 100%)',
                  },
                  {
                    label: '暗夜碳黑',
                    val: 'linear-gradient(180deg, #09090b 0%, #18181b 100%)',
                  },
                  {
                    label: '深海蓝灰',
                    val: 'linear-gradient(180deg, #0f172a 0%, #1e293b 100%)',
                  },
                ].map((bg) => (
                  <button
                    key={bg.label}
                    type="button"
                    onClick={() => {
                      onUpdateChatWallpaper(bg.val);
                      flash(`已应用聊天背景：${bg.label}`);
                    }}
                    className={`rounded-2xl border overflow-hidden text-left ${
                      chatWallpaper === bg.val
                        ? 'border-white ring-2 ring-white/25'
                        : 'border-zinc-800'
                    }`}
                  >
                    <div
                      className="h-14 w-full"
                      style={{
                        background: bg.val || '#000000',
                      }}
                    />
                    <div className="px-2.5 py-1.5 bg-zinc-950 text-[11px] font-bold text-zinc-200">
                      {bg.label}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'icons' && (
            <div className="space-y-2">
              <p className="text-[11px] text-zinc-400">
                点击任意 App 右侧「换图」即可自由上传替换桌面图标。
              </p>
              {APP_ITEMS.map((item) => {
                const hasCustom = Boolean(customAppIcons[item.id]);
                return (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-zinc-950 border border-zinc-800 px-3 py-2 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-[11px] overflow-hidden shrink-0 border border-zinc-800">
                        <HomeAppIconArt
                          appId={item.id}
                          theme={desktopTheme}
                          customIcon={customAppIcons[item.id]}
                        />
                      </div>
                      <span className="text-xs font-bold text-white truncate">{item.label}</span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {hasCustom && (
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateCustomAppIcon(item.id, null);
                            flash(`已还原「${item.label}」默认图标`);
                          }}
                          className="px-2 py-1 rounded-lg border border-zinc-700 bg-zinc-900 text-[11px] text-zinc-300 hover:text-rose-400"
                        >
                          还原
                        </button>
                      )}
                      <label className="px-2.5 py-1 rounded-lg bg-white hover:bg-zinc-200 text-black text-[11px] font-extrabold cursor-pointer">
                        换图
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => void handleUploadAppIcon(e, item.id)}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
