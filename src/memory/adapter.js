import {EPISODE_KEY} from './schema.js';
// The callback MUST be synchronous. Browser Web Locks serialize compliant writers
// across tabs. We never emulate a lock using localStorage read-then-write.
export function createSessionAdapter(){let raw=null;return {mode:'session',reason:'session-only',read:()=>raw,write:v=>{raw=v;},exclusive:async fn=>fn()};}
export function createBrowserAdapter(env=globalThis){
 if(env.location?.protocol==='file:'||!env.navigator?.locks?.request){const a=createSessionAdapter();a.reason='file-or-no-web-locks';return a;}
 return {mode:'persistent',reason:null,read:()=>env.localStorage.getItem(EPISODE_KEY),write:v=>env.localStorage.setItem(EPISODE_KEY,v),exclusive:fn=>env.navigator.locks.request(EPISODE_KEY,{mode:'exclusive'},fn)};
}
