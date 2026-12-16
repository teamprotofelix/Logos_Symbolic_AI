"""Run with CHROMIUM_PATH and optionally BEFORE_HTML, SCREEN_DIR."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect
import os, json

root = Path(__file__).resolve().parents[1]
origin = 'https://logos.test/sub/'
screens = Path(os.environ.get('SCREEN_DIR','/tmp/logos-native'))
screens.mkdir(exist_ok=True)
requests, errors = [], []
mode = 'normal'

def serve(route):
    url = route.request.url
    requests.append(url)
    name = url.split('/sub/')[-1]
    assert name in ['index.html','language/manifest.json','language/ko.json','favicon.svg'],url
    if name == 'index.html' and mode == 'before':
        return route.fulfill(path=os.environ['BEFORE_HTML'])
    if name.startswith('language/'):
        if mode in ['404','500']:
            return route.fulfill(status=int(mode))
        if mode == 'offline':
            return route.abort()
        if mode == 'slow' and name.endswith('ko.json'):
            delayed.append(route)
            return
        if mode == name:
            return route.fulfill(body=(root/name).read_bytes().replace(b'{',b'[',1))
    route.fulfill(path=root/name)

def ask(q,rule):
    page.fill('#question',q)
    page.press('#question','Enter')
    expect(page.locator('#chatForm')).to_have_attribute('aria-busy','false')
    expect(page.locator('#ruleId')).to_have_text(rule)

def open_page():
    p = context.new_page()
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(origin+'index.html')
    return p

with sync_playwright() as pw, TemporaryDirectory() as profile:
    for restart in [False,True]:
        context = pw.chromium.launch_persistent_context(profile,executable_path=os.getenv('CHROMIUM_PATH'),reduced_motion='reduce',viewport={'width':1366,'height':768})
        context.route('**/*',serve)
        context.add_init_script("""window.times={};new PerformanceObserver(list=>{for(const e of list.getEntries()) times.longest=Math.max(times.longest||0,e.duration)}).observe({type:'longtask',buffered:true});
        new MutationObserver(()=>{const s=document.querySelector('#tier')?.textContent||'';
        for(const t of ['기본팩 활성','검증 중','LOGOS 자동팩'])if(s.includes(t))times[t]??=performance.now()}).observe(document,{childList:true,subtree:true});""")
        if restart:
            mode='offline'
            page=open_page()
            expect(page.locator('#tier')).to_contain_text('캐시 복원')
            assert sum(u.endswith('ko.json') for u in requests)==1
            print('restart',page.evaluate('times'))
            break
        if os.getenv('BEFORE_HTML'):
            mode='before'
            page=open_page()
            page.screenshot(path=screens/'before.png')
            page.close()
        mode='normal'
        page=open_page()
        expect(page.locator('#tier')).to_contain_text('저장 완료')
        print('cold',page.evaluate('[times,performance.getEntriesByType("resource").map(x=>[x.name,x.duration]),performance.memory.usedJSHeapSize]'))
        for width,height in [(1366,768),(1536,864),(1920,1080),(820,1180),(390,844)]:
            page.set_viewport_size({'width':width,'height':height})
            for theme in ['light','dark']:
                page.select_option('#themeMode',theme)
                page.wait_for_timeout(200)
                page.screenshot(path=screens/f'{width}-{theme}.png',full_page=True)
                print(width,theme,page.evaluate("""[document.body.scrollWidth,document.querySelector('.chat').clientWidth,document.querySelector('#question').clientWidth]"""))
                assert page.evaluate("""document.documentElement.scrollWidth<=innerWidth+1 && [...document.querySelectorAll('.tabs button')].every(b=>getComputedStyle(b).whiteSpace==='nowrap'&&b.scrollWidth<=b.clientWidth+1)""")
                expect(page.locator('#question')).to_be_editable()
        page.reload()
        expect(page.locator('#tier')).to_contain_text('캐시 복원')
        print('warm',page.evaluate('times'))
        page=open_page()
        expect(page.locator('#tier')).to_contain_text('캐시 복원')
        context.close()
    data=json.loads((root/'language/ko.json').read_text())
    print('overlay senses',len(data['rows']))
    for selector,count in [('vocabCount','3,434'),('headwords','586'),('senses','2,699')]:
        expect(page.locator('#'+selector)).to_have_text(count)
    ask('사전: 교차검증','extended-lexicon.lookup')
    expect(page.locator('#languageTrace')).to_contain_text('LOGOS / MIT')
    page.click('#newChat')
    ask('형태소 분석: 정규화했어요','morphology.analyze')
    expect(page.locator('#morphList')).to_contain_text('정규화하다')
    page.click('#tab-modules')
    for kind,q,word in [('definition','음료','유자차'),('lemma','정규화했어요','정규화하다'),('pos','동사','검증하다'),('exact','책갈피','책갈피')]:
        page.select_option('#lookupSource','logos')
        page.select_option('#lookupMode',kind)
        page.fill('#searchVocab',q)
        expect(page.locator('#vocabList')).to_contain_text(word)
    page.evaluate("""async()=>{const c=await caches.open('logos-language-v1');await c.put((await c.keys())[0],new Response('corrupt'))}""")
    page.reload()
    expect(page.locator('#tier')).to_contain_text('실패')
    for mode in ['404','500','language/manifest.json','language/ko.json','offline']:
        page.reload()
        expect(page.locator('#tier')).to_contain_text('실패')
        expect(page.locator('#senses')).to_have_text('2,581')
    mode='slow'
    delayed=[]
    page.reload()
    ask('나는 누리봉을 읽었어','extended-dialogue.report')
    delayed.pop().fulfill(path=root/'language/ko.json')
    expect(page.locator('#tier')).to_contain_text('저장 완료')
    ask('그거 뭐였지?','extended-dialogue.recall')
    ask('누리봉이 아니라 연습장이었어','extended-dialogue.correct')
    page.evaluate("caches.delete('logos-language-v1')")
    mode='normal'
    page.add_init_script("if(globalThis.Cache) Cache.prototype.put=()=>Promise.reject(Error('quota'))")
    page.reload()
    expect(page.locator('#tier')).to_contain_text('저장 불가')
    page.goto(origin.replace('https:','http:')+'index.html')
    expect(page.locator('#tier')).to_contain_text('HTTPS')
    assert not errors,errors
    context.close()
    print('PASS')
