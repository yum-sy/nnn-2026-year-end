import { ApiError } from '../features/api/client';

const MAX_SIDE = 1600;              // 얼굴 재현에 충분한 해상도 유지
const MAX_BYTES = 10 * 1024 * 1024; // 업로드 최대 용량

async function decode(file: Blob): Promise<{ src: CanvasImageSource; w: number; h: number; close?: () => void }> {
  // 1) createImageBitmap + EXIF 방향 적용
  if ('createImageBitmap' in window) {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { src: bmp, w: bmp.width, h: bmp.height, close: () => bmp.close() };
    } catch { /* 아래 방식으로 재시도 */ }
  }
  // 2) <img> (최신 브라우저는 EXIF 방향을 자동 적용, iOS Safari는 HEIC도 디코딩)
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error('decode')); img.src = url; });
    return { src: img, w: img.naturalWidth, h: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new ApiError('UNSUPPORTED_FORMAT');
  }
}

const toBlob = (c: HTMLCanvasElement, q: number) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new ApiError('INVALID_IMAGE'))), 'image/jpeg', q));

/** 선택한 사진을 방향 보정·크기 최적화한 JPEG로 변환한다 (HEIC 등도 디코딩 가능하면 JPEG로 변환). */
export async function preparePhoto(file: File): Promise<Blob> {
  const isImage = file.type ? file.type.startsWith('image/') : /\.(jpe?g|png|webp|heic|heif|gif|bmp)$/i.test(file.name);
  if (!isImage) throw new ApiError('UNSUPPORTED_FORMAT');
  const { src, w, h, close } = await decode(file);
  if (!w || !h) throw new ApiError('INVALID_IMAGE');
  const s = Math.min(1, MAX_SIDE / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * s); canvas.height = Math.round(h * s);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
  close?.();
  let blob = await toBlob(canvas, 0.9);
  if (blob.size > MAX_BYTES) blob = await toBlob(canvas, 0.75);
  canvas.width = canvas.height = 0;
  if (blob.size > MAX_BYTES) throw new ApiError('INVALID_IMAGE');
  return blob;
}
