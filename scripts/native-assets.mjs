import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {coreData} from '../src/data/korean-lexical-core.js';
const path=p=>new URL('../'+p,import.meta.url);
const sha=b=>createHash('sha256').update(b).digest('hex');
const bytes=readFileSync(path('language/ko.json'));
// Review the data diff and rights before adding a new content identity.
if(sha(bytes)!=='d8b63ac4b07fc7f23aa652ea8a60751f4946c258d5f3f531f16dec9aee1b5704')throw Error('unreviewed language asset');
const {rows}=JSON.parse(bytes);
const pin={id:'logos-ko',version:'2026-12-16',schema:1,index:1,source:'LOGOS',license:'MIT',activation:'automatic',
 url:'language/ko.json',bytes:bytes.length,sha256:sha(bytes),forms:new Set(rows.map(r=>r[0])).size,senses:rows.length};
const core={id:'core',activation:'embedded',source:'국립국어원',license:['CC-BY-SA-2.0-KR','KOGL-Type-1'],
 forms:coreData.recognition.length,headwords:coreData.definitions.length,senses:coreData.definitions.reduce((n,r)=>n+r[1].length,0)};
const manifest=JSON.stringify({schema:1,datasets:[core,pin]},null,2)+'\n';
function emit(file,text){
 if(process.argv.includes('--check')){
  if(readFileSync(path(file),'utf8')!==text)throw Error('Stale '+file);
 }else writeFileSync(path(file),text);
}
emit('language/manifest.json',manifest);
emit('src/lexicon/pin.js','export const nativePin=Object.freeze('+JSON.stringify({...pin,manifestHash:sha(manifest),manifestBytes:Buffer.byteLength(manifest)})+');\n');
const {version}=JSON.parse(readFileSync(path('package.json')));
const template=readFileSync(path('index.template.html'),'utf8');
if(!template.includes('V'+version+' / GENESIS')||!template.includes('GENESIS '+version+'<'))throw Error('Template version mismatch');
if(process.argv.includes('--stamp')&&!process.argv.includes('--check')){
 const revision=process.env.LOGOS_SOURCE_COMMIT;
 if(!/^[a-f0-9]{40}$/.test(revision??''))throw Error('Supply verified source commit');
 emit('src/identity.js','export const buildIdentity='+JSON.stringify({commit:revision,date:new Date().toISOString()})+';\n');
}
