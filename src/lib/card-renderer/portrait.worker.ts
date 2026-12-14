import { drawJersey } from './jersey';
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

    const result = segmenter.segment(image);
    try {
      const mask = result.categoryMask!;
      const labels = mask.getAsUint8Array(), mw = mask.width, mh = mask.height;
      let faceStart = mh, faceEnd = -1, edgeCloth = 0, faceX = 0, faceCount = 0;
      for (let i=0; i<labels.length; i++) {
        if (labels[i] === 3) {
          const y = Math.floor(i/mw);
          faceStart = Math.min(faceStart,y); faceEnd = Math.max(faceEnd,y);
          faceX += i%mw; faceCount++;
        }
        if (i >= mw*(mh-1) && labels[i] === 4) edgeCloth++;
      }
      // A tight headshot may end mid-shirt. Extend only the cloth visible at the bottom edge.
      const extra = edgeCloth > mw*0.20 && faceEnd>faceStart
        ? Math.max(0,Math.ceil(faceEnd + (faceEnd-faceStart)*1.7 - mh)) : 0;
      const maskH = mh + extra, canvasH = Math.round(h*maskH/mh);
      const portraitH = Math.max(canvasH,Math.ceil((faceEnd+Math.max(0,faceEnd-faceStart)*4)*h/mh));
      const out = new OffscreenCanvas(w,portraitH), ctx = out.getContext('2d')!;
      ctx.drawImage(image,0,0,w,h);
      const matte = new OffscreenCanvas(mw, maskH), clothes = new OffscreenCanvas(mw, maskH);
      const mc = matte.getContext('2d')!, cc = clothes.getContext('2d')!;
      const person = mc.createImageData(mw, maskH), kit = cc.createImageData(mw, maskH);
      let body = 0, top = mh, bottom = 0, faceTop = mh, faceBottom = 0;
      for (let i = 0; i < labels.length; i++) {
        if (labels[i] && !(labels[i] === 5 && Math.floor(i/mw) > faceEnd)) { person.data[i * 4 + 3] = 255; body++; }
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
      for (let y=mh; y<maskH; y++) {
        for (let x=0; x<mw; x++) if (labels[(mh-1)*mw+x]===4) {
          const alpha=(y*mw+x)*4+3;
          person.data[alpha]=kit.data[alpha]=255;
        }
      }
      if (extra) bottom=maskH-1;
      mc.putImageData(person, 0, 0); cc.putImageData(kit, 0, 0);
      let numberBaseline = 0;
      if (bottom > top) {
        const faceHeight = faceBottom - faceTop;
        const torsoTop = faceHeight > 0 ? Math.max(top, faceBottom - faceHeight * 0.12) : top;
        const torsoSpan = Math.min(bottom - torsoTop + 1, faceHeight > 0 ? faceHeight * 2.5 : mh);
        const y = torsoTop * h / mh, height = Math.max(1, torsoSpan) * h / mh;
        const chest = Math.min(mh - 1, Math.max(0, Math.round(torsoTop + torsoSpan * 0.32)));
        let left = mw, right = -1;
        for (let x = 0; x < mw; x++) if (labels[chest * mw + x] === 4) { left = Math.min(left,x); right = x; }
        const width = (right - left + 1) * w / mw, cx = (left + right) * w / (2 * mw);
        // Remove the original cloth, leaving the player's face, hair and exposed arms.
        ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(matte,0,0,w,canvasH);
        ctx.globalCompositeOperation = 'destination-out'; ctx.drawImage(clothes,0,0,w,canvasH);
        ctx.globalCompositeOperation = 'destination-over';
        const faceSize = Math.max(0,faceHeight*h/mh);
        const kitWidth = faceSize ? Math.max(faceSize*2.3, Math.min(width*1.34,faceSize*3.5)) : width*1.34;
        const kitHeight = Math.max(height*1.25,kitWidth*1.05);
        const shoulder = Math.max(top*h/mh, y-faceSize*0.20);
        numberBaseline = shoulder + kitHeight*286/560;
        const jersey = new OffscreenCanvas(w,portraitH), cloth = jersey.getContext('2d')!;
        const pixels=ctx.getImageData(0,0,w,h).data;
        const skin=[0,0,0]; let samples=0;
        for(let my=faceStart;my<=faceEnd;my+=3) for(let mx=0;mx<mw;mx+=3) {
          if(labels[my*mw+mx]!==3) continue;
          const j=4*(Math.floor(my*h/mh)*w+Math.floor(mx*w/mw));
          if(pixels[j+3]<200) continue;
          for(let ch=0;ch<3;ch++) skin[ch]+=pixels[j+ch];
          samples++;
        }
        const bodyCenter = faceCount ? cx*0.25+(faceX/faceCount*w/mw)*0.75 : cx;
        drawJersey(cloth,bodyCenter,shoulder,kitWidth,kitHeight,white,number,await jerseyLogo(white,root),
          samples ? skin.map(v=>v/samples) : null);
        ctx.drawImage(jersey,0,0);
        ctx.globalCompositeOperation = 'source-over';
      } else {
        ctx.globalCompositeOperation = 'destination-in';ctx.drawImage(matte,0,0,w,canvasH);
      }
      let framed = out;
      if (faceCount && faceEnd-faceStart > mh*0.07) {
        framed = new OffscreenCanvas(960,1000);
        const frame = framed.getContext('2d')!;
        const faceY = faceStart*h/mh;
        const fitPrint = numberBaseline > faceY ? (790-145)/(numberBaseline-faceY) : Infinity;
        const factor = Math.min(2.5, 335 / ((faceEnd-faceStart)*h/mh), fitPrint);
        const center = faceX/faceCount*w/mw;
        frame.drawImage(out,480-center*factor,145-faceStart*h/mh*factor,w*factor,portraitH*factor);
      }
      const output = framed.transferToImageBitmap();
      self.postMessage({ output }, { transfer: [output] });
    } finally { result.close(); }
  } catch { self.postMessage({ output: null }); }
  finally { image.close(); }
};
