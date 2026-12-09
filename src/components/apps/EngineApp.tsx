import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Eye,
  Download,
  FileCode2,
  Upload,
  RotateCcw,
  Check,
  Volume2,
  Square,
  Loader2,
} from 'lucide-react';
import {
  AppState,
  CharacterCard,
  ChatMessage,
  EngineConfig,
  MemoryItem,
  RpStyle,
  ThinkingPreset,
  UserPersona,
  VoicePreset,
  VoiceProvider,
  WorldbookEntry,
} from '../../types';
import { buildRoleplayPrompt } from '../../utils/promptBuilder';
import { toCustomApiPayload } from '../../utils/apiClient';
import { generateSingleFileHtml } from '../../utils/singleFileExporter';
import { saveProtectedProxyConfig } from '../../utils/storage';
import {
  VOICE_PRESET_OPTIONS,
  defaultVoiceForPreset,
  normalizeMaleVoiceName,
  normalizeVoicePreset,
  playLoadJapaneseVoice,
  stopLoadVoice,
  unlockVoicePlayback,
} from '../../utils/tts';
import { AppHeader } from '../AppHeader';

interface EngineAppProps {
  timeText: string;
  state: AppState;
  engine: EngineConfig;
  activeCharacter: CharacterCard;
  userPersona: UserPersona;
  worldbook: WorldbookEntry[];
  memories: MemoryItem[];
  messages: ChatMessage[];
  onBack: () => void;
  onSaveEngine: (engine: EngineConfig) => void;
  onImportState: (next: AppState) => void;
  onResetState: () => void;
  autoPlayVoice?: boolean;
  onToggleAutoPlayVoice?: () => void;
}

export const EngineApp: React.FC<EngineAppProps> = ({
  timeText,
  state,
  engine,
  activeCharacter,
  userPersona,
  worldbook,
  memories,
  messages,
  onBack,
  onSaveEngine,
  onImportState,
  onResetState,
  autoPlayVoice = true,
  onToggleAutoPlayVoice,
}) => {
  const [activeTab, setActiveTab] = useState<'engine' | 'backup'>('engine');
  const [showInspector, setShowInspector] = useState(false);
  const [healthState, setHealthState] = useState<'idle' | 'checking' | 'ok' | 'error'>('idle');
  const [healthMessage, setHealthMessage] = useState('');
  const [backupNotice, setBackupNotice] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [auditionState, setAuditionState] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [auditionError, setAuditionError] = useState('');

  const apiMode = engine.apiMode === 'custom' ? 'custom' : 'builtin';
  const activeVoiceProvider: VoiceProvider = 'keyless';
  const activeVoicePreset: VoicePreset = normalizeVoicePreset(engine.voicePreset);
  const activeVoiceName = normalizeMaleVoiceName(engine.voiceName, activeVoicePreset);
  const activeBreathLevel = engine.voiceBreathLevel || 'whisper';

  useEffect(() => {
    return () => {
      stopLoadVoice();
    };
  }, []);

  const handleAuditionVoice = async () => {
    unlockVoicePlayback();
    if (auditionState === 'loading') return;
    if (auditionState === 'playing') {
      stopLoadVoice();
      setAuditionState('idle');
      return;
    }
    setAuditionError('');
    setAuditionState('loading');
    try {
      const res = await playLoadJapaneseVoice({
        text: '为什么总是不理我呢……明明我们才是恋人啊，我一直都在看着你哦。',
        japaneseText: 'なんでいつも返事してくれないの……僕たちは恋人なんだよ。僕は全部見てるから。',
        characterName: activeCharacter.name,
        emotion: 'gentle_peek',
        engine: {
          ...engine,
          voiceProvider: activeVoiceProvider,
          voicePreset: activeVoicePreset,
          voiceName: activeVoiceName,
          voiceBreathLevel: activeBreathLevel,
        },
        dedupeKey: `audition_${activeVoiceProvider}_${activeVoicePreset}_${activeVoiceName}_${activeBreathLevel}`,
        forceRefresh: Boolean(auditionError),
        onStart: () => setAuditionState('playing'),
        onEnd: () => setAuditionState('idle'),
        onError: (msg) => {
          setAuditionError(msg || '试听生成失败，请点击重试');
          setAuditionState('idle');
        },
      });
      if (!res.played && !res.deduped) {
        setAuditionState('idle');
      }
    } catch (err) {
      setAuditionError(err instanceof Error ? err.message : '试听生成失败');
      setAuditionState('idle');
    }
  };

  const assembled = useMemo(
    () =>
      buildRoleplayPrompt(
        activeCharacter,
        userPersona,
        worldbook,
        memories,
        messages,
        engine
      ),
    [activeCharacter, userPersona, worldbook, memories, messages, engine]
  );

  const triggerBackupNotice = (msg: string) => {
    setBackupNotice(msg);
    window.setTimeout(() => setBackupNotice(''), 2600);
  };

  const handleTestConnection = async () => {
    setHealthState('checking');
    setHealthMessage('');
    try {
      const res = await fetch('/api/health', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customConfig: toCustomApiPayload(engine),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '连接失败');
      setHealthState(data.configured ? 'ok' : 'error');
      setHealthMessage(
        data.configured
          ? data.mode === 'custom'
            ? `自定义接口已连通 · 模型 ${data.model}`
            : `内置接口已就绪 · 模型 ${data.model}`
          : '服务在线，请确认环境变量或自定义密钥已配置'
      );
    } catch (err) {
      setHealthState('error');
      setHealthMessage(err instanceof Error ? err.message : '无法连接到接口服务');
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
    triggerBackupNotice('已打包生成单文件 xiaoshouji-offline.html');
  };

  const updateEngineSafe = (next: EngineConfig) => {
    saveProtectedProxyConfig(next);
    onSaveEngine(next);
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `xiaoshouji-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    triggerBackupNotice('已导出 JSON 完整存档');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}')) as AppState;
        if (!Array.isArray(parsed.characters) || parsed.characters.length === 0) {
          throw new Error('存档格式不正确');
        }
        onImportState(parsed);
        triggerBackupNotice('存档导入成功，所有角色与记忆已恢复');
      } catch {
        triggerBackupNotice('导入失败：请确认选择的是正确的 JSON 备份文件');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F7F8FA] text-zinc-900 overflow-hidden">
      <AppHeader timeText={timeText} title="设定" onBack={onBack} />

      <div className="px-4 pt-2.5 pb-2 bg-white border-b border-zinc-200 shrink-0">
        <div className="grid grid-cols-2 gap-1.5 bg-zinc-100 border border-zinc-200 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('engine')}
            className={`h-8 rounded-lg text-xs font-bold transition-colors ${
              activeTab === 'engine'
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            核心设定
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('backup')}
            className={`h-8 rounded-lg text-xs font-bold transition-colors ${
              activeTab === 'backup'
                ? 'bg-zinc-900 text-white shadow-xs'
                : 'text-zinc-500 hover:text-zinc-900'
            }`}
          >
            导出与备份
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 phone-scroll pb-6 bg-[#F7F8FA]">
        {activeTab === 'engine' ? (
          <>
            {/* Connection & API Switcher */}
            <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-extrabold text-zinc-900">API 设定模式</p>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    自由切换系统自带通道或填入你自己的 API
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleTestConnection}
                  className="h-8 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-extrabold shrink-0 transition-colors"
                >
                  {healthState === 'checking' ? '检测中…' : '测试连通'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setHealthState('idle');
                    setHealthMessage('');
                    updateEngineSafe({ ...engine, apiMode: 'builtin' });
                  }}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-colors ${
                    apiMode === 'builtin'
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-zinc-100 text-zinc-500 border-zinc-200 hover:bg-zinc-200'
                  }`}
                >
                  系统自带
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHealthState('idle');
                    setHealthMessage('');
                    updateEngineSafe({ ...engine, apiMode: 'custom' });
                  }}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-colors ${
                    apiMode === 'custom'
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-zinc-100 text-zinc-500 border-zinc-200 hover:bg-zinc-200'
                  }`}
                >
                  自定义 API
                </button>
              </div>

              {apiMode === 'custom' ? (
                <div className="space-y-2.5 pt-2 border-t border-zinc-200">
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                      接口地址（OpenAI 兼容 Base URL 或留空走 Gemini 官方）
                    </label>
                    <input
                      type="text"
                      value={engine.customApiUrl || ''}
                      onChange={(e) => updateEngineSafe({ ...engine, customApiUrl: e.target.value })}
                      placeholder="例如 https://api.openai.com/v1"
                      className="w-full px-3 py-2 text-xs bg-zinc-100 border border-zinc-200 rounded-xl text-zinc-900 placeholder:text-zinc-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                      API Key
                    </label>
                    <input
                      type="password"
                      value={engine.customApiKey || ''}
                      onChange={(e) => updateEngineSafe({ ...engine, customApiKey: e.target.value })}
                      placeholder="sk-... 或 AIza..."
                      className="w-full px-3 py-2 text-xs bg-zinc-100 border border-zinc-200 rounded-xl text-zinc-900 placeholder:text-zinc-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-500 mb-1">
                      模型名称（Model）
                    </label>
                    <input
                      type="text"
                      value={engine.customModel || ''}
                      onChange={(e) => updateEngineSafe({ ...engine, customModel: e.target.value })}
                      placeholder="例如 gpt-4o-mini / deepseek-chat / gemini-2.5-flash"
                      className="w-full px-3 py-2 text-xs bg-zinc-100 border border-zinc-200 rounded-xl text-zinc-900 placeholder:text-zinc-500 focus:outline-none"
                    />
                  </div>
                  <p className="text-[11px] text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                    已开启独立持久化保护：离开当前页、刷新或重置数据均不会清除您填入的 API 转接口与密钥。
                  </p>
                </div>
              ) : (
                <p className="text-[11px] text-zinc-500">
                  当前使用系统默认内置推理通道，开箱即用，支持语音转写与实时画面识别。
                </p>
              )}

              {healthMessage && (
                <div
                  className={`text-xs flex items-center gap-1.5 px-3 py-2 rounded-xl border ${
                    healthState === 'ok'
                      ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  {healthState === 'ok' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{healthMessage}</span>
                </div>
              )}
            </div>

            {/* Context & RP Assembly Controls */}
            <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1.5">
                  思考深度（入戏细腻度）
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['LOW', 'MEDIUM', 'HIGH'] as ThinkingPreset[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => updateEngineSafe({ ...engine, thinkingLevel: lvl })}
                      className={`py-2 text-xs font-bold rounded-xl border transition-colors ${
                        engine.thinkingLevel === lvl
                          ? 'bg-zinc-900 text-white border-zinc-900'
                          : 'bg-zinc-100 text-zinc-500 border-zinc-200 hover:bg-zinc-200'
                      }`}
                    >
                      {lvl === 'LOW' ? '快速响应' : lvl === 'MEDIUM' ? '均衡入戏' : '深度推演'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1.5">
                  语C 回复风格
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'wechat_casual', label: '纯对话无动作' },
                      { id: 'hybrid_action', label: '极简神态' },
                      { id: 'literary_rp', label: '文字RP描写' },
                    ] as Array<{ id: RpStyle; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updateEngineSafe({ ...engine, rpStyle: opt.id })}
                      className={`py-2 px-1 text-xs font-bold rounded-xl border transition-colors ${
                        engine.rpStyle === opt.id
                          ? 'bg-zinc-900 text-white border-zinc-900'
                          : 'bg-zinc-100 text-zinc-500 border-zinc-200 hover:bg-zinc-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>


              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-bold text-zinc-500 mb-1">
                    携带历史消息条数
                  </label>
                  <input
                    type="number"
                    min={4}
                    max={80}
                    value={engine.historyLimit}
                    onChange={(e) =>
                      updateEngineSafe({ ...engine, historyLimit: Number(e.target.value) || 20 })
                    }
                    className="w-full px-3 py-2 text-sm bg-zinc-100 border border-zinc-200 rounded-xl text-zinc-900 tabular-nums focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-500 mb-1">
                    世界书扫描深度
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={engine.worldbookScanDepth}
                    onChange={(e) =>
                      updateEngineSafe({ ...engine, worldbookScanDepth: Number(e.target.value) || 6 })
                    }
                    className="w-full px-3 py-2 text-sm bg-zinc-100 border border-zinc-200 rounded-xl text-zinc-900 tabular-nums focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1">
                  附加全局指令（Prompt 末尾微调）
                </label>
                <textarea
                  rows={2}
                  value={engine.customSystemTail}
                  onChange={(e) => updateEngineSafe({ ...engine, customSystemTail: e.target.value })}
                  placeholder="可选：补充当前氛围或语言习惯要求…"
                  className="w-full px-3 py-2 text-sm bg-zinc-100 border border-zinc-200 rounded-xl text-zinc-900 placeholder:text-zinc-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Japanese Voice & Whisper Timbre Settings */}
            <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-extrabold text-zinc-900">角色日语声线与气声</p>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    默认免API实时生成纯男声（微信、秘密基地、通话同步可用）
                  </p>
                </div>
                <button
                  type="button"
                  disabled={auditionState === 'loading'}
                  onClick={() => void handleAuditionVoice()}
                  className={`h-8 px-3 rounded-xl text-xs font-extrabold shrink-0 flex items-center gap-1.5 transition-colors disabled:opacity-75 ${
                    auditionState === 'playing'
                      ? 'bg-violet-600 text-white'
                      : 'bg-zinc-900 hover:bg-zinc-800 text-white'
                  }`}
                >
                  {auditionState === 'loading' ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>加载中…</span>
                    </>
                  ) : auditionState === 'playing' ? (
                    <>
                      <Square className="w-3 h-3 fill-current" />
                      <span>停止试听</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>{auditionError ? '重试试听' : '试听声线'}</span>
                    </>
                  )}
                </button>
              </div>

              {auditionError && (
                <div className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-700 flex items-center justify-between gap-2">
                  <span className="truncate">{auditionError}</span>
                  <button
                    type="button"
                    onClick={() => void handleAuditionVoice()}
                    className="font-bold text-rose-600 shrink-0"
                  >
                    重新生成
                  </button>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-zinc-500 mb-1.5">
                  角色固定声线
                </label>
                <div className="grid grid-cols-1 gap-1.5">
                  {VOICE_PRESET_OPTIONS.map((preset) => {
                    const selected = activeVoicePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          stopLoadVoice();
                          setAuditionState('idle');
                          setAuditionError('');
                          updateEngineSafe({
                            ...engine,
                            voiceProvider: 'keyless',
                            voicePreset: preset.id,
                            voiceName: defaultVoiceForPreset(preset.id),
                            voiceBreathLevel: 'whisper',
                          });
                        }}
                        className={`py-2.5 px-3 text-left rounded-xl border transition-colors ${
                          selected
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : 'bg-zinc-100 text-zinc-700 border-zinc-200 hover:bg-zinc-200'
                        }`}
                      >
                        <div className="text-xs font-bold truncate">{preset.label}</div>
                        <div
                          className={`text-[10px] truncate mt-0.5 ${
                            selected ? 'text-zinc-300' : 'text-zinc-500'
                          }`}
                        >
                          {preset.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {onToggleAutoPlayVoice && (
                <div className="pt-2 border-t border-zinc-200 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-zinc-900">自动播放日语语音</p>
                    <p className="text-[11px] text-zinc-500">
                      通话与陪伴互动时自动出声并与字幕同步
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleAutoPlayVoice}
                    className={`h-8 px-3 rounded-xl text-xs font-bold border transition-colors shrink-0 ${
                      autoPlayVoice
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-zinc-100 text-zinc-500 border-zinc-200'
                    }`}
                  >
                    {autoPlayVoice ? '已开启' : '已静音'}
                  </button>
                </div>
              )}
            </div>

            {/* Live Context Prompt Inspector */}
            <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-extrabold text-zinc-900">上下文装配预览</p>
                  <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
                    命中世界书 {assembled.triggeredEntries.length} 条 · 激活记忆{' '}
                    {assembled.activeMemories.length} 条 · 约 {assembled.estimatedChars} 字
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowInspector(!showInspector)}
                  className="h-9 px-3 rounded-xl border border-zinc-300 text-xs font-bold text-zinc-700 hover:bg-zinc-100 flex items-center gap-1"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{showInspector ? '收起' : '查看全文'}</span>
                </button>
              </div>

              {showInspector && (
                <pre className="mt-2 p-3 bg-zinc-100 border border-zinc-200 text-zinc-700 text-[11px] leading-relaxed rounded-xl overflow-x-auto whitespace-pre-wrap font-mono max-h-72 overflow-y-auto">
                  {assembled.systemInstruction}
                </pre>
              )}
            </div>
          </>
        ) : (
          <>
            {backupNotice && (
              <div className="text-xs font-bold text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{backupNotice}</span>
              </div>
            )}

            <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-zinc-100 text-zinc-900 border border-zinc-200 flex items-center justify-center shrink-0">
                  <FileCode2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-zinc-900">
                    导出单文件小手机（.html）
                  </h2>
                  <p className="text-xs text-zinc-500 leading-relaxed mt-1">
                    把当前所有角色人设卡、世界书、长期记忆、聊天记录、壁纸和界面打包成单个 HTML 文件，存进手机本地即可离线打开。
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleDownloadSingleHtml}
                className="w-full h-11 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-extrabold flex items-center justify-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>下载单文件小手机 (.html)</span>
              </button>
            </div>

            <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3">
              <h2 className="text-sm font-extrabold text-zinc-900">本地数据存档</h2>
              <p className="text-xs text-zinc-500 leading-relaxed">
                所有对话、事件、记忆都会持久保留在本机浏览器和 IndexedDB 中，刷新或关闭网页均不会丢失。建议更换设备前导出 JSON 备份。
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="h-10 rounded-xl border border-zinc-200 bg-zinc-100 hover:bg-zinc-200 text-xs font-bold text-zinc-800 flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>导出 JSON</span>
                </button>

                <label className="h-10 rounded-xl border border-zinc-200 bg-zinc-100 hover:bg-zinc-200 text-xs font-bold text-zinc-800 flex items-center justify-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>导入存档</span>
                  <input
                    type="file"
                    accept="application/json"
                    onChange={handleImportJson}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-2.5">
              <h2 className="text-sm font-extrabold text-zinc-900">恢复初始数据</h2>
              {confirmReset ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="flex-1 h-10 rounded-xl border border-zinc-200 text-xs font-bold text-zinc-500"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetState();
                      setConfirmReset(false);
                      triggerBackupNotice('已恢复初始角色与预设数据');
                    }}
                    className="flex-1 h-10 rounded-xl bg-rose-600 text-white text-xs font-bold"
                  >
                    确认清空并重置
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="w-full h-10 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-950/40 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>重置所有本地数据</span>
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
