"""Growth integration browser gate using the real CLI report and synthetic failure.
Does not run inference in the viewer or treat the uploaded report as authenticated.
"""
import argparse
import functools
import http.server
import json
import os
from pathlib import Path
import subprocess
import threading
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--report', required=True, type=Path)
parser.add_argument('--chromium', default=os.environ.get('CHROMIUM_PATH'))
args = parser.parse_args()
report = args.report.resolve()
actual = json.loads(report.read_text(encoding='utf-8'))
app_release = json.loads((ROOT / 'package.json').read_text(encoding='utf-8'))['version']
module = (ROOT / 'src/evaluation/report.js').as_uri()
# Build a structurally consistent, explicitly synthetic failed report from the
# real report's labels; do not confuse it with an actual engine failure.
negative_code = '''import {readFileSync} from 'node:fs';
import {summarize,compareRuns,gate,evaluationCategories} from MODULE;
const r=JSON.parse(readFileSync(process.argv[1],'utf8'));
const row=r.candidate.rows.find(x=>x.id==='abstention-035');
if(!row||!row.critical||row.expected!=='unknown')throw Error('missing fixed negative case');
Object.assign(row,{actual:'unknown',disposition:'answer',passed:false,wrongCertainty:true,error:null,verification:'not-applicable',semantic:'not-applicable',storage:'not-applicable'});
r.candidate.summary=summarize(r.candidate.rows);
r.candidate.categories=Object.fromEntries(evaluationCategories.map(k=>[k,summarize(r.candidate.rows.filter(x=>x.category===k))]));
r.comparison=compareRuns(r.candidate,r.baseline);r.gate=gate(r.candidate,r.comparison,r.gate.baselineRequired);
console.log(JSON.stringify(r));'''.replace('MODULE', json.dumps(module), 1)
negative = subprocess.check_output(['node', '--input-type=module', '-e', negative_code, str(report)], cwd=ROOT)
assert not json.loads(negative)['gate']['passed']

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(ROOT)))
thread = threading.Thread(target=server.serve_forever, daemon=True)
thread.start()
origin = f'http://127.0.0.1:{server.server_port}'

def file_payload(value, name='report.json'):
    return {'name': name, 'mimeType': 'application/json', 'buffer': value if isinstance(value, bytes) else json.dumps(value, ensure_ascii=False).encode('utf-8')}

def storage(page):
    return page.evaluate('''() => {try{return [Object.entries(localStorage).sort(),Object.entries(sessionStorage).sort()]}catch{return null}}''')

def exercise(browser, name, url, width, height):
    ctx = browser.new_context(viewport={'width': width, 'height': height})
    try:
        page = ctx.new_page(); errors=[]; requests=[]
        page.on('pageerror', lambda error: errors.append(str(error)))
        assets = [origin+'/language/manifest.json', origin+'/language/ko.json'] if url.startswith(origin+'/') else []
        asset_requests = []
        def record(request):
            requests.append(request.url)
            if request.url in assets:
                asset_requests.append((request.url, request.method, request.post_data, request.headers.get('referer') or None))
        page.on('request', record)
        page.on('console', lambda message: errors.append(message.text) if message.type == 'error' and 'favicon.ico' not in message.text else None)
        page.goto(url, wait_until='load', timeout=20000)
        expect(page.locator('#engineStatus')).to_have_text('LOCAL ENGINE ONLINE')
        page.locator('#tab-growth').click()
        expect(page.locator('#evaluationPanel')).to_be_visible()
        expect(page.locator('#evaluationResults')).to_be_hidden()
        expect(page.locator('#evaluationStatus')).to_contain_text('아직 불러온 보고서가 없습니다')
        page.wait_for_load_state('networkidle')
        # Only the fixed, anonymous bootstrap GETs may precede report selection.
        if assets:
            expect(page.locator('#tier')).to_contain_text('캐시 저장 완료')
        assert asset_requests == [(path, 'GET', None, None) for path in assets], asset_requests
        before=storage(page); requests_before=len(requests)
        page.locator('#evaluationFile').set_input_files(str(report))
        expect(page.locator('#evaluationResults')).to_be_visible()
        expect(page.locator('#evaluationGate')).to_contain_text('통과' if actual['gate']['passed'] else '실패')
        expect(page.locator('#evaluationMetrics')).to_contain_text(f"{actual['candidate']['summary']['passed']}/{actual['candidate']['summary']['total']}")
        expect(page.locator('#evaluationVersionNote')).to_contain_text('동일 소스' if actual['candidate']['release']==app_release else f'현재 앱 v{app_release}의 측정 결과로 해석하지')
        page.locator('#evaluationResults details').first.locator('summary').click()
        expect(page.locator('#evaluationMeta')).to_contain_text(actual['candidate']['sha'] or '미확인')
        expect(page.locator('#evaluationMeta')).to_contain_text(actual['generatedAt'])
        page.locator('#evaluationCaseDetails summary').click()
        expect(page.locator('#evaluationCases li')).to_have_count(min(20,len(actual['candidate']['rows'])))
        page.locator('#evaluationCategory').select_option('language')
        n=sum(x['category']=='language' for x in actual['candidate']['rows'])
        expect(page.locator('#evaluationPage')).to_contain_text(f'{n}개')
        if n>20:
            page.locator('#evaluationNext').click()
            expect(page.locator('#evaluationPage')).to_contain_text('2/')
            page.locator('#evaluationPrev').click()
        page.locator('#evaluationCategory').select_option('all')
        page.locator('#evaluationFilter').select_option('failed')
        expect(page.locator('#evaluationPage')).to_contain_text(f"{actual['candidate']['summary']['failed']}개")
        # An inconsistent success flag must be rejected, even if uploaded as JSON.
        forged=json.loads(report.read_text(encoding='utf-8'));forged['candidate']['summary']['passed']=-1
        page.locator('#evaluationFile').set_input_files(file_payload(forged,'inconsistent.json'))
        expect(page.locator('#evaluationResults')).to_be_hidden()
        expect(page.locator('#evaluationStatus')).to_contain_text('손상된')
        page.locator('#evaluationFile').set_input_files(file_payload(negative,'synthetic-negative.json'))
        expect(page.locator('#evaluationGate')).to_contain_text('실패')
        expect(page.locator('#evaluationGateDetail')).to_contain_text('중요 실패')
        page.locator('#evaluationFilter').select_option('failed')
        expect(page.locator('#evaluationCases')).to_contain_text('abstention-035')
        # Untrusted labels are rendered as text, not markup; old versions are labeled.
        inert=json.loads(report.read_text(encoding='utf-8'));inert['dataset']['labeler']='<img src=x onerror="window.evil=1">';inert['candidate']['release']='0.2.0'
        page.locator('#evaluationFile').set_input_files(file_payload(inert,'inert-historical.json'))
        expect(page.locator('#evaluationResults')).to_be_visible()
        expect(page.locator('#evaluationVersionNote')).to_contain_text('과거 또는 다른 엔진 버전')
        details=page.locator('#evaluationResults details').first
        if not details.evaluate('(e)=>e.open'): details.locator('summary').click()
        expect(page.locator('#evaluationMeta')).to_contain_text('<img src=x onerror=')
        assert page.locator('#evaluationMeta img').count()==0 and page.evaluate('typeof window.evil')=='undefined'
        assert storage(page)==before, 'evaluation panel mutated storage'
        assert len(requests)==requests_before, 'report selection sent a request'
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2'), 'horizontal overflow'
        page.locator('#evaluationClear').click()
        expect(page.locator('#evaluationResults')).to_be_hidden()
        expect(page.locator('#evaluationMeta')).to_be_empty()
        expect(page.locator('#evaluationCases')).to_be_empty()
        expect(page.locator('#evaluationFile')).to_have_value('')
        # Loading data must not persist across reloads or affect ordinary chat.
        page.reload(wait_until='load');page.locator('#tab-growth').click()
        expect(page.locator('#evaluationResults')).to_be_hidden()
        page.locator('#question').fill('2+3*4');page.locator('#chatForm button').click()
        expect(page.locator('.msg.ai .bubble').last).to_contain_text('14')
        assert not errors, errors
        allowed={url,origin+'/favicon.svg',origin+'/favicon.ico',(ROOT/'favicon.svg').as_uri()}
        if assets:
            expect(page.locator('#tier')).to_contain_text('캐시 복원')
        assert all(x in allowed or x in assets for x in requests[:requests_before]), requests
        assert all(x in allowed for x in requests[requests_before:]), requests
        print(json.dumps({'name':name,'passed':True,'viewport':[width,height],'actualRows':len(actual['candidate']['rows']),'syntheticFailure':True,'storageUnchanged':True,'pageErrors':errors},ensure_ascii=False),flush=True)
    finally:
        ctx.close()

try:
    with sync_playwright() as p:
        launch={'headless':True,'args':['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}
        if args.chromium: launch['executable_path']=args.chromium
        browser=p.chromium.launch(**launch)
        try:
            for name,url,w,h in [('desktop-http',origin+'/index.html',1440,900),('mobile-http',origin+'/index.html',390,844),('desktop-file',(ROOT/'index.html').as_uri(),1440,900)]:
                exercise(browser,name,url,w,h)
        finally:
            browser.close()
finally:
    server.shutdown();server.server_close();thread.join(timeout=3)
