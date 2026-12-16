// Reassemble exact reviewed bytes. No network or runtime fetching.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {lexicalPackPin} from '../src/lexicon/extended.js';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
export function packBytes(){const parts=Array.from({length:14},(_,i)=>readFileSync(resolve(root,'src/data/lexicon-pack/part-'+String(i+1).padStart(2,'0')+'.txt')));const bytes=Buffer.concat(parts);if(bytes.length!==lexicalPackPin.bytes||createHash('sha256').update(bytes).digest('hex')!==lexicalPackPin.sha256)throw Error('pack-byte-integrity');return bytes;}
export function coreSource(bytes=packBytes()){const d=JSON.parse(bytes.toString('utf8')),words=new Set(d.ranks.map(x=>x[0])),core={recognition:d.recognition.filter(x=>words.has(x[0])),definitions:d.definitions.filter(x=>words.has(x[0])),ranks:d.ranks,paths:d.paths};return '// Generated from the pinned supplied pack; data CC BY-SA 2.0 KR / KOGL Type 1, see docs/THIRD_PARTY_NOTICES.md.\nexport const coreData='+JSON.stringify(core)+';\n';}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const [mode,out]=process.argv.slice(2);const bytes=packBytes();if(mode==='--output'&&out)writeFileSync(resolve(out),bytes);else if(mode==='--write-core'&&!out)writeFileSync(resolve(root,'src/data/korean-lexical-core.js'),coreSource(bytes));else if(mode==='--check'&&!out){if(readFileSync(resolve(root,'src/data/korean-lexical-core.js'),'utf8')!==coreSource(bytes))throw Error('core-stale');console.log('Full pack SHA-256 and deterministic core verified.');}else throw Error('usage: --check | --output path | --write-core');}
