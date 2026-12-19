import type { ChimeType } from '../types';
import { getAuthHeaders } from './api';

const ETHIOPIC_REGEX = /[\u1200-\u137F]/;

let audioCtx: AudioContext | null = null;
let activeAudioEl: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

export function playChime(type: ChimeType, volume = 0.8): void {
  if (type === 'none') return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const gainLevel = Math.max(0.05, Math.min(1, volume)) * 0.25;

  const playTone = (
    freq: number,
    start: number,
    duration: number,
    wave: OscillatorType = 'sine'
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainLevel, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.04);
  };

  if (type === 'bell') {
    playTone(587.33, now, 0.75, 'sine');
    playTone(1174.66, now, 0.45, 'sine');
  } else if (type === 'chime') {
    playTone(523.25, now, 0.35, 'triangle');
    playTone(659.25, now + 0.16, 0.55, 'triangle');
  } else if (type === 'pulse') {
    playTone(440, now, 0.16, 'sine');
    playTone(440, now + 0.24, 0.16, 'sine');
    playTone(587.33, now + 0.48, 0.3, 'sine');
  }
}

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis.getVoices();
}

export function hasAmharicVoice(voices: SpeechSynthesisVoice[]): boolean {
  return voices.some(
    (v) => v.lang.toLowerCase().startsWith('am') || /amharic|ethiopic/i.test(v.name)
  );
}

export function stopSpeech(): void {
  if (activeAudioEl) {
    activeAudioEl.pause();
    activeAudioEl.currentTime = 0;
    activeAudioEl = null;
  }
  if (activeObjectUrl) {
    URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function speakWithBrowserFallback(
  text: string,
  options: {
    voiceName?: string;
    rate?: number;
    volume?: number;
    lang?: 'en' | 'am';
    onStart?: () => void;
    onEnd?: () => void;
  }
): { supported: boolean; usedAmharicVoice: boolean } {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options.onEnd?.();
    return { supported: false, usedAmharicVoice: false };
  }

  const voices = window.speechSynthesis.getVoices();
  const wantsAmharic = ETHIOPIC_REGEX.test(text) || options.lang === 'am';

  let selectedVoice: SpeechSynthesisVoice | undefined;
  if (options.voiceName) {
    selectedVoice = voices.find((v) => v.name === options.voiceName);
  }
  if (!selectedVoice && wantsAmharic) {
    selectedVoice = voices.find(
      (v) => v.lang.toLowerCase().startsWith('am') || /amharic|ethiopic/i.test(v.name)
    );
  }
  if (!selectedVoice && !wantsAmharic) {
    selectedVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('en') && v.localService) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('en'));
  }

  const utterance = new SpeechSynthesisUtterance(text);
  if (selectedVoice) {
    utterance.voice = selectedVoice;
    utterance.lang = selectedVoice.lang;
  } else {
    utterance.lang = wantsAmharic ? 'am-ET' : 'en-US';
  }
  utterance.rate = Math.max(0.5, Math.min(2, options.rate ?? 1));
  utterance.volume = Math.max(0, Math.min(1, options.volume ?? 0.9));
  utterance.onstart = () => options.onStart?.();
  utterance.onend = () => options.onEnd?.();
  utterance.onerror = () => options.onEnd?.();

  window.speechSynthesis.speak(utterance);

  const usedAmharicVoice = Boolean(
    selectedVoice &&
      (selectedVoice.lang.toLowerCase().startsWith('am') ||
        /amharic|ethiopic/i.test(selectedVoice.name))
  );
  return { supported: true, usedAmharicVoice };
}

/**
 * Speaks text in fluent Amharic or English using our server-side Neural TTS endpoint (/api/tts)
 * so it ALWAYS works on Windows, macOS, Linux, Android, and iPhone without OS voice packs.
 * Automatically falls back to the browser's speechSynthesis if offline.
 */
export function speakText(
  text: string,
  options: {
    voiceName?: string;
    gender?: 'female' | 'male';
    rate?: number;
    volume?: number;
    lang?: 'en' | 'am';
    onStart?: () => void;
    onEnd?: () => void;
  } = {}
): { supported: boolean; usedAmharicVoice: boolean } {
  const cleaned = text.trim();
  if (!cleaned) return { supported: false, usedAmharicVoice: false };

  stopSpeech();
  const wantsAmharic = ETHIOPIC_REGEX.test(cleaned) || options.lang === 'am';

  // Kick off real Neural TTS asynchronously
  options.onStart?.();
  void (async () => {
    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({
          text: cleaned.slice(0, 600),
          lang: wantsAmharic ? 'am' : 'en',
          gender: options.gender ?? 'female',
          rate: options.rate ?? 1.0,
        }),
      });
      if (!response.ok) {
        throw new Error(`TTS HTTP ${response.status}`);
      }
      const blob = await response.blob();
      if (!blob || blob.size === 0) {
        throw new Error('Empty audio stream');
      }
      const url = URL.createObjectURL(blob);
      activeObjectUrl = url;
      const audio = new Audio(url);
      audio.volume = Math.max(0, Math.min(1, options.volume ?? 0.9));
      activeAudioEl = audio;
      audio.onended = () => {
        stopSpeech();
        options.onEnd?.();
      };
      audio.onerror = () => {
        stopSpeech();
        speakWithBrowserFallback(cleaned, options);
      };
      await audio.play();
    } catch {
      // Smooth offline fallback to device speechSynthesis
      speakWithBrowserFallback(cleaned, options);
    }
  })();

  return { supported: true, usedAmharicVoice: wantsAmharic };
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.requestPermission();
}

export function showBrowserNotification(title: string, body: string): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  try {
    new Notification(title, { body });
    return true;
  } catch {
    return false;
  }
}
