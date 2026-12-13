import {ImageMagick,MagickFormat,initializeImageMagick} from 'npm:@imagemagick/magick-wasm@0.0.47'
import {imageSize} from 'npm:image-size@2.0.2'
let ready:Promise<void>|undefined
export async function sanitize(file:FormDataEntryValue|null,loadCodec:()=>Promise<Uint8Array<ArrayBuffer>>){
 if(!(file instanceof File)||!file.size)throw Error('INVALID_IMAGE')
 if(file.size>10*1024*1024)throw Error('IMAGE_TOO_LARGE')
 const bytes=new Uint8Array(await file.arrayBuffer())
 try{
  const {width,height,type}=imageSize(bytes)
  if(!['png','jpg','webp'].includes(type??'')||!width||!height||width*height>12000000)throw Error()
 }catch{throw Error('INVALID_IMAGE')}
 ready??=loadCodec().then(async bytes=>{
   const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
   await initializeImageMagick(new Uint8Array(await new Response(stream).arrayBuffer()))
  }).catch(()=>{ready=undefined;throw Error('STORAGE_FAILED')})
 await ready
 try{
  return ImageMagick.read(bytes,img=>{
   if(!new Set<string>([MagickFormat.Jpeg,MagickFormat.Png,MagickFormat.WebP]).has(img.format))throw Error()
   img.autoOrient()
   const scale=Math.min(1,1536/Math.max(img.width,img.height))
   if(scale<1)img.resize(Math.max(1,Math.round(img.width*scale)),Math.max(1,Math.round(img.height*scale)))
   img.strip();img.quality=85
   return img.write(MagickFormat.Jpeg,b=>new Uint8Array(b))
  })
 }catch{throw Error('INVALID_IMAGE')}
}
