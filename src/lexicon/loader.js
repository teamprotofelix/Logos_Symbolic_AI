import {nativePin} from './pin.js';
import {digest} from './native.js';

const cacheName='logos-language-v1';
const key=()=>new URL(nativePin.url+'?identity='+encodeURIComponent(JSON.stringify(nativePin)),location.href).href;
async function bounded(response,size){
 if(response.status!==200||!response.body||Number(response.headers.get('Content-Length'))>size)throw Error('response');
 const reader=response.body.getReader(),bytes=new Uint8Array(size);
 let offset=0;
 for(;;){
  const {value,done}=await reader.read();
  if(done)break;
  if(offset+value.length>size){await reader.cancel();throw Error('overflow');}
  bytes.set(value,offset);
  offset+=value.length;
 }
 if(offset!==size)throw Error('size');
 return bytes.buffer;
}
async function download(path,size,signal){
 const url=new URL(path,location.href);
 if(url.origin!==location.origin)throw Error('origin');
 return bounded(await fetch(url,{mode:'same-origin',credentials:'omit',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer',signal}),size);
}
export function clearNativeCache(){return caches.open(cacheName).then(cache=>cache.delete(key()));}
export function loadNative(pack,notify,signal){
 return activate(pack,notify,signal);
}
async function activate(pack,notify,signal){
 const pin=nativePin;
 const epoch=pack.cancelPending();
 let cache;
 try{
  cache=await caches.open(cacheName);
  const hit=await cache.match(key());
  if(hit){
   const bytes=await bounded(hit,pin.bytes);
   signal.throwIfAborted();
   notify('캐시 검증 중');
   await pack.installNative(bytes,epoch,signal);
   return '캐시 복원';
  }
 }catch{signal.throwIfAborted();}
 const manifest=await download('language/manifest.json',pin.manifestBytes,signal);
 if(await digest(manifest)!==pin.manifestHash)throw Error('manifest');
 // The embedded pin is generated from this exact manifest. Never follow an input URL.
 const bytes=await download(pin.url,pin.bytes,signal);
 signal.throwIfAborted();
 notify('확장팩 검증 중');
 await pack.installNative(bytes,epoch,signal);
 notify('활성 · 캐시 저장 중');
 try{
  await cache.put(key(),new Response(bytes));
  return '캐시 저장 완료';
 }catch{return '메모리 전용 · 캐시 저장 불가';}
}
