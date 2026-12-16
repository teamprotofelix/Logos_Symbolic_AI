"""Actual packaged dictionary in offline Chromium and loopback HTTP, no remote fetch."""
import contextlib
import functools
import http.server
import os
import pathlib
import subprocess
import tempfile
import threading
from playwright.sync_api import sync_playwright, expect
root=pathlib.Path(__file__).resolve().parent.parent
def exercise(browser,url,offline=False):
    context=browser.new_context(viewport={'width':390,'height':844},offline=offline)
    page=context.new_page()
    remote=[]
    page.on('request',lambda r: remote.append(r.url) if r.url.startswith(('http://','https://')) and not r.url.startswith('http://127.0.0.1:') else None)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url)
    page.locator('#tab-modules').click()
    page.locator('#lexicalFile').locator('..').locator('summary').click()
    expect(page.locator('#lexicalStatus')).to_contain_text('기본팩 활성')
    with tempfile.TemporaryDirectory() as folder:
        full=pathlib.Path(folder)/'lexicon.json'
        subprocess.run(['node','scripts/lexicon-pack.mjs','--output',str(full)],cwd=root,check=True)
        page.locator('#lexicalFile').set_input_files(str(full))
        expect(page.locator('#lexicalStatus')).to_contain_text('30,009',timeout=30000)
        page.locator('#searchVocab').fill('배')
        expect(page.locator('#vocabList')).to_contain_text('배')
        def ask(text,rule):
            page.locator('#question').fill(text)
            page.locator('#chatForm button[type=submit]').click()
            expect(page.locator('#chatForm')).to_have_attribute('aria-busy','false',timeout=20000)
            expect(page.locator('#ruleId')).to_have_text(rule,timeout=20000)
        ask('사전: 배','extended-lexicon.lookup')
        expect(page.locator('#languageTrace')).to_contain_text('total')
        ask('의미 선택: 167958','extended-lexicon.select')
        expect(page.locator('#languageTrace')).to_contain_text('배나무의 열매.')
        page.locator('#tab-modules').click()
        # Replacing with a wrong-sized file must not destroy the active pack.
        bad=pathlib.Path(folder)/'bad.json';bad.write_text('{"bad":true}')
        page.locator('#lexicalFile').set_input_files(str(bad))
        expect(page.locator('#lexicalStatus')).to_contain_text('설치 실패')
        expect(page.locator('#lexicalStatus')).to_contain_text('30,009')
        page.locator('#lexicalRemove').click()
        expect(page.locator('#lexicalStatus')).to_contain_text('2,581')
        ask('나는 누리봉을 읽었어','extended-dialogue.report')
        ask('그거 뭐였지?','extended-dialogue.recall')
        expect(page.locator('#languageTrace')).to_contain_text('누리봉')
        ask('누리봉이 아니라 연습장이었어', 'extended-dialogue.correct')
        ask('그거 뭐였지?', 'extended-dialogue.recall')
        expect(page.locator('#languageTrace')).to_contain_text('연습장')
        ask('누리봉을 읽지 않았지만 친구가 노래를 불렀고 동생이 라모벤을 만들었어',
            'extended-dialogue.report')
        expect(page.locator('#languageTrace')).to_contain_text('"negative"')
        expect(page.locator('#languageTrace')).to_contain_text('"relations"')
        ask('문맥 초기화', 'context.reset')
        ask('그거 뭐였지?', 'core.unknown')
    assert not errors,errors
    assert not remote,remote
    context.close()
    print('PASS',url,'offline=',offline,'mobile viewport=390px')
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,executable_path=os.environ.get('CHROMIUM_PATH'))
    exercise(browser,(root/'index.html').as_uri(),True)
    handler=functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(root))
    with http.server.ThreadingHTTPServer(('127.0.0.1',0),handler) as server:
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        try: exercise(browser,'http://127.0.0.1:'+str(server.server_port)+'/index.html')
        finally: server.shutdown();thread.join()
    browser.close()
