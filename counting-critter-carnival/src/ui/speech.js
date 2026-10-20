/**
 * Abstract read-aloud interface. The browser's speechSynthesis is one implementation;
 * a native text-to-speech bridge can replace `backend` later without touching the UI.
 */
const browserBackend = {
  available: () => typeof window !== 'undefined' && 'speechSynthesis' in window,
  speak(text) {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.9;
    window.speechSynthesis.speak(u);
  },
};

let backend = browserBackend;
export function setSpeechBackend(b) { backend = b; }

export function speak(text) {
  try { if (backend.available()) backend.speak(text); } catch { /* speech is optional */ }
}

/** "7 × 8" becomes "7 times 8" so speech engines read it naturally. */
export function equationToSpeech(text) {
  return text
    .replace(/×/g, ' times ').replace(/÷/g, ' divided by ').replace(/−/g, ' minus ')
    .replace(/\+/g, ' plus ').replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
}
