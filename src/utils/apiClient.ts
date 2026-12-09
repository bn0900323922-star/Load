import { EngineConfig } from '../types';

export interface CustomApiPayload {
  apiMode: 'builtin' | 'custom';
  apiUrl?: string;
  apiKey?: string;
  model?: string;
}

export function toCustomApiPayload(engine?: EngineConfig): CustomApiPayload | undefined {
  if (!engine || engine.apiMode !== 'custom') return undefined;
  return {
    apiMode: 'custom',
    apiUrl: (engine.customApiUrl || '').trim(),
    apiKey: (engine.customApiKey || '').trim(),
    model: (engine.customModel || '').trim(),
  };
}
