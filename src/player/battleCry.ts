const CRY_KEY = "spinjitzu_battle_cry";
const NAME_KEY = "spinjitzu_battle_cry_name";
const LONGEST_SECONDS = 6;
const QUIETEST_PEAK = 0.03;
const RECORD_MS = 2500;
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

export function peakOf(clip: Pick<AudioBuffer, "getChannelData" | "numberOfChannels">): number {
  let peak = 0;
  for (let channel = 0; channel < clip.numberOfChannels; channel += 1) {
    for (const sample of clip.getChannelData(channel)) peak = Math.max(peak, Math.abs(sample));
  }
  return peak;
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
  try {
    const recorder = new MediaRecorder(microphone);
    const parts: Blob[] = [];
    recorder.ondataavailable = ({ data }) => parts.push(data);
    const finished = new Promise((done) => {
      recorder.onstop = done;
    });
    recorder.start();
    window.setTimeout(() => recorder.state !== "inactive" && recorder.stop(), RECORD_MS);
    await finished;
    await saveCry(ctx, new File(parts, "Your voice"));
  } finally {
    microphone.getTracks().forEach((track) => track.stop());
  }
}

export async function saveCry(ctx: AudioContext, file: File): Promise<void> {
  if (file.size > LARGEST_BYTES) throw new Error("That file is too big. Use a clip under 1.5 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  let clip: AudioBuffer;
  try {
    clip = await ctx.decodeAudioData(bytes.slice().buffer);
  } catch {
    throw new Error("That file is not a sound this app can play. Try an MP3 or WAV.");
  }
  if (peakOf(clip) < QUIETEST_PEAK) throw new Error("That was too quiet to hear. Check the microphone and shout louder.");
  if (clip.duration > LONGEST_SECONDS) throw new Error(`Use a clip of ${LONGEST_SECONDS} seconds or less.`);
  localStorage.setItem(CRY_KEY, encode(bytes));
  localStorage.setItem(NAME_KEY, file.name);
}
