/// <reference lib="webworker" />
/**
 * Kibby's natural voice: the open Kokoro-82M model (Apache-2.0) running in a
 * background thread, so speaking never freezes the board. The model downloads
 * once (about 90 MB) and the browser caches it.
 */
import { KokoroTTS } from "kokoro-js";

type Voice = NonNullable<NonNullable<Parameters<KokoroTTS["generate"]>[1]>["voice"]>;

let model: Promise<KokoroTTS> | null = null;
// One sentence at a time; anything older than `skipBefore` was cancelled (the user moved on)
let queue: Promise<void> = Promise.resolve();
let skipBefore = 0;

type Job = { id: number; text: string; voice: string } | { cancelBefore: number };

self.onmessage = (e: MessageEvent<Job>) => {
  if ("cancelBefore" in e.data) {
    skipBefore = e.data.cancelBefore;
    return;
  }
  const job = e.data;
  queue = queue.then(() => (job.id < skipBefore ? undefined : run(job)));
};

async function run({ id, text, voice }: { id: number; text: string; voice: string }) {
  try {
    model ??= KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", {
      dtype: "q8",
      device: "wasm",
      progress_callback: (p: { status: string; progress?: number; file?: string }) => {
        if (p.status === "progress" && p.file?.endsWith(".onnx")) self.postMessage({ type: "progress", progress: p.progress ?? 0 });
      },
    });
    const tts = await model;
    self.postMessage({ type: "ready" });
    // A touch slower than normal reads as calm rather than rushed
    const audio = await tts.generate(text, { voice: voice as Voice, speed: 0.92 });
    const samples = audio.audio as Float32Array;
    self.postMessage({ type: "audio", id, samples, rate: audio.sampling_rate }, [samples.buffer]);
  } catch (err) {
    model = null;
    self.postMessage({ type: "error", id, message: err instanceof Error ? err.message : String(err) });
  }
}
