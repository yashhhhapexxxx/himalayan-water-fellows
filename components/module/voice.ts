import { useSyncExternalStore } from "react";
import type { Lang } from "@/content/types";

/** Only voices stored on the device: the others send the words to a company's server. */
const find = (lang: Lang) => {
  const own = speechSynthesis.getVoices().filter((v) => v.localService && v.lang.toLowerCase().startsWith(lang));
  return own.find((v) => /[-_]in/i.test(v.lang)) ?? own[0];
};
const has = () => "speechSynthesis" in window;
const subscribe = (fn: () => void) => {
  if (!has()) return () => {};
  speechSynthesis.addEventListener("voiceschanged", fn); // phones load their voices late
  return () => speechSynthesis.removeEventListener("voiceschanged", fn);
};
export const useVoice = (lang: Lang) => useSyncExternalStore(subscribe, () => has() && Boolean(find(lang)), () => false);

/** Reads one sentence aloud. Returns a function that stops it; `done` runs only when it ends by itself. */
export function speak(text: string, lang: Lang, rate: number, done: () => void) {
  const words = new SpeechSynthesisUtterance(text);
  words.voice = find(lang) ?? null;
  words.lang = `${lang}-IN`;
  words.rate = rate;
  let over = false;
  const end = () => {
    if (over) return;
    over = true;
    clearTimeout(limit);
    done();
  };
  words.onend = words.onerror = end;
  // Some phones never say that they have finished, and the story must not wait for ever.
  const limit = setTimeout(end, 5000 + (text.length * 130) / rate);
  speechSynthesis.cancel();
  speechSynthesis.speak(words);
  return () => {
    over = true;
    clearTimeout(limit);
    speechSynthesis.cancel();
  };
}
