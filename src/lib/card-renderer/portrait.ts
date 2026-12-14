import PortraitWorker from './portrait.worker?worker';

const cache = new Map<string, Promise<ImageBitmap | null>>();
let worker: Worker | undefined;
let queue: Promise<unknown> = Promise.resolve();

async function prepare(image: HTMLImageElement, number: string, white: boolean, cutout = false) {
  if (!window.OffscreenCanvas || !window.createImageBitmap) return null;
  const input = await createImageBitmap(image);
  worker ??= new PortraitWorker();
  const active = worker;
  return new Promise<ImageBitmap | null>(resolve => {
    const finish = (output: ImageBitmap | null) => {
      clearTimeout(timer);
      if (!output) { active.terminate(); worker = undefined; }
      resolve(output);
    };
    const timer = window.setTimeout(() => finish(null), 30000);
    active.onmessage = e => finish(e.data.output);
    active.onerror = () => finish(null);
    active.postMessage({ image: input, number, white, cutout, root: new URL(import.meta.env.BASE_URL, location.origin).href }, [input]);
  });
}

/** AI 화보에서 인물만 오려 사진 영역에 다시 배치한 그림. 실패하면 null (호출 측이 원래 화보를 쓴다). */
export function cutoutPortrait(id: string, image: HTMLImageElement) { return uniformPortrait(id, image, '', false, true); }

export function uniformPortrait(id: string, image: HTMLImageElement, number: string, white: boolean, cutout = false) {
  const cached = cache.get(id);
  if (cached) return cached;
  const next = queue.then(() => prepare(image, number, white, cutout)).catch(() => null);
  queue = next;
  cache.set(id,next);
  if (cache.size > 5) cache.delete(cache.keys().next().value!);
  return next;
}
