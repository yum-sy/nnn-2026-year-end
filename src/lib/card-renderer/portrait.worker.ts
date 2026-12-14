import lightLogo from '../../assets/logo-white.png';
import darkLogo from '../../assets/logo-black.png';
import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';

const logos = new Map<string, Promise<ImageBitmap>>();
function jerseyLogo(white: boolean, root: string) {
  const path = white ? darkLogo : lightLogo;
  let logo = logos.get(path);
  if (!logo) {
    logo = fetch(new URL(path, root)).then(async response => {
      if (!response.ok) throw Error('Missing jersey logo');
      return createImageBitmap(await response.blob());
    }).catch(error => { logos.delete(path); throw error; });
    logos.set(path, logo);
  }
  return logo;
}

let model: Promise<ImageSegmenter> | undefined;
self.onmessage = async ({ data }: MessageEvent<{ image: ImageBitmap; root: string; number: string; white: boolean }>) => {
  const { image, root, number, white } = data;
  try {
    model ??= FilesetResolver.forVisionTasks(root + (import.meta.env.DEV ? 'node_modules/@mediapipe/tasks-vision/wasm' : 'vision')).then(files =>
      ImageSegmenter.createFromOptions(files, {
        baseOptions: { modelAssetPath: root + 'models/selfie_multiclass_256x256.tflite' },
        canvas: new OffscreenCanvas(1, 1), outputCategoryMask: true, outputConfidenceMasks: false,
      }));
    const segmenter = await model;
    const size = Math.min(1, 1200 / Math.max(image.width, image.height));
    const w = Math.round(image.width * size), h = Math.round(image.height * size);
    const out = new OffscreenCanvas(w, h), ctx = out.getContext('2d')!;
    ctx.drawImage(image, 0, 0, w, h);
    const result = segmenter.segment(image);
    try {
      const mask = result.categoryMask!;
      const labels = mask.getAsUint8Array(), mw = mask.width, mh = mask.height;
      const matte = new OffscreenCanvas(mw, mh), clothes = new OffscreenCanvas(mw, mh);
      const mc = matte.getContext('2d')!, cc = clothes.getContext('2d')!;
      const person = mc.createImageData(mw, mh), kit = cc.createImageData(mw, mh);
      let body = 0, top = mh, bottom = 0, faceTop = mh, faceBottom = 0;
      for (let i = 0; i < labels.length; i++) {
        if (labels[i]) { person.data[i * 4 + 3] = 255; body++; }
        if (labels[i] === 3) {
          faceTop = Math.min(faceTop, Math.floor(i / mw));
          faceBottom = Math.max(faceBottom, Math.floor(i / mw));
        }
        if (labels[i] === 4) {
          kit.data[i * 4 + 3] = 255;
          top = Math.min(top, Math.floor(i / mw)); bottom = Math.max(bottom, Math.floor(i / mw));
        }
      }
      if (body < mw * mh * 0.015) throw Error('No subject');
      mc.putImageData(person, 0, 0); cc.putImageData(kit, 0, 0);
      if (bottom > top) {
        const faceHeight = faceBottom - faceTop;
        const torsoTop = faceHeight > 0 ? Math.max(top, faceBottom - faceHeight * 0.12) : top;
        const torsoSpan = Math.min(bottom - torsoTop + 1, faceHeight > 0 ? faceHeight * 2.5 : mh);
        const y = torsoTop * h / mh, height = Math.max(1, torsoSpan) * h / mh;
        const chest = Math.min(mh - 1, Math.max(0, Math.round(torsoTop + torsoSpan * 0.32)));
        let left = mw, right = -1;
        for (let x = 0; x < mw; x++) if (labels[chest * mw + x] === 4) { left = Math.min(left,x); right = x; }
        const width = (right - left + 1) * w / mw, cx = (left + right) * w / (2 * mw);
        const fabric = new OffscreenCanvas(w,h), fc = fabric.getContext('2d')!;
        // Retain broad lighting folds while removing printed logos and seams.
        const lightMap = new OffscreenCanvas(40, Math.max(1, Math.round(40*h/w)));
        lightMap.getContext('2d')!.drawImage(image,0,0,lightMap.width,lightMap.height);
        fc.drawImage(lightMap,0,0,w,h);
        const pixels = fc.getImageData(0,0,w,h);
        for (let i = 0; i < pixels.data.length; i += 4) {
          const light = 0.30*pixels.data[i] + 0.59*pixels.data[i+1] + 0.11*pixels.data[i+2];
          const shade = white ? 170 + light * 0.32 : 8 + light * 0.16;
          pixels.data[i] = pixels.data[i+1] = pixels.data[i+2] = shade;
        }
        fc.putImageData(pixels,0,0);
        if (width > 0) {
          fc.strokeStyle = white ? '#181818' : '#fafafa'; fc.lineWidth = width * 0.024;
          for (const sign of [-1,1]) {
            fc.beginPath(); fc.moveTo(cx + sign * width * 0.38,y);
            fc.lineTo(cx + sign * width * 0.49,y + height); fc.stroke();
          }
          fc.lineJoin = 'round';
          fc.beginPath(); fc.moveTo(cx-width*0.17,y-height*0.02);
          fc.lineTo(cx,y+height*0.095); fc.lineTo(cx+width*0.17,y-height*0.02); fc.stroke();
          fc.textAlign = 'center'; fc.fillStyle = white ? '#151515' : '#fafafa';
          const logo = await jerseyLogo(white, root);
          const mid = Math.min(mw-1, Math.max(0, Math.round(cx*mw/w)));
          let neck = Math.max(0,Math.floor(torsoTop));
          while (neck < bottom && labels[neck*mw+mid] !== 4) neck++;
          const start = Math.max(y + height*0.12, (neck+2)*h/mh);
          const space = Math.max(0, Math.min(y+height,(bottom+1)*h/mh)-start);
          const logoWidth = Math.min(width*0.38, space*0.38*logo.width/logo.height);
          const logoHeight = logoWidth*logo.height/logo.width;
          fc.drawImage(logo, cx-logoWidth/2, start, logoWidth, logoHeight);
          const digitSize = Math.min(width*0.32,space*0.44);
          fc.font = 'bold ' + digitSize + 'px sans-serif';
          fc.fillText(number,cx,start + logoHeight + digitSize*0.88);
        }
        fc.globalCompositeOperation = 'destination-in'; fc.drawImage(clothes,0,0,w,h);
        ctx.drawImage(fabric,0,0);
      }
      ctx.globalCompositeOperation = 'destination-in';ctx.drawImage(matte,0,0,w,h);
      const output = out.transferToImageBitmap();
      self.postMessage({ output }, { transfer: [output] });
    } finally { result.close(); }
  } catch { self.postMessage({ output: null }); }
  finally { image.close(); }
};
