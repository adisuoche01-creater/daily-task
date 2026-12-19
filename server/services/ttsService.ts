import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const ETHIOPIC_REGEX = /[\u1200-\u137F]/;

export const NEURAL_VOICES = {
  am: {
    female: 'am-ET-MekdesNeural',
    male: 'am-ET-AmehaNeural',
  },
  en: {
    female: 'en-US-AriaNeural',
    male: 'en-US-GuyNeural',
  },
} as const;

export function containsAmharic(text: string): boolean {
  return ETHIOPIC_REGEX.test(text);
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export interface TtsSynthesisResult {
  audio: Buffer;
  voice: string;
  language: 'am' | 'en';
}

export async function synthesizeNeuralSpeech(
  text: string,
  options: { lang?: 'am' | 'en'; gender?: 'female' | 'male'; rate?: number } = {}
): Promise<TtsSynthesisResult> {
  const cleaned = text.trim().slice(0, 600);
  if (!cleaned) {
    throw new Error('Speech text cannot be empty.');
  }

  // Always pick Amharic voice when text contains Ethiopic script or user chose Amharic
  const language: 'am' | 'en' =
    containsAmharic(cleaned) || options.lang === 'am' ? 'am' : 'en';
  const gender: 'female' | 'male' = options.gender === 'male' ? 'male' : 'female';
  const voice = NEURAL_VOICES[language][gender];

  // Map 0.6..1.6 multiplier to signed percentage string (e.g. "+10%", "-15%")
  const clampedRate = Math.max(0.6, Math.min(1.6, Number(options.rate ?? 1.0)));
  const pct = Math.round((clampedRate - 1.0) * 100);
  const rateStr = `${pct >= 0 ? '+' : ''}${pct}%`;

  const tts = new MsEdgeTTS();
  let timeoutHandle: NodeJS.Timeout | null = null;

  try {
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);

    const streamPromise = (async () => {
      const { audioStream } = tts.toStream(escapeXml(cleaned), { rate: rateStr });
      const chunks: Buffer[] = [];
      for await (const chunk of audioStream) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      return Buffer.concat(chunks);
    })();

    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timeoutHandle = setTimeout(() => {
        reject(new Error('Neural TTS synthesis timed out.'));
      }, 12_000);
    });

    const audio = await Promise.race([streamPromise, timeoutPromise]);
    if (!audio || audio.length === 0) {
      throw new Error('Neural TTS returned empty audio.');
    }
    return { audio, voice, language };
  } finally {
    if (timeoutHandle) clearTimeout(timeoutHandle);
    try {
      tts.close();
    } catch {
      // Ignore socket close error
    }
  }
}
