// Release inventory: exact file bytes in a fixed set of repository paths.
// A manifest is not a signature. Check out a trusted Git revision before
// running any code. The historical verifier does NOT import target files.
import {readFileSync,writeFileSync,readdirSync,lstatSync,realpathSync} from 'node:fs';
import {resolve,relative,sep,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {canonicalReasoning,safeReasoningData,reasoningFields} from '../src/reasoning/schema.js';
import {governanceDependencies,evaluateContribution,evaluatePortfolio,parseGovernanceJson} from '../src/governance/contribution.js';
import {release,modules} from '../src/modules/registry.js';
import {bundledKnowledgePacks,validateKnowledgePacks} from '../src/knowledge/catalog.js';
const project=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const manifestPath='governance/release-manifest.json';
const roots=['.github','benchmarks','docs','scripts','src','tests','governance/examples'];
const top=['.gitignore','.nojekyll','CNAME','CONTRIBUTING.md','LICENSE','README.md','favicon.svg','index.html','index.template.html','package.json','style.css','dist/app.js'];
const sha=b=>createHash('sha256').update(b).digest('hex');
const hashObject=o=>sha(canonicalReasoning(o));
const assert=(x,code)=>{if(!x)throw Error(code);};
function exactFile(root,path){const full=resolve(root,path);assert(full.startsWith(root+sep),'path-scope');const st=lstatSync(full);assert(st.isFile()&&!st.isSymbolicLink()&&st.size<=8000000&&realpathSync(full)===full,'file-type-or-size');return readFileSync(full);}
function parseJsonBytes(bytes){assert(bytes.length<=2000000,'json-size');return safeReasoningData(JSON.parse(bytes.toString('utf8')),{bytes:2000000,items:100000,depth:16});}
function inventory(root){const paths=[...top];function walk(p){const full=resolve(root,p);const st=lstatSync(full);assert(st.isDirectory()&&!st.isSymbolicLink()&&realpathSync(full)===full,'directory-type');for(const n of readdirSync(full).sort()){assert(!n.startsWith('.')&&n!=='__pycache__'||p==='.github'&&!n.startsWith('.'),'unexpected-inventory-path');const child=p+'/'+n,stat=lstatSync(resolve(root,child));assert(!stat.isSymbolicLink(),'symlink');if(stat.isDirectory())walk(child);else{assert(stat.isFile(),'file-type');paths.push(child);}assert(paths.length<=1000,'file-count');}}for(const p of roots)walk(p);if(lstatSync(resolve(root,'language'),{throwIfNoEntry:false}))walk('language');const unique=[...new Set(paths)].sort();assert(unique.length===paths.length,'duplicate-path');let total=0;return unique.map(path=>{const bytes=exactFile(root,path);total+=bytes.length;assert(total<=30000000,'inventory-size');return {path,bytes:bytes.length,sha256:sha(bytes)};});}
export function createReleaseManifest(root=project){root=realpathSync(root);assert(root===realpathSync(project),'build-manifest-current-checkout-only');const pkg=parseJsonBytes(exactFile(root,'package.json'));assert(pkg.version===release,'release-mismatch');const packs=validateKnowledgePacks(bundledKnowledgePacks);assert(packs.ok,'knowledge-pack-invalid');const ids=new Set();for(const m of modules){assert(!ids.has(m.id),'duplicate-module');ids.add(m.id);exactFile(root,m.source);}const base= parseJsonBytes(exactFile(root,'benchmarks/manifest.json'));assert(base.fixture==='fixtures/evaluation-v021.json'&&sha(exactFile(root,'benchmarks/'+base.fixture))===base.fixtureSha256,'benchmark-fixture-digest');const f=parseJsonBytes(exactFile(root,'benchmarks/'+base.fixture));assert(f.cases.length===base.caseCount&&new Set(f.cases.map(c=>c.id)).size===base.caseCount,'benchmark-fixture-id');const body={schemaVersion:'1.0',release,dependencies:governanceDependencies(),files:inventory(root)};return {...body,manifestSha256:hashObject(body)};}
export function verifyReleaseManifest(raw,root=project,{checkRuntime=false}={}){try{root=realpathSync(root);const manifest=safeReasoningData(raw,{bytes:2000000,items:100000,depth:12});reasoningFields(manifest,['schemaVersion','release','dependencies','files','manifestSha256']);const {manifestSha256,...body}=manifest;assert(body.schemaVersion==='1.0'&&/^[0-9a-f]{64}$/.test(manifestSha256)&&hashObject(body)===manifestSha256,'manifest-digest');assert(Array.isArray(body.files)&&body.files.length<=1000&&Array.isArray(body.dependencies)&&body.dependencies.length<=32,'manifest-list');const pkg=parseJsonBytes(exactFile(root,'package.json'));assert(pkg.version===body.release,'manifest-release');const files=inventory(root);assert(canonicalReasoning(body.files)===canonicalReasoning(files),'manifest-file-mismatch');if(checkRuntime){assert(root===realpathSync(project),'runtime-check-current-only');const fresh=createReleaseManifest(root);assert(fresh.manifestSha256===manifestSha256,'runtime-dependency-mismatch');}return {ok:true,release:body.release,files:files.length,manifestSha256,authenticated:false,runtimeChecked:checkRuntime};}catch(e){return {ok:false,error:/^[a-z0-9-]{1,100}$/.test(String(e.message))?e.message:'manifest-invalid',authenticated:false};}}
function readBounded(path,max=2000000){const st=lstatSync(path);assert(st.isFile()&&!st.isSymbolicLink()&&st.size<=max,'input-file-size');return readFileSync(path,'utf8');}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const [mode,...args]=process.argv.slice(2);let result;
  if(mode==='write'&&!args.length){const manifest=createReleaseManifest();writeFileSync(resolve(project,manifestPath),JSON.stringify(manifest,null,2)+'\n');result={ok:true,release:manifest.release,files:manifest.files.length,manifestSha256:manifest.manifestSha256,authenticated:false};}
  else if(mode==='check'&&!args.length)result=verifyReleaseManifest(JSON.parse(readBounded(resolve(project,manifestPath))),project,{checkRuntime:true});
  else if(mode==='verify'&&args.length===2)result=verifyReleaseManifest(JSON.parse(readBounded(args[1])),args[0]);
  else if(mode==='review'&&(args.length===1||args.length===2)){const p=parseGovernanceJson(readBounded(args[0],1000000));if(!p.ok)result=p;else result=Object.hasOwn(p.value??{},'cases')?evaluatePortfolio(p.value,args[1]?{asOf:args[1]}:{}):evaluateContribution(p.value,args[1]?{asOf:args[1]}:{});}
  else throw Error('usage');console.log(JSON.stringify(result,null,2));if(!result.ok)process.exitCode=1;
 }catch(e){console.error(JSON.stringify({ok:false,error:/^[a-z0-9-]{1,100}$/.test(String(e.message))?e.message:'governance-command-failed'}));process.exitCode=1;}
}
