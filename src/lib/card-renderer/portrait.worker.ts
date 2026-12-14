import { FaceLandmarker, FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';
import bodyAsset from '../../assets/athlete-body.webp';
import materialAsset from '../../assets/athlete-materials.png';
import lightLogo from '../../assets/logo-white.png';
import darkLogo from '../../assets/logo-black.png';

async function loadModels(root: string) {
  const files = await FilesetResolver.forVisionTasks(root + (import.meta.env.DEV ? 'node_modules/@mediapipe/tasks-vision/wasm' : 'vision'));
  return Promise.all([
    ImageSegmenter.createFromOptions(files, {baseOptions:{modelAssetPath:root+'models/selfie_multiclass_256x256.tflite'},canvas:new OffscreenCanvas(1,1),outputCategoryMask:true,outputConfidenceMasks:false}),
    FaceLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:root+'models/face_landmarker.task'},canvas:new OffscreenCanvas(1,1),numFaces:1}),
  ]);
}
let models: ReturnType<typeof loadModels> | undefined;
const assets = new Map<string,Promise<ImageBitmap>>();
function bitmap(path:string, root:string) {
  if (!assets.has(path)) assets.set(path,fetch(new URL(path,root)).then(async r=>{
    if (!r.ok) throw Error('Portrait asset unavailable');
    return createImageBitmap(await r.blob());
  }));
  return assets.get(path)!;
}
function surface(w:number,h:number) { return new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true})!; }
const jaw = [234,93,132,58,172,136,150,149,176,148,152,377,400,378,379,365,397,288,361,323,454];
/**
 * AI 화보용: 인물만 오려 사진 영역(1200×1250)에 다시 배치한다.
 * 화보의 배경을 버리고 카드 배경·이펙트 위에 인물을 올리기 위한 것. 유니폼은 건드리지 않는다.
 * 인물을 조금 줄이고 머리 위에 여백을 둬, 가슴 인쇄가 아래 정보 패널에 가리지 않게 한다.
 */
// The selfie model segments people but can discard a basketball touching a hand.
// Look for a round patch of orange leather whose rim meets the player's mask.
function retainBasketball(person: OffscreenCanvasRenderingContext2D, matte: OffscreenCanvasRenderingContext2D) {
  const w = 100, h = Math.round(w * person.canvas.height / person.canvas.width);
  const probe = surface(w, h);
  probe.drawImage(person.canvas, 0, 0, w, h);
  const rgb = probe.getImageData(0, 0, w, h).data;
  probe.clearRect(0, 0, w, h);
  probe.drawImage(matte.canvas, 0, 0, w, h);
  const mask = probe.getImageData(0, 0, w, h).data;
  const orange = (i: number) => rgb[i] > 66 && rgb[i] > 1.46 * rgb[i+1] && rgb[i+1] > 1.32 * rgb[i+2] && rgb[i]-rgb[i+2] > 52;
  const angles = Array.from({length: 24}, (_, i) => [Math.cos(i*Math.PI/12), Math.sin(i*Math.PI/12)]);
  let best = 0.68, circle: number[] | undefined;
  for (let y=Math.floor(h*.42); y<h-6; y++) for (let x=4; x<w-4; x++) {
    if (!orange(4*(y*w+x))) continue;
    for (let radius=7; radius<=23; radius++) {
      let inside=0, outside=0, touches=0, samples=0;
      for (const [dx,dy] of angles) {
        const index=(scale:number)=> {
          const px=Math.round(x+scale*radius*dx), py=Math.round(y+scale*radius*dy);
          return px<0||px>=w||py<0||py>=h ? -1 : 4*(py*w+px);
        };
        const inner=index(.85), outer=index(1.09);
        if(inner<0 || outer<0) continue;
        samples++;
        inside+=Number(orange(inner)); outside+=Number(orange(outer)); touches+=Number(mask[outer+3]>128 || mask[inner+3]>128);
      }
      const score=(inside-outside)/Math.max(1,samples);
      if(samples>=18 && touches>=2 && score>best) {best=score;circle=[x,y,radius];}
    }
  }
  if(circle) {
    const scale=matte.canvas.width/w;
    matte.beginPath(); matte.arc(circle[0]*scale,circle[1]*scale,circle[2]*scale,0,2*Math.PI); matte.fill();
  }
}

async function cutout(image: ImageBitmap, root: string) {
  models ??= loadModels(root);
  const [segmenter] = await models;
  const ratio = Math.min(1, 1200 / Math.max(image.width, image.height));
  const w = Math.round(image.width * ratio), h = Math.round(image.height * ratio);
  const person = surface(w, h); person.drawImage(image, 0, 0, w, h);
  const segmented = segmenter.segment(person.canvas);
  let top = h, bottom = 0, left = w, right = 0;
  try {
    const mask = segmented.categoryMask!, mw = mask.width, mh = mask.height;
    const matte = surface(mw, mh), pixels = matte.createImageData(mw, mh), labels = mask.getAsUint8Array();
    let count = 0, face = 0;
    for (let i = 0; i < labels.length; i++) if (labels[i] !== 0) {
      pixels.data[i * 4 + 3] = 255; count++; if (labels[i] === 3) face++;
      const x = i % mw, y = (i - x) / mw;
      if (y < top) top = y; if (y > bottom) bottom = y; if (x < left) left = x; if (x > right) right = x;
    }
    // 인물을 제대로 못 찾았으면(얼굴이 없거나 너무 작으면) 오리지 않는다. 호출 측이 원래 화보를 그대로 쓴다
    if (count < labels.length * 0.12 || face < labels.length * 0.015) throw Error('No person');
    bottom = (bottom + 1) * h / mh; top = top * h / mh; left = left * w / mw; right = (right + 1) * w / mw;
    matte.putImageData(pixels, 0, 0);
    retainBasketball(person, matte);
    person.globalCompositeOperation = 'destination-in';
    person.drawImage(matte.canvas, 0, 0, w, h);
  } finally { segmented.close(); }
  const W = 1200, H = 1250;
  // The LEGENDARY strip starts at y=1168 on the card canvas.
  const portraitBottom = 1160;
  const headroom = 100;
  const k = Math.min(0.9 * W / w, (portraitBottom - headroom) / Math.max(1, bottom - top));
  const frame = surface(W, H);
  const dx = Math.min(Math.max(W / 2 - ((left + right) / 2) * k, 0), W - w * k); // 인물 중심을 가운데로, 화보가 사진 영역을 벗어나지 않는 범위에서
  const dy = portraitBottom - bottom * k;
  frame.drawImage(person.canvas, dx, dy, w * k, h * k);
  return frame.canvas.transferToImageBitmap();
}

self.onmessage = async ({data}:MessageEvent<{image:ImageBitmap;root:string;number:string;white:boolean;cutout?:boolean}>)=>{
  const {image,root,number,white}=data;
  if (data.cutout) {
    try { const output = await cutout(image, root); self.postMessage({output},{transfer:[output]}); }
    catch { self.postMessage({output:null}); }
    finally { image.close(); }
    return;
  }
  try {
    models ??= loadModels(root);
    const [[segmenter,landmarker],body,material,logo]=await Promise.all([models,bitmap(bodyAsset,root),bitmap(materialAsset,root),bitmap(white?darkLogo:lightLogo,root)]);
    const ratio=Math.min(1,1200/Math.max(image.width,image.height));
    const w=Math.round(image.width*ratio), h=Math.round(image.height*ratio);
    const head=surface(w,h); head.drawImage(image,0,0,w,h);
    const face=landmarker.detect(head.canvas).faceLandmarks[0];
    if (!face) throw Error('No face');
    const point=(i:number)=>({x:face[i].x*w,y:face[i].y*h});
    const original=head.getImageData(0,0,w,h).data;
    const samples:number[][]=[[],[],[]];
    for (const i of [50,101,205,280,330,425,151]) {
      const p=point(i);
      for(let dy=-2;dy<=2;dy++) for(let dx=-2;dx<=2;dx++) {
        const j=(Math.min(h-1,Math.max(0,Math.round(p.y)+dy))*w+Math.min(w-1,Math.max(0,Math.round(p.x)+dx)))*4;
        samples.forEach((channel,k)=>channel.push(original[j+k]));
      }
    }
    const tone=samples.map(v=>v.sort((a,b)=>a-b)[Math.floor(v.length/2)]);
    const segmented=segmenter.segment(head.canvas);
    try {
      const mask=segmented.categoryMask!, matte=surface(mask.width,mask.height);
      const pixels=matte.createImageData(mask.width,mask.height), labels=mask.getAsUint8Array();
      for(let i=0;i<labels.length;i++) pixels.data[i*4+3]=[1,2,3,5].includes(labels[i])?255:0;
      matte.putImageData(pixels,0,0);
      head.globalCompositeOperation='destination-in'; head.drawImage(matte.canvas,0,0,w,h);
    } finally {segmented.close();}
    const outline=surface(w,h);
    const margin=(point(454).x-point(234).x)*.45;
    const headLeft=point(234).x-margin, headRight=point(454).x+margin;
    outline.beginPath(); outline.moveTo(headLeft,0); outline.lineTo(headLeft,point(234).y);
    for(const i of jaw) {const p=point(i); outline.lineTo(p.x,p.y);}
    outline.lineTo(headRight,point(454).y); outline.lineTo(headRight,0); outline.closePath(); outline.filter='blur(1px)'; outline.fill();
    head.drawImage(outline.canvas,0,0);
    const torso=surface(body.width,body.height), masks=surface(body.width,body.height);
    torso.drawImage(body,0,0); masks.drawImage(material,0,0);
    const raw=torso.getImageData(0,0,body.width,body.height), m=masks.getImageData(0,0,body.width,body.height).data;
    for(let j=0;j<raw.data.length;j+=4) {
      const rgb=raw.data, y=.299*rgb[j]+.587*rgb[j+1]+.114*rgb[j+2];
      if(m[j]>128) {
        const shade=Math.pow((y+5)/116,.76);
        for(let k=0;k<3;k++) rgb[j+k]=tone[k]*shade;
      } else if(white && m[j+1]>128) {
        const cloth=Math.min(248,90+29*Math.sqrt(y));
        rgb[j]=cloth;rgb[j+1]=cloth;rgb[j+2]=cloth;
      }
    }
    torso.putImageData(raw,0,0);
    const frame=surface(960,1000);
    frame.scale(2.45,2.45);frame.translate(-54,82);
    frame.drawImage(torso.canvas,0,0,438,451);
    frame.fillStyle=white?'#161719':'#f0efeb';
    frame.drawImage(logo,177,100,18,18);
    frame.textAlign='center';frame.font='bold 18px Arial';
    frame.save();frame.translate(249,320);
    const name='NNN BASKETBALL';
    for(let i=0;i<name.length;i++) {
      frame.save();const angle=(i-(name.length-1)/2)*.065;
      frame.rotate(angle);frame.fillText(name[i],0,-142);frame.restore();
    }
    frame.restore();
    frame.font='bold 64px Arial';frame.fillText(number,249,261,92);
    const chin=point(152), left=point(234), right=point(454), eyeL=point(33),eyeR=point(263);
    const scale=84/Math.hypot(right.x-left.x,right.y-left.y);
    frame.translate(250,68);frame.rotate(-Math.atan2(eyeR.y-eyeL.y,eyeR.x-eyeL.x));frame.scale(scale,scale);
    frame.drawImage(head.canvas,-chin.x,-chin.y);
    const output=frame.canvas.transferToImageBitmap();self.postMessage({output},{transfer:[output]});
  } catch {self.postMessage({output:null});}
  finally {image.close();}
};
