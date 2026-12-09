// One independent cold process; only a fixed synthetic greeting is evaluated.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const root=process.argv[2];
if(!root)throw Error('root-required');
const {Engine}=await import(pathToFileURL(resolve(root,'src/core/engine.js')).href);
const answer=new Engine().respond('안녕');
if(!answer||typeof answer.text!=='string'||answer.unknown===true)throw Error('cold-start-failed');
