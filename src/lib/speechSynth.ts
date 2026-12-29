/**
 * Lightweight browser speechSynthesis helper for offline spoken practice,
 * Easy Voice Mode narration, and Community Wisdom read-aloud across devices.
 */

export function canSpeakAloud(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking(): void {
  if (!canSpeakAloud()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore cancel errors
  }
}

export function speakAloud(
  text: string,
  languageCode: string = 'en',
  options?: { rate?: number; volume?: number; onEnd?: () => void }
): boolean {
  if (!canSpeakAloud() || !text.trim()) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = languageCode || 'en';
    utterance.rate = options?.rate ?? 0.96;
    utterance.volume = Math.max(0.1, Math.min(1, options?.volume ?? 1));
    if (options?.onEnd) {
      utterance.onend = options.onEnd;
      utterance.onerror = options.onEnd;
    }
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
