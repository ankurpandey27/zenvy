import { MatchItem } from '../types';

export interface Palette {
  bg: string;
  surface: string;
  surfaceSoft: string;
  text: string;
  muted: string;
  line: string;
  accent: string;
  accent2: string;
  accent3: string;
  warm: string;
  warning: string;
  success: string;
  danger: string;
}

export type BadgeTone = 'default' | 'good' | 'warn' | 'hot';

export const getPalette = (isDark: boolean): Palette =>
  isDark
    ? {
        bg: '#08130E',
        surface: '#112019',
        surfaceSoft: '#172A21',
        text: '#EBF4EE',
        muted: '#93A69B',
        line: '#29473C',
        accent: '#879C44',
        accent2: '#2F8A69',
        accent3: '#63B297',
        warm: '#A8B86A',
        warning: '#D3AF59',
        success: '#3BA37B',
        danger: '#C96E66',
      }
    : {
        bg: '#F5F8F0',
        surface: '#FFFFFF',
        surfaceSoft: '#EEF5EA',
        text: '#15211B',
        muted: '#62756B',
        line: '#D4DED3',
        accent: '#7F9840',
        accent2: '#2A7A5D',
        accent3: '#5FA68A',
        warm: '#AAB96B',
        warning: '#CFA64A',
        success: '#2F9A72',
        danger: '#C75E56',
      };

export const decodeError = (error: unknown, fallback: string) => {
  const e = error as {
    response?: { data?: { message?: string | string[] } };
    message?: string;
  };
  const message = e?.response?.data?.message;
  if (Array.isArray(message)) return message.join('\n');
  if (typeof message === 'string' && message.trim()) return message;
  if (typeof e?.message === 'string' && e.message.trim()) return e.message;
  return fallback;
};

export const formatCountdown = (iso: string) => {
  const target = new Date(iso).getTime();
  if (Number.isNaN(target)) return 'unknown';
  const delta = target - Date.now();
  if (delta <= 0) return 'expired';
  const total = Math.floor(delta / 1000);
  const h = String(Math.floor(total / 3600)).padStart(2, '0');
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
};

export const maskedMatchLabel = (match: MatchItem) =>
  match.counterparty?.displayName?.split(' ')[0] || 'Match';

export const buildSlots = (matches: MatchItem[]) => {
  const active = matches
    .filter((m) => m.status === 'pending' || m.status === 'active')
    .slice(0, 3);
  const slots: { label: string; state: 'open' | 'live' | 'paid' }[] = [];
  for (let i = 0; i < 3; i += 1) {
    const m = active[i];
    if (!m) slots.push({ label: 'Open', state: 'open' });
    else {
      slots.push({
        label: maskedMatchLabel(m).slice(0, 12),
        state: m.chatUnlocked ? 'paid' : 'live',
      });
    }
  }
  return slots;
};

export const inputStyle = (isDark: boolean) => ({
  borderColor: isDark ? '#315244' : '#D4DED3',
  backgroundColor: isDark ? '#112019' : '#FFFFFF',
  color: isDark ? '#EBF4EE' : '#15211B',
});
