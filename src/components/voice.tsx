"use client";

let shared: AudioContext | null = null;

export function primeVoice() {
  if (!shared || shared.state === "closed") shared = new AudioContext();
  if (shared.state === "suspended") void shared.resume();
  return shared;
}

export async function speak(base64: string) {
  const context = shared ?? primeVoice();
  await context.resume();
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  const copy = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const buffer = await context.decodeAudioData(copy);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  source.start();
}

export function Voice({ audio, mime }: { audio: string; mime?: string }) {
  const src = `data:${mime || "audio/mpeg"};base64,${audio}`;
  return (
    <div className="mt-6 border border-line bg-card px-5 py-4">
      <p className="text-sm font-semibold">Oso</p>
      <p className="mt-1 text-sm text-muted">Escucha el aviso de este paso.</p>
      <audio className="mt-3 w-full max-w-full" controls playsInline src={src} />
    </div>
  );
}
