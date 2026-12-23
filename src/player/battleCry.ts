const CRY_KEY = "spinjitzu_battle_cry";
const NAME_KEY = "spinjitzu_battle_cry_name";
const LONGEST_SECONDS = 6;
export const RECORD_MS = 2500;
const LARGEST_BYTES = 1_500_000;

export function cryName(): string | null {
  return localStorage.getItem(NAME_KEY);
}

export function forgetCry(): void {
  localStorage.removeItem(CRY_KEY);
  localStorage.removeItem(NAME_KEY);
}

function bytesOf(encoded: string): ArrayBuffer {
  return Uint8Array.from(atob(encoded), (letter) => letter.charCodeAt(0)).buffer;
}

function encode(bytes: Uint8Array): string {
  let text = "";
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}

export async function loadCry(ctx: AudioContext): Promise<AudioBuffer | null> {
  const encoded = localStorage.getItem(CRY_KEY);
  if (!encoded) return null;
  try {
    return await ctx.decodeAudioData(bytesOf(encoded));
  } catch {
    return null;
  }
}

export async function recordCry(ctx: AudioContext): Promise<void> {
  if (!navigator.mediaDevices) throw new Error("This computer has no microphone the app can use.");
  const microphone = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => {
    throw new Error("The app could not use your microphone.");
  });
  const recorder = new MediaRecorder(microphone);
  const parts: Blob[] = [];
  recorder.ondataavailable = ({ data }) => parts.push(data);
  const finished = new Promise((done) => {
    recorder.onstop = done;
  });
  recorder.start();
  window.setTimeout(() => recorder.stop(), RECORD_MS);
  await finished;
  microphone.getTracks().forEach((track) => track.stop());
  await saveCry(ctx, new File(parts, "Your voice"));
}

export async function saveCry(ctx: AudioContext, file: File): Promise<void> {
  if (file.size > LARGEST_BYTES) throw new Error("That file is too big. Use a clip under 1.5 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  let seconds: number;
  try {
    seconds = (await ctx.decodeAudioData(bytes.slice().buffer)).duration;
  } catch {
    throw new Error("That file is not a sound this app can play. Try an MP3 or WAV.");
  }
  if (seconds > LONGEST_SECONDS) throw new Error(`Use a clip of ${LONGEST_SECONDS} seconds or less.`);
  localStorage.setItem(CRY_KEY, encode(bytes));
  localStorage.setItem(NAME_KEY, file.name);
}
