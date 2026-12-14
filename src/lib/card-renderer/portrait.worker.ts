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
self.onmessage = async ({data}:MessageEvent<{image:ImageBitmap;root:string;number:string;white:boolean}>)=>{
  const {image,root,number,white}=data;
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
