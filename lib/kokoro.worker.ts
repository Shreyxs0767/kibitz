/// <reference lib="webworker" />
/**
 * Kibby's natural voice: the open Kokoro-82M model (Apache-2.0) running in a
 * background thread, so speaking never freezes the board. On computers with
 * WebGPU it runs on the graphics chip (several times faster, a ~300 MB download);
 * elsewhere on the CPU (~90 MB). Either is downloaded once and cached.
 */
import { KokoroTTS } from "kokoro-js";

type Voice = NonNullable<NonNullable<Parameters<KokoroTTS["generate"]>[1]>["voice"]>;

let model: Promise<KokoroTTS> | null = null;
// One sentence at a time; anything older than `skipBefore` was cancelled (the user moved on)
let queue: Promise<void> = Promise.resolve();
let skipBefore = 0;
let waiting = 0;

// `light`: a phone or tablet, which must never load the 300 MB WebGPU model
type Job = { id: number; text: string; voice: string; light?: boolean } | { cancelBefore: number };

self.onmessage = (e: MessageEvent<Job>) => {
  if ("cancelBefore" in e.data) {
    skipBefore = e.data.cancelBefore;
    return;
  }
  const job = e.data;
  waiting++;
  queue = queue
    .then(() => (job.id < skipBefore ? undefined : run(job)))
    .then(() => {
      // Tells the page nothing is running, for its crash guard
      if (--waiting === 0) self.postMessage({ type: "idle" });
    });
};

const progress_callback = (p: { status: string; progress?: number; file?: string }) => {
  if (p.status === "progress" && p.file?.endsWith(".onnx")) self.postMessage({ type: "progress", progress: p.progress ?? 0 });
};

async function load(light = false): Promise<KokoroTTS> {
  const gpu = light ? undefined : (self.navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu;
  if (gpu && (await gpu.requestAdapter().catch(() => null))) {
    try {
      // The library's advice: fp32 on WebGPU (smaller types sound broken there)
      return await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "fp32", device: "webgpu", progress_callback });
    } catch {
      // Fall through to the CPU version
    }
  }
  return KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "q8", device: "wasm", progress_callback });
}

async function run({ id, text, voice, light }: { id: number; text: string; voice: string; light?: boolean }) {
  try {
    model ??= load(light);
    const tts = await model;
    self.postMessage({ type: "ready" });
    // A touch quicker than default: natural conversational pace without changing the pitch
    const audio = await tts.generate(text, { voice: voice as Voice, speed: 1.08 });
    const samples = audio.audio as Float32Array;
    self.postMessage({ type: "audio", id, samples, rate: audio.sampling_rate }, [samples.buffer]);
  } catch (err) {
    model = null;
    self.postMessage({ type: "error", id, message: err instanceof Error ? err.message : String(err) });
  }
}
