"""PR #4 + #5 + #6 + #7 real-browser gate (development/CI only; no runtime dependency)."""
import argparse
import functools
import http.server
import json
import re
import threading
import time
import traceback
from datetime import datetime
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright, expect, TimeoutError as PlaywrightTimeoutError

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass



def episodic_gate(page, ctx, origin, label, passed, ask, errors, external):
    """PR #5: actual UI, storage boundary, cross-tab lock and import tests."""
    key = 'logos01.v1.episodes'
    is_http = label.endswith('-http')
    notice = page.locator('#episodeNotice')
    storage = page.locator('#episodeStorage')
    text = '나는 어제 도서관에서 책을 읽었어.'
    revised = '나는 어제 밥을 먹었어.'
    def lab(p=page):
        p.locator('#tab-memory').click()
    def preview(value, p=page):
        lab(p)
        p.get_by_label('사건 원문', exact=True).fill(value)
        p.locator('#episodePreviewButton').click()
        expect(p.locator('#episodePreview')).to_contain_text('아직 변경되지 않았습니다')
    def approve(p=page):
        p.locator('#episodeApprove').click()
        expect(p.locator('#episodeNotice')).to_contain_text('완료')
    def saved(p=page):
        return p.evaluate('(key) => JSON.parse(localStorage.getItem(key) || "null")', key)
    def count(n, p=page):
        expect(p.locator('#episodeStorage')).to_contain_text(f'{n}개 활성 기억')
    lab()
    expect(storage).to_contain_text('지속 저장' if is_http else '세션 전용')
    count(0)
    before = saved() if is_http else None
    preview(text)
    count(0)
    if is_http:
        assert saved() == before
    page.locator('#episodeCancel').click()
    expect(notice).to_contain_text('취소')
    count(0)
    preview(text)
    approve()
    count(1)
    assert '사용자 제공 진술' in ask('사건 조회: 어제 읽은 것')
    lab()
    page.get_by_label('사건 원문 검색', exact=True).fill('없는단어')
    expect(page.locator('#episodeList')).to_contain_text('찾지 못했습니다')
    page.get_by_label('사건 원문 검색', exact=True).fill('도서관')
    expect(page.locator('#episodeList button')).to_have_count(1)
    page.get_by_label('사건 원문 검색', exact=True).fill('')
    page.locator('#episodeFilter').select_option('occurrence')
    expect(page.locator('#episodeList button')).to_have_count(1)
    page.locator('#episodeFilter').select_option('all')
    passed('episodes: explicit preview/cancel/approval, structured recall, search, status filter')
    page.locator('#episodeList button').click()
    page.get_by_label('사건 원문', exact=True).fill(revised)
    page.locator('#episodeRevise').click()
    expect(page.locator('#episodePreview')).to_contain_text(text)
    approve()
    count(1)
    expect(page.locator('#episodeList')).to_contain_text(revised)
    if is_http:
        assert saved()['entries'][0]['history'][0]['originalText'] == text
        assert saved()['entries'][0]['active']['revision'] == 2
    page.locator('#episodeList input[type=checkbox]').check()
    with page.expect_download() as download_info:
        page.locator('#episodeExport').click()
    backup = Path(download_info.value.path()).read_bytes()
    envelope = json.loads(backup)
    assert len(envelope['entries']) == 1 and envelope['entries'][0]['active']['originalText'] == revised
    preview('나는 오늘 책을 읽었어.')
    page.locator('#newChat').click()
    lab()
    expect(page.locator('#episodeApprove')).to_be_disabled()
    count(1)
    if is_http:
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#engineStatus')).to_have_text('LOCAL ENGINE ONLINE')
        lab()
        count(1)
    page.locator('#episodeList button').click()
    page.locator('#episodeDelete').click()
    approve()
    count(0)
    if is_http:
        assert saved()['entries'] == []
        page.reload(wait_until='domcontentloaded')
        lab()
        count(0)
    passed('episodes: revise/history, selected export, new chat reset, deletion and HTTP reload')
    page.locator('#episodeImport').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'{"__proto__":{"polluted":true}}'})
    expect(notice).to_contain_text('unsafe-key')
    count(0)
    page.locator('#episodeImport').set_input_files({'name':'backup.json','mimeType':'application/json','buffer':backup})
    expect(page.locator('#episodePreview')).to_contain_text('"new":1')
    count(0)
    approve()
    count(1)
    page.locator('#episodeFilter').select_option('occurrence')
    expect(page.locator('#episodeList button')).to_have_count(0)
    page.locator('#episodeFilter').select_option('all')
    expect(page.locator('#episodeList')).to_contain_text('미인증')
    evil = '<img src=x onerror="window.episodePwned=1">'
    preview(evil)
    approve()
    count(2)
    assert page.locator('img[src="x"]').count() == 0
    assert page.evaluate('typeof window.episodePwned') == 'undefined'
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), 'memory lab horizontal overflow'
    passed('episodes: malformed import, consent import, untrusted occurrence exclusion, XSS inert, responsive layout')
    if is_http:
        # Storage quota injection: restore the exact native descriptor even on failure.
        old = saved()
        old_raw = page.evaluate('(key) => localStorage.getItem(key)', key)
        page.evaluate("""(key) => {
            const d = Object.getOwnPropertyDescriptor(Storage.prototype, 'setItem');
            window.episodeSetItemDescriptor = d;
            Object.defineProperty(Storage.prototype, 'setItem', {...d, value: function(k,v) {
                if (k === key) throw new DOMException('test quota','QuotaExceededError');
                return Reflect.apply(d.value, this, [k,v]);
            }});
        }""", key)
        try:
            preview('나는 오늘 책을 읽었어.')
            page.locator('#episodeApprove').click()
            expect(notice).to_contain_text('변경하지 못했습니다')
            assert saved() == old
            assert page.evaluate('(key) => localStorage.getItem(key)', key) == old_raw
        finally:
            # An assignment expression returning the native method is evaluated as
            # a callable by Playwright. Use a callback returning a boolean instead.
            assert page.evaluate("""() => {
                const d = window.episodeSetItemDescriptor;
                Object.defineProperty(Storage.prototype, 'setItem', d);
                delete window.episodeSetItemDescriptor;
                return Storage.prototype.setItem === d.value;
            }""")
        passed('episodes: HTTP quota injection retains exact prior bytes and restores native method')

        question = page.locator('#question')
        for operation in ('store', 'revise', 'delete', 'import', 'reset'):
            if operation in ('store', 'reset'):
                preview('나는 오늘 책을 읽었어.')
            elif operation == 'import':
                page.locator('#episodeImport').set_input_files({
                    'name':'backup.json','mimeType':'application/json','buffer':backup
                })
                expect(page.locator('#episodePreview')).to_contain_text('아직 변경되지 않았습니다')
            else:
                page.locator('#episodeList button').first.click()
                if operation == 'revise':
                    page.get_by_label('사건 원문', exact=True).fill('나는 오늘 책을 읽었어.')
                page.locator('#episodeRevise' if operation == 'revise' else '#episodeDelete').click()
            page.evaluate("""key => {
                navigator.locks.request(key, () => new Promise(resolve => { window.releaseApprovalLock = resolve; }));
            }""", key)
            try:
                page.wait_for_function('() => typeof window.releaseApprovalLock === "function"')
                page.locator('#episodeApprove').click()
                page.wait_for_function("async key => (await navigator.locks.query()).pending.some(lock => lock.name === key)", arg=key)
                if operation == 'reset':
                    page.locator('#newChat').click()
                    lab()
                else:
                    hold_chat_dispatch(page)
                    question.fill('2+3*2')
                    question.press('Enter')
                    expect(page.locator('#chatForm')).to_have_attribute('aria-busy', 'true')
            finally:
                page.evaluate('() => { window.releaseApprovalLock?.(); delete window.releaseApprovalLock; }')
            if operation == 'reset':
                # A subsequent lock acquisition drains the queued approval even after the UI resets.
                page.evaluate('key => navigator.locks.request(key, () => true)', key)
                expect(notice).to_contain_text('승인 대기 및 선택 초기화')
            else:
                expect(notice).to_contain_text('approval-invalidated')
            assert page.evaluate('(key) => localStorage.getItem(key)', key) == old_raw, operation
            if operation != 'reset':
                release_chat_dispatch(page)
                expect(page.locator('#chatForm')).to_have_attribute('aria-busy', 'false')
            lab()
        passed('episodes: accepted unrelated chat and reset invalidate queued Web Locks writes')

        second = ctx.new_page()
        second.set_default_timeout(10000)
        second.on('pageerror', lambda e: errors.append(str(e)))
        second.on('console', lambda m: errors.append(m.text) if m.type == 'error' and re.search(r'Content Security Policy|Refused to',m.text,re.I) else None)
        def second_request(req):
            u=urlsplit(req.url)
            if u.scheme in ('http','https') and f'{u.scheme}://{u.netloc}'!=origin: external.append(req.url)
        second.on('request',second_request)
        # Test-only: suppress delivery to the application when deliberately testing
        # an exporter with a stale screen. Actual storage writes still occur normally.
        second.add_init_script("""(() => {
            window.testHoldEpisodeEvents = false;
            window.testHeldEpisodeEvents = 0;
            window.addEventListener('storage', e => {
                if (window.testHoldEpisodeEvents && e.key === 'logos01.v1.episodes') {
                    window.testHeldEpisodeEvents++;
                    e.stopImmediatePropagation();
                }
            }, true);
        })();""")
        try:
            second.goto(origin+'/index.html',wait_until='domcontentloaded')
            expect(second.locator('#engineStatus')).to_have_text('LOCAL ENGINE ONLINE')
            preview('나는 오늘 책을 읽었어.',page)
            preview('나는 오늘 밥을 먹었어.',second)
            page.evaluate("""(key) => { window.testLockReady=false; navigator.locks.request(key,()=>new Promise(resolve=>{window.releaseTestLock=resolve;window.testLockReady=true;})); }""",key)
            try:
                page.wait_for_function('() => window.testLockReady === true')
                page.locator('#episodeApprove').click()
                second.locator('#episodeApprove').click()
                # Both approvals really entered the Web Locks queue before release.
                page.wait_for_function("async key => (await navigator.locks.query()).pending.filter(l => l.name === key).length === 2", arg=key)
            finally:
                page.evaluate('() => { if (window.releaseTestLock) window.releaseTestLock(); delete window.releaseTestLock; }')
            count(3,page)
            count(3,second)
            after_race = saved()
            assert len(after_race['entries']) == 3
            assert after_race['version'] == old['version'] + 1
            passed('episodes: actual HTTP two-tab Web Locks race, exactly one commit')

            # Select the just-created record on tab B, then actually revise it on
            # tab A while B's application storage-event handler is suppressed.
            old_ids = {e['active']['id'] for e in old['entries']}
            added = next(e['active'] for e in after_race['entries'] if e['active']['id'] not in old_ids)
            # Use fresh documents so a late event from the earlier race cannot
            # invalidate the selection for reasons unrelated to this test.
            for p in (page, second):
                p.reload(wait_until='domcontentloaded')
                expect(p.locator('#engineStatus')).to_have_text('LOCAL ENGINE ONLINE')
                lab(p)
                count(3,p)
            checkbox = second.get_by_label('백업 선택 '+added['id'], exact=True)
            checkbox.check()
            expect(second.locator('#episodeExport')).to_be_enabled()
            second.evaluate('() => { window.testHoldEpisodeEvents = true; }')
            changed_text = '나는 오늘 도서관에서 책을 읽었어.'
            lab(page)
            page.locator('#episodeList').get_by_role('button', name=added['originalText'], exact=True).click()
            page.get_by_label('사건 원문', exact=True).fill(changed_text)
            page.locator('#episodeRevise').click()
            approve(page)
            after_revision = saved()
            assert after_revision['version'] == after_race['version'] + 1
            changed = next(e for e in after_revision['entries'] if e['active']['id'] == added['id'])
            assert changed['active']['revision'] == added['revision'] + 1
            assert changed['active']['originalText'] == changed_text
            second.wait_for_function('() => window.testHeldEpisodeEvents >= 1')
            expect(checkbox).to_be_checked()
            expect(second.locator('#episodeList')).to_contain_text(added['originalText'])
            clicked = False
            try:
                with second.expect_download(timeout=2000):
                    second.locator('#episodeExport').click()
                    clicked = True
            except PlaywrightTimeoutError:
                assert clicked, 'export click did not execute'
            else:
                raise AssertionError('stale selection triggered a download')
            expect(second.locator('#episodeNotice')).to_contain_text('stale-backup-selection')
            expect(second.locator('#episodeExport')).to_be_disabled()
            expect(checkbox).not_to_be_checked()
            expect(second.locator('#episodeList')).to_contain_text(changed_text)
            # After a fresh explicit selection, exactly the new record and its own
            # history may be exported; export never writes the persistent store.
            checkbox.check()
            with second.expect_download() as fresh_download:
                second.locator('#episodeExport').click()
            fresh = json.loads(Path(fresh_download.value.path()).read_bytes())
            assert fresh['entries'] == [changed]
            assert saved() == after_revision
            second.evaluate('() => { window.testHoldEpisodeEvents = false; }')
            passed('episodes: stale selected backup rejected without storage event; explicit reselection exports exact revision')
        finally:
            second.close()
    else:
        page.reload(wait_until='domcontentloaded')
        lab()
        count(0)
        expect(storage).to_contain_text('세션 전용')
        passed('episodes: explicit file:// session fallback and reload expiry')
    lab()
    page.locator('#episodeClear').click()
    approve()
    count(0)
    if is_http:
        assert saved()['entries'] == []
    assert '파랑' in ask('기억 조회: 색')
    passed('episodes: separately confirmed clear; legacy key/value remains')

def reasoning_gate(page, passed, ask):
    """PR #6 real UI: proof replay, four states, sandbox isolation, no writes."""
    def storage_bytes():
        try:
            return page.evaluate("""() => Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])""")
        except Exception:
            return None
    before = storage_bytes()
    assert '고래 → 포유류 → 척추동물 → 동물 → 생물' in ask('고래는 생물인가?')
    expect(page.locator('#reasoningTraceOutput')).to_contain_text('증명 재실행: verified')
    expect(page.locator('#reasoningTraceOutput')).to_contain_text('p.whale_mammal')
    expect(page.locator('#reasoningTraceOutput')).to_contain_text('is_a.transitive')
    # PR #6 review fix: legacy spaced confirmation questions use real chat,
    # not just the lab's explicit alias fields.
    for question, path in [
        ('고래는 동물 맞아?', '고래 → 포유류 → 척추동물 → 동물'),
        ('정사각형은 직사각형 맞아?', '정사각형 → 직사각형'),
        ('장미는 식물 맞아?', '장미 → 식물'),
    ]:
        assert path in ask(question), question
        expect(page.locator('#reasoningTraceOutput')).to_contain_text('supported')
        expect(page.locator('#reasoningTraceOutput')).to_contain_text('증명 재실행: verified')
    assert '지식이 부족' in ask('고래는 조류 맞아?')
    expect(page.locator('#reasoningTraceOutput')).to_contain_text('unknown')
    for question in ['고래는 동물이라면 생물 맞아?', '고래는 동물 맞아? 그리고 장미는 식물 맞아?']:
        ask(question)
        expect(page.locator('#reasoningTraceOutput')).to_contain_text('입력을 기다리는 중')
    passed('reasoning: legacy spaced confirmation grammar and clause boundaries')
    assert '지식이 부족' in ask('고래는 조류인가?')
    expect(page.locator('#reasoningTraceOutput')).to_contain_text('unknown')
    assert 'refuted' in ask('논리 질의: 고래 | not is_a | 생물')
    assert 'logic' not in ask('의미 분석: 고래는 동물인가?')
    expect(page.locator('#reasoningTraceOutput')).to_contain_text('입력을 기다리는 중')
    page.locator('#tab-reasoning').click()
    expect(page.locator('#tab-reasoning')).to_have_attribute('aria-selected', 'true')
    run=page.get_by_role('button', name='논리 질의 실행', exact=True)
    replay=page.get_by_role('button', name='증명 재실행', exact=True)
    result=page.locator('#reasoningOutput')
    subject=page.get_by_label('논리 주체', exact=True)
    obj=page.get_by_label('논리 대상', exact=True)
    relation=page.get_by_label('논리 관계', exact=True)
    dataset=page.get_by_label('논리 지식 영역', exact=True)
    polarity=page.get_by_label('논리 질의 극성', exact=True)
    scope=page.get_by_label('논리 범위', exact=True)
    at=page.get_by_label('논리 시점 (가상 숫자, 빈칸: 시간 없는 근거)', exact=True)
    run.click()
    expect(result.locator('.reasoning-status')).to_have_attribute('data-state','supported')
    expect(result).to_contain_text('src/modules/logic.js')
    expect(result).to_contain_text('p.animal_life')
    replay.click()
    expect(page.locator('#reasoningReplayStatus')).to_contain_text('verified')
    obj.fill('조류')
    expect(replay).to_be_disabled()
    expect(result).to_contain_text('입력을 기다리는 중')
    run.click()
    expect(result.locator('.reasoning-status')).to_have_attribute('data-state','unknown')
    expect(result).to_contain_text('no-proof-open-world')
    obj.fill('<img src=x onerror=alert(1)>')
    run.click()
    expect(result).to_contain_text('invalid-alias')
    assert page.locator('img[src="x"]').count() == 0
    passed('reasoning: actual chat routing, public proof/evidence/replay, unknown and inert invalid alias')
    dataset.select_option('sandbox')
    expect(page.locator('#reasoningDatasetNote')).to_contain_text('가상 실험 전용')
    run.click()
    expect(result.locator('.reasoning-status')).to_have_attribute('data-state','conflict')
    expect(result).to_contain_text('s.ab')
    expect(result).to_contain_text('s.not_ab')
    replay.click()
    expect(page.locator('#reasoningReplayStatus')).to_contain_text('verified · conflict')
    obj.fill('C')
    run.click()
    expect(result).to_contain_text('충돌 전제에 의존')
    subject.fill('C')
    obj.fill('D')
    run.click()
    expect(result.locator('.reasoning-status')).to_have_attribute('data-state','refuted')
    polarity.select_option('negative')
    run.click()
    expect(result.locator('.reasoning-status')).to_have_attribute('data-state','supported')
    subject.fill('D')
    obj.fill('C')
    polarity.select_option('positive')
    at.fill('1999')
    run.click()
    expect(result.locator('.reasoning-status')).to_have_attribute('data-state','supported')
    at.fill('2000')
    run.click()
    expect(result.locator('.reasoning-status')).to_have_attribute('data-state','refuted')
    subject.fill('x')
    at.fill('')
    run.click()
    expect(result).to_contain_text('argument-type')
    relation.select_option('instance_of')
    run.click()
    expect(result.locator('.reasoning-status')).to_have_attribute('data-state','supported')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), 'reasoning lab horizontal overflow'
    page.locator('#newChat').click()
    page.locator('#tab-reasoning').click()
    expect(dataset).to_have_value('public')
    expect(replay).to_be_disabled()
    expect(result).to_contain_text('입력을 기다리는 중')
    assert storage_bytes() == before, 'reasoning must not write memory or other storage'
    passed('reasoning: isolated conflict/refutation, time boundary, type error recovery, new chat, no localStorage mutation')


def compositional_gate(page, passed, ask, label):
    """PR #7 real UI: typed planning, replay, memory consent and stale checks."""
    def storage_bytes():
        try:
            return page.evaluate("""() => Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])""")
        except Exception:
            return None
    question = '고래와 참새는 둘 다 척추동물인가?'
    assert '저장' in ask('기억: 질문=' + question)
    assert '질문: ' + question in ask('기억 조회: 질문')
    assert '저장' in ask('기억： ' + question + '=메모')
    assert question + ': 메모' in ask('기억조회： ' + question)
    passed('composition: legacy key/value memory preserves compound text')
    before = storage_bytes()
    assert 'supported' in ask(question)
    expect(page.locator('#queryPlanTraceOutput')).to_contain_text('compose/and')
    assert 'verified' in ask('왜?')
    page.locator('#tab-plan').click()
    expect(page.locator('#tab-plan')).to_have_attribute('aria-selected','true')
    status=page.locator('#planStatus')
    result=page.locator('#planOutput')
    validate=page.get_by_role('button',name='계획 검증',exact=True)
    run=page.get_by_role('button',name='계획 실행',exact=True)
    replay=page.get_by_role('button',name='계획 재실행 검증',exact=True)
    def execute(example=None):
        if example is not None:
            page.get_by_label('질문 계획 예제',exact=True).select_option(example)
        validate.click()
        expect(status).to_contain_text('실행 가능')
        run.click()
    execute('classification')
    expect(result).to_contain_text('supported')
    replay.click()
    expect(status).to_contain_text('verified')
    execute('quantity')
    expect(result).to_contain_text('1.5 m')
    replay.click()
    expect(status).to_contain_text('verified')
    execute('partial')
    expect(result).to_contain_text('부분 답변')
    expect(result).to_contain_text('dimension-mismatch')
    replay.click()
    expect(status).to_contain_text('incomplete')
    execute('unknown')
    expect(result).to_contain_text('unknown')
    execute('conflict')
    expect(result).to_contain_text('상충')
    expect(result).to_contain_text('가상 실험 전용')
    replay.click()
    expect(status).to_contain_text('verified')
    page.get_by_label('질문 또는 복합 질의 JSON',exact=True).fill('복합 질의: <img src=x onerror=alert(1)>')
    expect(replay).to_be_disabled()
    validate.click()
    expect(status).to_contain_text('검증 실패')
    assert page.locator('img[src="x"]').count()==0
    assert storage_bytes()==before
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), 'plan lab horizontal overflow'
    passed('composition: actual chat, typed DAG, quantity, partial, unknown, isolated conflict, replay, invalid input, no writes')
    # Existing episodic gate leaves zero active records. Use only actual UI approval.
    page.locator('#tab-memory').click()
    expect(page.locator('#episodeStorage')).to_contain_text('0개 활성 기억')
    for n,text in enumerate(['나는 어제 책을 두 권 읽었어.','나는 오늘 책을 세 권 읽었어.'],1):
        page.get_by_label('사건 원문',exact=True).fill(text)
        page.locator('#episodePreviewButton').click()
        page.locator('#episodeApprove').click()
        expect(page.locator('#episodeStorage')).to_contain_text(f'{n}개 활성 기억')
    approved=storage_bytes()
    page.locator('#tab-plan').click()
    page.locator('#planMemoryRefresh').click()
    choices=page.locator('#planMemoryChoices input[type=checkbox]')
    expect(choices).to_have_count(2)
    choices.nth(0).check(); choices.nth(1).check()
    page.locator('#planUseMemory').click()
    execute()
    expect(result).to_contain_text('5 권')
    expect(result).to_contain_text('외부 검증 없음')
    replay.click()
    expect(status).to_contain_text('verified')
    assert storage_bytes()==approved
    page.locator('#tab-memory').click()
    page.locator('#episodeList button').first.click()
    page.locator('#episodeDelete').click()
    page.locator('#episodeApprove').click()
    expect(page.locator('#episodeStorage')).to_contain_text('1개 활성 기억')
    page.locator('#tab-plan').click()
    expect(replay).to_be_disabled()
    expect(result).to_contain_text('stale')
    page.locator('#tab-memory').click()
    page.get_by_label('사건 원문',exact=True).fill('나는 어제 책을 읽었어.')
    page.locator('#episodePreviewButton').click()
    page.locator('#episodeApprove').click()
    expect(page.locator('#episodeStorage')).to_contain_text('2개 활성 기억')
    page.locator('#tab-plan').click()
    page.locator('#planMemoryRefresh').click()
    expect(choices).to_have_count(2)
    choices.nth(0).check(); choices.nth(1).check()
    page.locator('#planUseMemory').click()
    execute()
    expect(result).to_contain_text('부분 답변')
    expect(result).to_contain_text('quantity-source-unresolved')
    page.locator('#newChat').click()
    page.locator('#tab-plan').click()
    expect(result).to_contain_text('입력을 기다리는 중')
    expect(run).to_be_disabled()
    passed('composition: approved memory selection and sum, read only, delete invalidates, new chat reset')



def set_knowledge_date(page, utc_date):
    # Knowledge needs a fixed civil date. Keep Chromium's native performance
    # clock, marks, timers and animation frames for the responsiveness checks.
    instant = int(datetime.fromisoformat(f'{utc_date}T12:00:00+00:00').timestamp() * 1000)
    page.evaluate("""instant => {
        window.logosNativeDate ??= Date;
        const NativeDate = window.logosNativeDate;
        window.Date = new Proxy(NativeDate, {
            apply: () => new NativeDate(instant).toString(),
            construct: (target, args, newTarget) =>
                Reflect.construct(target, args.length ? args : [instant], newTarget),
            get: (target, key, receiver) =>
                key === 'now' ? () => instant : Reflect.get(target, key, receiver)
        });
    }""", instant)


def knowledge_gate(page, passed, ask):
    # Actual report/proof and source rendering, isolated from personal storage.
    fixture = ROOT / 'benchmarks' / 'fixtures' / 'knowledge-v022.json'
    reference_date = json.loads(fixture.read_text(encoding='utf-8'))['referenceDate']
    set_knowledge_date(page, reference_date)
    storage = """() => {try {return JSON.stringify([Object.entries(localStorage).sort(),Object.entries(sessionStorage).sort()])} catch {return null}}"""
    before = page.evaluate(storage)
    assert '정렬된 배열' in ask('지식팩: 이진 탐색')
    expect(page.locator('#packTraceOutput')).to_contain_text('NIST DADS')
    expect(page.locator('#packTraceOutput')).to_contain_text('로컬 내용 SHA-256')
    expect(page.locator('#packTraceOutput a')).to_have_attribute('href','https://xlinux.nist.gov/dads/HTML/binarySearch.html')
    assert 'supported' in ask('지식 논리: 미터 | instance_of | SI 단위')
    expect(page.locator('#packTraceOutput')).to_contain_text('재실행 verified')
    expect(page.locator('#packTraceOutput .knowledge-source')).to_have_count(2)
    answer = ask('지식 논리: 와트 | instance_of | SI 기본 단위')
    assert '지식이 부족' in answer, answer
    expect(page.locator('#packTraceOutput strong')).to_have_text('unknown · 재실행 verified')
    expect(page.locator('#packTraceOutput .knowledge-source')).to_have_count(0)
    page.locator('#tab-knowledgePack').click()
    expect(page.locator('#knowledgePack')).to_be_visible()
    page.locator('#packSelection').select_option('computing')
    expect(page.locator('#packStatus')).to_contain_text('12개 유효 개념')
    page.locator('#packSearch').fill('이진 탐색')
    page.locator('#packResults').get_by_role('button', name='이진 탐색 · computing', exact=True).click()
    expect(page.locator('#packDetail')).to_contain_text('NIST DADS')
    expect(page.locator('#packDetail')).to_contain_text('independent human review pending')
    page.locator('#packSelection').select_option('measurement')
    expect(page.locator('#packDetail')).to_be_empty()
    page.locator('#packSearch').fill('')
    page.locator('#packSubject').fill('미터')
    page.locator('#packObject').fill('SI 단위')
    page.locator('#packPredicate').select_option('instance_of')
    page.locator('#packProve').click()
    expect(page.locator('#packProof')).to_contain_text('supported')
    expect(page.locator('#packProof .knowledge-source')).to_have_count(2)
    page.locator('#packSelection').select_option('none')
    expect(page.locator('#packStatus')).to_contain_text('0개 유효 개념')
    expect(page.locator('#packProof')).to_be_empty()
    page.locator('#packProve').click()
    expect(page.locator('#packProof')).to_contain_text('unknown')
    expect(page.locator('#packProof .knowledge-source')).to_have_count(0)
    assert page.evaluate(storage)==before, 'knowledge actions mutated browser storage'
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2'), 'knowledge panel horizontal overflow'
    page.locator('#newChat').click()
    page.locator('#tab-knowledgePack').click()
    expect(page.locator('#packSelection')).to_have_value('all')
    expect(page.locator('#packProof')).to_be_empty()
    expect(page.locator('#packSearch')).to_have_value('')
    passed('knowledge: source cards, exact search, typed replay and unknown, pack exclusion, storage isolation and reset')

def context_gate(page, passed, ask):
    # Only the live session inspector, never a persistent memory record.
    page.locator('#newChat').click()
    storage = """() => {try {return JSON.stringify([Object.entries(localStorage).sort(),Object.entries(sessionStorage).sort()])} catch {return null}}"""
    before = page.evaluate(storage)
    ask('나는 어제 도서관에서 책을 읽었어.')
    page.locator('#tab-context').click()
    expect(page.locator('#contextStatus')).to_contain_text('확인 요청')
    expect(page.locator('#contextPending')).to_contain_text('book-detail')
    assert '과학책' in ask('과학책')
    expect(page.locator('#contextReports')).to_contain_text('책 → 과학책')
    assert '도서관' in ask('거기는 어디야?')
    assert '학교' in ask('아니, 학교였어')
    expect(page.locator('#contextReports')).to_contain_text('도서관 → 학교')
    assert '학교' in ask('거기는 어디야?')
    # P1: a new role or failed reference must revoke the old place selection.
    page.locator('#newChat').click()
    ask('나는 어제 도서관에서 책을 읽었어.')
    assert '도서관' in ask('거기는 어디야?')
    ask('그 책은 뭐야?')
    expect(page.locator('#contextPending')).to_contain_text('book-detail')
    assert '정정할 장소를 하나로 확인' in ask('아니, 과학책이었어.')
    expect(page.locator('#contextReports')).to_contain_text('장소: 도서관')
    expect(page.locator('#contextReports')).not_to_contain_text('장소: 과학책')
    expect(page.locator('#contextPending')).to_contain_text('book-detail')
    assert '과학책' in ask('과학책')
    expect(page.locator('#contextReports')).to_contain_text('책 → 과학책')
    assert '도서관' in ask('거기는 어디야?')
    assert '근거를 찾지 못했습니다' in ask('그 사람은 누구야?')
    assert '정정할 장소를 하나로 확인' in ask('아니, 친구였어')
    expect(page.locator('#contextReports')).to_contain_text('장소: 도서관')
    expect(page.locator('#contextReports')).not_to_contain_text('장소: 친구')
    assert '14' in ask('2+3*4')
    assert '근거를 찾지 못했습니다' in ask('거기는 어디야?')
    ask('나는 서울에서 부산으로 갔어.')
    assert '참조 후보가 여러 개' in ask('거기는 어디야?')
    expect(page.locator('#contextPending button')).to_have_count(2)
    n=page.locator('.msg.ai').count()
    page.locator('#contextPending button').filter(has_text='부산').click()
    expect(page.locator('.msg.ai')).to_have_count(n+1)
    expect(page.locator('.msg.ai .bubble').last).to_contain_text('부산')
    expect(page.locator('#contextPending')).to_contain_text('진행 중인 확인 요청 없음')
    # A renewed ambiguous request is not permission to correct an earlier choice.
    assert '참조 후보가 여러 개' in ask('거기는 어디야?')
    assert '정정할 장소를 하나로 확인' in ask('아니, 대전이었어')
    expect(page.locator('#contextPending button')).to_have_count(2)
    expect(page.locator('#contextReports')).to_contain_text('목적지: 부산')
    expect(page.locator('#contextReports')).not_to_contain_text('목적지: 대전')
    assert '정정할 장소를 하나로 확인' in ask('문맥 정정: 장소 | 대전')
    expect(page.locator('#contextPending button')).to_have_count(2)
    n=page.locator('.msg.ai').count()
    page.locator('#contextPending button').filter(has_text='부산').click()
    expect(page.locator('.msg.ai')).to_have_count(n+1)
    expect(page.locator('#contextPending')).to_contain_text('진행 중인 확인 요청 없음')
    assert '대전' in ask('아니, 대전이었어')
    expect(page.locator('#contextReports')).to_contain_text('출발지: 서울')
    expect(page.locator('#contextReports')).to_contain_text('부산 → 대전')
    passed('context P1: role transition, failed reference and renewed ambiguity cannot mutate stale selection; re-selection permits correction')
    ask('대화 목표: <img src=x onerror=evil()>')
    expect(page.locator('#contextGoal')).to_contain_text('<img src=x')
    assert page.locator('#contextGoal img').count()==0
    assert page.evaluate('typeof window.evil')=='undefined'
    assert page.evaluate(storage)==before, 'context actions mutated storage'
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2'), 'context panel horizontal overflow'
    page.locator('#newChat').click()
    page.locator('#tab-context').click()
    expect(page.locator('#contextReports')).to_contain_text('참조 발언 없음')
    expect(page.locator('#contextGoal')).to_contain_text('설정된 목표 없음')
    expect(page.locator('#contextPending')).to_contain_text('진행 중인 확인 요청 없음')
    assert page.evaluate(storage)==before, 'new chat changed explicit storage'
    passed('context: detail link, role selection, correction, cancellation on topic change, inert goals, storage isolation and reset')

def meta_gate(page, passed, ask):
    # Actual chat responses, not a synthetic report or a standalone lab.
    page.locator('#newChat').click()
    storage = """() => {try {return JSON.stringify([Object.entries(localStorage).sort(),Object.entries(sessionStorage).sort()])} catch {return null}}"""
    before = page.evaluate(storage)
    def inspect(status, check=None, issue=None):
        page.locator('#tab-meta').click()
        expect(page.locator('#metaStatus')).to_be_visible()
        expect(page.locator('#metaStatus')).to_contain_text(status)
        if check:
            expect(page.locator('#metaChecks')).to_contain_text(check)
        if issue:
            expect(page.locator('#metaIssues')).to_contain_text(issue)
    assert '성립' in ask('고래는 동물인가?')
    inspect('supported', 'proof-replay · PASS')
    expect(page.locator('#metaEvidence')).not_to_contain_text('근거 ID 없음')
    assert '지식이 부족' in ask('고래는 식물인가?')
    inspect('unknown', 'proof-replay · PASS', 'knowledge-gap')
    expect(page.locator('#metaEvidence')).to_contain_text('근거 ID 없음')
    assert '반박' in ask('논리 질의: 고래 | not is_a | 포유류')
    inspect('supported', 'proof-replay · PASS')
    assert '정렬된 배열' in ask('지식팩: 이진 탐색')
    inspect('supported', 'source-cards · PASS')
    ask('고래와 없는개체는 모두 동물인가?')
    inspect('partial', 'partial-claims-replay · PASS', 'partial-plan')
    ask('말투 변환: 존댓말 | 나는 책을 읽었어.')
    inspect('supported', 'generation-roundtrip · PASS')
    ask('나는 어제 도서관에서 책을 읽었어.')
    inspect('partial', 'analysis-scope', 'context-boundary')
    expect(page.locator('#metaSummary')).to_contain_text('사용자 진술')
    ask('걸었어요.')
    inspect('unknown', 'generation-clarification', 'semantic-ambiguity')
    expect(page.locator('#metaSummary')).to_contain_text('확인 요청')
    # P1: normal clarification contracts must pass in the actual chat.
    ask('나는 서울에서 부산으로 갔어.')
    reply=ask('거기는 어디야?')
    assert '참조 후보가 여러 개' in reply and '서울' in reply and '부산' in reply
    inspect('unknown', 'context-clarification-contract · PASS', 'semantic-ambiguity')
    page.locator('#tab-context').click()
    expect(page.locator('#contextPending button')).to_have_count(2)
    n=page.locator('.msg.ai').count()
    page.locator('#contextPending button').filter(has_text='부산').click()
    expect(page.locator('.msg.ai')).to_have_count(n+1)
    expect(page.locator('.msg.ai .bubble').last).to_contain_text('부산')
    inspect('partial', 'context-reference-claim · PASS')
    ask('나는 어제 도서관에서 책을 읽었어.')
    assert '어떤 책인지' in ask('그 책은 뭐야?')
    inspect('unknown', 'context-clarification-contract · PASS', 'semantic-ambiguity')
    assert '과학책' in ask('과학책')
    inspect('partial', 'context-reference-claim · PASS')
    passed('meta P1: actual clarification contracts, valid selection and detail recovery')
    assert '14' in ask('2+3*4')
    inspect('supported', 'arithmetic-recompute · PASS')
    assert page.evaluate(storage)==before, 'metacognition mutated persistent storage'
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2'), 'meta panel horizontal overflow'
    page.locator('#newChat').click()
    page.locator('#tab-meta').click()
    expect(page.locator('#metaStatus')).to_contain_text('입력을 기다리는 중')
    expect(page.locator('#metaChecks li')).to_have_count(0)
    assert page.evaluate(storage)==before, 'new chat changed explicit storage'
    passed('meta: actual response audit, proof/refutation/unknown, source cards, partial replay, generation, clarification, user-report boundary, recovery and reset')

def learning_gate(page, passed, ask):
    page.locator('#newChat').click()
    storage = """() => {try {return JSON.stringify([Object.entries(localStorage).sort(),Object.entries(sessionStorage).sort()])} catch {return null}}"""
    before = page.evaluate(storage)
    ask('지식팩: 가상개념첫째')
    ask('지식팩: 가상개념둘째')
    page.locator('#tab-learning').click()
    expect(page.locator('#learningSummary')).to_contain_text('세션 유형 1개')
    expect(page.locator('#learningGroups')).to_contain_text('유형 관찰 2회')
    expect(page.locator('#learningGroups')).not_to_contain_text('가상개념첫째')
    page.locator('#learningGroups').get_by_role('button',name='작성',exact=True).click()
    expect(page.locator('#learningExample')).to_have_value('')
    page.locator('#learningExample').fill('지식팩: 공개 가상 개념')
    page.locator('#learningExpected').fill('가상 이메일 fake@example.invalid 대신 공개 예시 사용')
    page.locator('#learningMakePreview').click()
    expect(page.locator('#learningPreviewStatus')).to_contain_text('마스킹')
    preview=json.loads(page.locator('#learningPreview').input_value())
    assert '[삭제]' in preview['expectation']['behavior'] and 'fake@example.invalid' not in json.dumps(preview,ensure_ascii=False)
    assert preview['observation']['count']==2 and preview['expectation']['status']=='hypothesis-unverified'
    expect(page.locator('#learningApprove')).to_be_disabled()
    page.locator('#learningConsent').check()
    expect(page.locator('#learningApprove')).to_be_enabled()
    page.locator('#learningExpected').fill('등록된 공개 근거를 검토한다.')
    expect(page.locator('#learningApprove')).to_be_disabled()
    expect(page.locator('#learningPreview')).to_have_value('')
    page.locator('#learningMakePreview').click()
    page.locator('#learningConsent').check()
    page.locator('#learningApprove').click()
    expect(page.locator('#learningSummary')).to_contain_text('승인 제안 1개')
    page.locator('#learningApproved').get_by_role('button',name='공개 지식 · 지식팩: 공개 가상 개념',exact=True).click()
    expect(page.locator('#learningExportJson')).to_be_disabled()
    page.locator('#learningExportConsent').check()
    with page.expect_download() as result:
        page.locator('#learningExportJson').click()
    pkg=json.loads(Path(result.value.path()).read_text(encoding='utf-8'))
    assert pkg['review']['userApprovedExport'] and not pkg['review']['automaticApply'] and pkg['source']['verified'] is False
    assert '가상개념첫째' not in json.dumps(pkg,ensure_ascii=False) and 'id' not in pkg
    expect(page.locator('#learningExportMd')).to_be_disabled()
    page.locator('#learningExportConsent').check()
    with page.expect_download() as result:
        page.locator('#learningExportMd').click()
    md=Path(result.value.path()).read_text(encoding='utf-8')
    assert '미검증 가설' in md and '    지식팩: 공개 가상 개념' in md
    page.locator('#learningManual').click()
    page.locator('#learningExample').fill('<img src=x onerror=evil()>')
    page.locator('#learningExpected').fill('공개 테스트')
    page.locator('#learningMakePreview').click()
    expect(page.locator('#learningPreviewStatus')).to_contain_text('감지')
    expect(page.locator('#learningApprove')).to_be_disabled()
    assert page.locator('#learning img').count()==0 and page.evaluate('typeof window.evil')=='undefined'
    assert page.evaluate(storage)==before, 'learning mutated persistent storage'
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2'), 'learning horizontal overflow'
    page.locator('#newChat').click()
    page.locator('#tab-learning').click()
    expect(page.locator('#learningSummary')).to_contain_text('세션 유형 0개 · 승인 제안 0개')
    expect(page.locator('#learningApprovedPreview')).to_have_value('')
    assert page.evaluate(storage)==before, 'new chat changed storage'
    passed('learning: anonymous grouping, redaction, edit invalidation, explicit approval, selected JSON/Markdown export, inert input, no storage writes and reset')
    governance_gate(page, passed, pkg)
    hypothesis_gate(page, passed)
    experiment_gate(page, passed)
    scale_gate(page, passed)

def governance_gate(page, passed, pkg):
    page.locator('#tab-governance').click()
    storage = """() => {try {return JSON.stringify([Object.entries(localStorage).sort(),Object.entries(sessionStorage).sort()])} catch {return null}}"""
    before=page.evaluate(storage)
    page.locator('#govDate').fill('2026-12-10')
    page.locator('#govInput').fill(json.dumps(pkg,ensure_ascii=False))
    page.locator('#govId').fill('synthetic-learning')
    page.locator('#govActor').fill('author-a')
    page.locator('#govRole').select_option('ai')
    page.locator('#govLearning').click()
    expect(page.locator('#govStatus')).to_contain_text('human-review-required')
    initial=json.loads(page.locator('#govInput').input_value())
    assert initial['revisions'][0]['body']['kind']=='learning'
    expect(page.locator('#govExport')).to_be_disabled()
    page.locator('#govActor').fill('reviewer-a')
    page.locator('#govRole').select_option('ai')
    page.locator('#govDecision').select_option('approve')
    page.locator('#govNote').fill('Synthetic review only')
    page.locator('#govChecks').check()
    page.locator('#govReview').click()
    expect(page.locator('#govStatus')).to_contain_text('human-approval-required')
    assert json.loads(page.locator('#govInput').input_value())==initial
    page.locator('#govRole').select_option('human')
    page.locator('#govReview').click()
    expect(page.locator('#govStatus')).to_contain_text('human-review-required')
    page.locator('#govActor').fill('reviewer-b')
    page.locator('#govChecks').check()
    page.locator('#govReview').click()
    expect(page.locator('#govStatus')).to_contain_text('review-ready')
    report=json.loads(page.locator('#govReport').input_value())
    assert report['reviews']['approvals']==2 and not report['authenticated'] and not report['mergeAuthorized'] and not report['automaticApply']
    page.locator('#govConsent').check()
    with page.expect_download() as result:
        page.locator('#govExport').click()
    review=json.loads(Path(result.value.path()).read_text(encoding='utf-8'))
    assert len(review['revisions'][0]['reviews'])==2
    expect(page.locator('#govExport')).to_be_disabled()
    review['revisions'][0]['body']['reason']='Modified'
    page.locator('#govInput').fill(json.dumps(review,ensure_ascii=False))
    page.locator('#govValidate').click()
    expect(page.locator('#govStatus')).to_contain_text('body-digest')
    expect(page.locator('#govExport')).to_be_disabled()
    assert page.evaluate(storage)==before, 'governance changed storage'
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2'), 'governance horizontal overflow'
    page.locator('#newChat').click()
    page.locator('#tab-governance').click()
    expect(page.locator('#govInput')).to_have_value('')
    expect(page.locator('#govReport')).to_have_value('')
    assert page.evaluate(storage)==before, 'governance reset changed storage'
    passed('governance: actual learning import, declared AI/human review separation, two human records, consent export, tamper rejection, storage isolation and reset')

def hypothesis_gate(page, passed):
    page.locator('#tab-hypothesis').click()
    storage = """() => {try {return JSON.stringify([Object.entries(localStorage).sort(),Object.entries(sessionStorage).sort()])} catch {return null}}"""
    before=page.evaluate(storage)
    page.locator('#hypDate').fill('2026-12-10')
    page.locator('#hypPredicate').select_option('instance_of')
    page.locator('#hypSource').select_option('astronomy.jupiter')
    page.locator('#hypTarget').select_option('astronomy.earth')
    page.locator('#hypGenerate').click()
    expect(page.locator('#hypStatus')).to_contain_text('verified-structure-only')
    expect(page.locator('#hypList button')).to_have_count(1)
    page.locator('#hypList button').click()
    data=json.loads(page.get_by_label('선택 가설 JSON').input_value())
    assert data['relation']['object']=='astronomy.gasgiant' and not data['confirmed'] and data['status']=='unverified'
    expect(page.locator('#hypExport')).to_be_disabled()
    page.locator('#hypDecision').select_option('review-approved')
    page.locator('#hypReviewConsent').check()
    page.locator('#hypReview').click()
    expect(page.locator('#hypList button')).to_contain_text('검토 승인')
    page.locator('#hypExportConsent').check()
    with page.expect_download() as result:
        page.locator('#hypExport').click()
    exported=json.loads(Path(result.value.path()).read_text(encoding='utf-8'))
    assert exported['kind']=='hypothesis-review-only' and not exported['confirmed'] and not exported['review']['automaticApply']
    expect(page.locator('#hypExport')).to_be_disabled()
    page.locator('#hypGenerate').click()
    expect(page.locator('#hypStatus')).to_contain_text('세션 중복 1개')
    page.locator('#hypList button').click()
    page.locator('#hypLearning').click()
    expect(page.locator('#learning')).to_be_visible()
    assert 'astronomy.gasgiant' in page.locator('#learningExample').input_value()
    expect(page.locator('#learningApprove')).to_be_disabled()
    page.locator('#tab-hypothesis').click()
    page.locator('#hypTarget').select_option('astronomy.jupiter')
    page.locator('#hypGenerate').click()
    expect(page.locator('#hypStatus')).to_contain_text('distinct-concepts-required')
    expect(page.locator('#hypList button')).to_contain_text('미검토')
    page.locator('#hypList button').click()
    page.locator('#hypExportConsent').check()
    expect(page.locator('#hypExport')).to_be_disabled()
    passed('creativity: failed generation revokes prior approval in the hypothesis lab')
    assert page.evaluate(storage)==before, 'hypothesis actions mutated storage'
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2'), 'hypothesis horizontal overflow'
    page.locator('#newChat').click()
    page.locator('#tab-hypothesis').click()
    expect(page.locator('#hypList button')).to_have_count(0)
    expect(page.locator('#hypReview')).to_be_disabled()
    expect(page.locator('#hypExport')).to_be_disabled()
    assert page.evaluate(storage)==before, 'hypothesis reset changed storage'
    passed('creativity: public typed hypothesis, verified-only structure, separate approval and export, duplicates, learning bridge and session reset')

def experiment_gate(page, passed):
    page.locator('#tab-experiment').click()
    storage = """() => {try {return JSON.stringify([Object.entries(localStorage).sort(),Object.entries(sessionStorage).sort()])} catch {return null}}"""
    before=page.evaluate(storage)
    page.locator('#expPreset').select_option('motion')
    model=page.locator('#expModel').input_value()
    page.locator('#expRun').click()
    expect(page.locator('#expStatus')).to_contain_text('simulation_only')
    initial=json.loads(page.locator('#expRecord').input_value())
    assert initial['report']['rows'][0]['values']['distance']['value']=='13.79'
    assert initial['report']['summary']['goalMet']==8 and initial['observations']==[] and not initial['confirmed']
    expect(page.locator('#expChart svg')).to_be_visible()
    expect(page.locator('#expChart .exp-sim-point')).to_have_count(12)
    expect(page.locator('#expRows tbody tr')).to_have_count(12)
    expect(page.locator('#expExport')).to_be_disabled()
    page.locator('#expTrial').select_option('1')
    page.locator('#expUnit').select_option('cm')
    page.locator('#expValue').fill('1300')
    expect(page.locator('#expAddObservation')).to_be_disabled()
    page.locator('#expSameConditions').check()
    page.locator('#expAddObservation').click()
    expect(page.locator('#expStatus')).to_contain_text('simulation_with_user_observations')
    observed=json.loads(page.locator('#expRecord').input_value())
    assert observed['report']==initial['report'] and len(observed['observations'])==1
    assert not observed['observations'][0]['verified'] and observed['observations'][0]['residual']['value']=='-0.79'
    expect(page.locator('#expChart .exp-obs-point')).to_have_count(1)
    page.locator('#expExportConsent').check()
    with page.expect_download() as result:
        page.locator('#expExport').click()
    exported=json.loads(Path(result.value.path()).read_text(encoding='utf-8'))
    assert exported['status']=='simulation_only' and exported['observations']==[] and exported['observationState']=='omitted-by-export-choice'
    expect(page.locator('#expExport')).to_be_disabled()
    page.locator('#expIncludeObservations').check()
    page.locator('#expExportConsent').check()
    with page.expect_download() as result:
        page.locator('#expExport').click()
    exported=json.loads(Path(result.value.path()).read_text(encoding='utf-8'))
    assert len(exported['observations'])==1 and not exported['confirmed'] and not exported['authority']['empiricalValidation']
    page.locator('#expExportConsent').check()
    bad=json.loads(model)
    bad['outputs'][0]['expr']={'op':'div','left':{'var':'duration'},'right':{'value':'0','unit':'1'}}
    bad['outputs'][0]['unit']='s'
    bad['goal']['threshold']['unit']='s'
    page.locator('#expModel').fill(json.dumps(bad))
    expect(page.locator('#expExport')).to_be_disabled()
    page.locator('#expRun').click()
    expect(page.locator('#expStatus')).to_contain_text('division-by-zero')
    expect(page.locator('#expRecord')).to_have_value('')
    expect(page.locator('#expChartPanel')).to_be_hidden()
    page.locator('#expPreset').select_option('conduction')
    page.locator('#expRun').click()
    second=json.loads(page.locator('#expRecord').input_value())
    assert second['report']['rows'][0]['values']['heat_rate']['value']=='2000/2379'
    assert second['observations']==[]
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2'), 'experiment horizontal overflow'
    page.locator('#tab-hypothesis').click()
    page.locator('#hypDate').fill('2026-12-10')
    page.locator('#hypPredicate').select_option('instance_of')
    page.locator('#hypSource').select_option('astronomy.jupiter')
    page.locator('#hypTarget').select_option('astronomy.earth')
    page.locator('#hypGenerate').click()
    page.locator('#hypList button').click()
    expect(page.locator('#hypExperiment')).to_be_disabled()
    page.locator('#hypDecision').select_option('review-approved')
    page.locator('#hypReviewConsent').check()
    page.locator('#hypReview').click()
    page.locator('#hypExperiment').click()
    expect(page.locator('#experiment')).to_be_visible()
    expect(page.locator('#expStatus')).to_contain_text('planning_only')
    link=json.loads(page.locator('#expRecord').input_value())
    assert link['report']['hypothesis']['relation']['object']=='astronomy.gasgiant'
    assert link['report']['simulation'] is None and link['report']['missingQuantitativeBridge']
    expect(page.locator('#expObservationPanel')).to_be_hidden()
    page.locator('#expExportConsent').check()
    page.locator('#tab-hypothesis').click()
    page.locator('#hypTarget').select_option('astronomy.jupiter')
    page.locator('#hypGenerate').click()
    expect(page.locator('#hypStatus')).to_contain_text('distinct-concepts-required')
    page.locator('#tab-experiment').click()
    expect(page.locator('#expRecord')).to_have_value('')
    expect(page.locator('#expExport')).to_be_disabled()
    assert page.evaluate(storage)==before, 'experiment modified storage'
    page.locator('#newChat').click()
    page.locator('#tab-experiment').click()
    expect(page.locator('#expRecord')).to_have_value('')
    expect(page.locator('#expExport')).to_be_disabled()
    assert page.evaluate(storage)==before, 'experiment reset modified storage'
    passed('experiment: exact simulation, graph, explicit user observation, separate export, model edit and constraint failure, reviewed hypothesis planning, revocation and reset')

def scale_gate(page, passed):
    page.locator('#tab-performance').click()
    storage = """() => {try {return JSON.stringify([Object.entries(localStorage).sort(),Object.entries(sessionStorage).sort()])} catch {return null}}"""
    before=page.evaluate(storage)
    page.locator('#scaleSize').select_option('1000')
    page.locator('#scaleRun').click()
    expect(page.locator('#scaleStatus')).to_contain_text('120/120', timeout=30000)
    report=json.loads(page.locator('#scaleReport').input_value())
    assert report['propositions']==1000 and report['passed']==120 and not report['confirmed']
    with page.expect_download() as result:
        page.locator('#scaleExport').click()
    exported=json.loads(Path(result.value.path()).read_text(encoding='utf-8'))
    assert exported['kind']=='synthetic-performance-only' and len(exported['rows'])==120 and not exported['confirmed']
    page.locator('#scaleSize').select_option('10000')
    expect(page.locator('#scaleReport')).to_have_value('')
    expect(page.locator('#scaleExport')).to_be_disabled()
    page.locator('#scaleRun').click()
    expect(page.locator('#scaleStatus')).to_contain_text('검증 완료 · 120/120', timeout=30000)
    assert json.loads(page.locator('#scaleReport').input_value())['propositions'] == 10000
    expect(page.locator('#scaleExport')).to_be_enabled()
    page.locator('#scaleCancel').click()
    expect(page.locator('#scaleStatus')).to_contain_text('이전 결과 폐기')
    expect(page.locator('#scaleReport')).to_have_value('')
    expect(page.locator('#scaleExport')).to_be_disabled()
    expect(page.locator('#scaleCancel')).to_be_disabled()
    page.locator('#newChat').click()
    page.locator('#tab-performance').click()
    expect(page.locator('#scaleReport')).to_have_value('')
    expect(page.locator('#scaleExport')).to_be_disabled()
    assert page.evaluate(storage)==before, 'synthetic performance lab modified storage'
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2'), 'performance horizontal overflow'
    passed('performance: synthetic graph, exact replay, export, completed result discard, scope change and reset')

# Input and presentation are sampled in the browser clock. Two animation frames
# after message insertion give a presentation opportunity without claiming compositor timing.
CHAT_OBSERVER = """() => {
    const samples = window.chatSamples = {longTasks: [], turns: [], dom: [], input: 0};
    samples.longTasksSupported = PerformanceObserver.supportedEntryTypes?.includes('longtask') ?? false;
    if (samples.longTasksSupported) {
        new PerformanceObserver(list => {
            for (const {startTime, duration} of list.getEntries()) {
                samples.longTasks.push([startTime, duration]);
            }
        }).observe({type: 'longtask', buffered: true});
    }
    addEventListener('input', e => {
        if (e.target.id === 'question') samples.input = performance.now();
    }, true);
    function record(e) {
        if (e.type === 'click' && !e.target.closest('#chatForm button[type=submit]')) return;
        if (e.type === 'keydown' && (e.target.id !== 'question' || e.key !== 'Enter')) return;
        if (e.type === 'submit' && e.target.id !== 'chatForm') return;
        const turn = samples.turns.at(-1);
        if (e.type === 'submit' && turn && !turn.submit) turn.submit = performance.now();
        else if (e.type !== 'submit') {
            samples.turns.push({input: samples.input, event: e.timeStamp, dispatch: performance.now()});
        }
    }
    for (const type of ['click', 'keydown', 'submit']) addEventListener(type, record, true);
    const observer = new MutationObserver(records => {
        for (const {addedNodes} of records) for (const node of addedNodes) {
            if (!node.matches?.('.msg.ai')) continue;
            const item = {id: node.dataset.chatRequest || null, inserted: performance.now()};
            samples.dom.push(item);
            requestAnimationFrame(() => requestAnimationFrame(() => {
                item.presented = performance.now();
            }));
        }
    });
    addEventListener('DOMContentLoaded', () => observer.observe(document.querySelector('#messages'), {childList: true}));
}"""
CHAT_STORAGE = """() => {
    try { return JSON.stringify([Object.entries(localStorage).sort(), Object.entries(sessionStorage).sort()]); }
    catch { return null; }
}"""


def ask_chat(page, case, text, mode='click'):
    form = page.locator('#chatForm')
    question = page.locator('#question')
    button = form.locator('button[type=submit]')
    users = page.locator('#messages .msg.user')
    replies = page.locator('#messages .msg.ai')
    step = case['chat_step'] = {'operation': 'ready', 'mode': mode}
    start = time.perf_counter()
    expect(page.locator('#engineStatus')).to_have_text('LOCAL ENGINE ONLINE')
    expect(form).to_have_attribute('aria-busy', 'false')
    expect(question).to_be_visible()
    expect(button).to_be_visible()
    expect(button).to_be_enabled()
    n_users, n_replies = users.count(), replies.count()
    case['chat_step'].update(users_before=n_users, replies_before=n_replies)
    question.fill(text)
    expect(question).to_have_value(text)
    probe = page.evaluate('window.chatSamples.turns.length')
    step['operation'] = 'dispatch'
    if mode == 'enter':
        question.press('Enter')
    else:
        button.click()
    step['operation'] = 'user message'
    expect(users).to_have_count(n_users + 1)
    expect(users.last.locator('.bubble')).to_have_text(text)
    ticket = users.last.get_attribute('data-chat-request')
    assert ticket and ticket.isdecimal()
    step['ticket'] = ticket
    step['operation'] = 'response completion'
    reply = replies.and_(page.locator(f'[data-chat-request="{ticket}"]'))
    expect(reply).to_have_count(1)
    expect(form).to_have_attribute('aria-busy', 'false')
    expect(replies).to_have_count(n_replies + 1)
    step['operation'] = 'presentation'
    page.wait_for_function('(id) => window.chatSamples.dom.some(x => x.id === id && x.presented)', arg=ticket, timeout=5000)
    timing = page.evaluate("""([index, id]) => ({
       ...window.chatSamples.turns[index],
       ...window.chatSamples.dom.find(x => x.id === id),
       stages: Object.fromEntries(performance.getEntriesByType('mark')
          .filter(x => x.name.startsWith('logos-chat:' + id + ':'))
          .map(x => [x.name.split(':').at(-1), x.startTime]))
    })""", [probe, ticket])
    assert 'submit' in timing and 'dom-end' in timing['stages'], timing
    timing['wall_ms'] = round((time.perf_counter() - start) * 1000, 1)
    case.setdefault('chat_timings', []).append(timing)
    step['operation'] = 'complete'
    return reply.locator('.bubble').inner_text()


def ask_reference_chat(page, case, text, mode='click'):
    # v0.3.2 reference HTML predates request IDs and app timing marks. Both
    # builds still use the same browser input observer and presentation proxy.
    question = page.locator('#question')
    button = page.locator('#chatForm button[type=submit]')
    users = page.locator('#messages .msg.user')
    replies = page.locator('#messages .msg.ai')
    n_users, n_replies = users.count(), replies.count()
    expect(button).to_be_enabled()
    question.fill(text)
    expect(question).to_have_value(text)
    turn, dom = page.evaluate('[window.chatSamples.turns.length, window.chatSamples.dom.length]')
    case['chat_step'] = {'mode': mode, 'operation': 'dispatch'}
    if mode == 'enter':
        question.press('Enter')
    else:
        button.click()
    case['chat_step']['operation'] = 'response'
    expect(users).to_have_count(n_users + 1)
    expect(users.last.locator('.bubble')).to_have_text(text)
    expect(replies).to_have_count(n_replies + 1)
    expect(button).to_be_enabled()
    case['chat_step']['operation'] = 'presentation'
    page.wait_for_function('(i) => window.chatSamples.dom[i]?.presented', arg=dom, timeout=5000)
    timing = page.evaluate("""([turn, dom]) => ({
        ...window.chatSamples.turns[turn], ...window.chatSamples.dom[dom]
    })""", [turn, dom])
    case.setdefault('chat_timings', []).append(timing)
    return replies.last.locator('.bubble').inner_text()


def chat_failure(page, case):
    case['chat_failure'] = {}
    try:
        case['chat_failure'] = page.locator('#chatForm').evaluate("""form => ({
            busy: form.getAttribute('aria-busy'),
            disabled: form.querySelector('button').disabled,
            draftLength: form.querySelector('#question').value.length,
            users: document.querySelectorAll('#messages .msg.user').length,
            replies: document.querySelectorAll('#messages .msg.ai').length,
            robot: document.querySelector('#robotState').textContent,
            lastTimings: performance.getEntriesByType('mark').filter(x => x.name.startsWith('logos-chat:'))
                .slice(-20).map(x => [x.name, x.startTime]),
            lastInput: window.chatSamples.turns.at(-1)
        })""", timeout=3000)
    except Exception as error:
        case['chat_failure']['snapshot_error'] = str(error)


def chat_statistics(page, case):
    timings = case.get('chat_timings', [])
    totals = sorted(row['presented'] - row['input'] for row in timings)
    if totals:
        case['input_to_presentation_ms'] = {
            'count': len(totals),
            'p50': round(totals[(len(totals)-1)//2], 1),
            'p95': round(totals[(95*len(totals)-1)//100], 1),
            'max': round(totals[-1], 1)
        }
    case['browser_metrics'] = page.evaluate("""() => ({
        long_tasks_supported: window.chatSamples.longTasksSupported,
        long_tasks: window.chatSamples.longTasks,
        used_heap_bytes: performance.memory?.usedJSHeapSize ?? null
    })""")


def recent_chat_gate(page, passed, ask):
    page.locator('#newChat').click()
    expect(page.locator('#messages .msg')).to_have_count(0)
    assert '성립' in ask('고래는 동물인가?', mode='enter')
    ask('나는 어제 도서관에서 책을 읽었어.')
    assert '도서관' in ask('거기는 어디야?')
    passed('chat: first response after reset, Enter/click and context reference')


def hold_chat_dispatch(page):
    page.evaluate("""() => {
        const schedule = window.setTimeout;
        window.pendingChatReleased = false;
        window.setTimeout = function(callback, delay, ...args) {
            if (delay === 0 && document.querySelector('#chatForm').getAttribute('aria-busy') === 'true') {
                window.setTimeout = schedule;
                window.releasePendingChat = () => schedule(() => {
                    callback(...args);
                    window.pendingChatReleased = true;
                }, 0);
                return 0;
            }
            return schedule(callback, delay, ...args);
        };
    }""")


def release_chat_dispatch(page):
    page.evaluate('() => { window.releasePendingChat(); delete window.releasePendingChat; }')
    page.wait_for_function('() => window.pendingChatReleased === true')


def chat_recovery_gate(page, passed, ask):
    page.locator('#newChat').click()
    # Hold one real scheduled inference callback across reset. A second Enter
    # goes through the ordinary UI with the existing request still busy.
    hold_chat_dispatch(page)
    question = page.locator('#question')
    question.fill('2+3*2')
    question.press('Enter')
    expect(page.locator('#chatForm')).to_have_attribute('aria-busy', 'true')
    expect(page.locator('#chatForm button')).to_be_disabled()
    question.fill('고래는 동물인가?')
    question.press('Enter')
    expect(question).to_have_value('고래는 동물인가?')
    expect(page.locator('#messages .msg.user')).to_have_count(1)
    expect(page.locator('#messages .msg.ai')).to_have_count(0)
    page.locator('#newChat').click()
    assert '성립' in ask('고래는 동물인가?')
    release_chat_dispatch(page)
    expect(page.locator('#messages .msg.user')).to_have_count(1)
    expect(page.locator('#messages .msg.ai')).to_have_count(1)
    passed('chat: busy keeps draft, blocks duplicate Enter, and rejects callbacks from a previous conversation')

    # Inject one local environment error during input-time metadata capture.
    page.evaluate("""() => {
        const original = Intl.DateTimeFormat.prototype.resolvedOptions;
        Intl.DateTimeFormat.prototype.resolvedOptions = function() {
            Intl.DateTimeFormat.prototype.resolvedOptions = original;
            throw new Error('synthetic chat timing failure');
        };
    }""")
    expect(question).to_be_empty()
    question.fill('2+3*2')
    question.press('Enter')
    failed_reply = page.locator('#messages .msg.ai').last
    expect(failed_reply).to_contain_text('질문을 다시 보내 주세요')
    expect(failed_reply.get_by_role('button', name='추론 근거')).to_have_count(0)
    expect(page.locator('#chatForm')).to_have_attribute('aria-busy', 'false')
    expect(question).to_have_value('2+3*2')
    assert '8' in ask('2+3*2')
    passed('chat: error restores input and following submission recovers')


def chat_episode_anchor_gate(page, passed, ask):
    page.locator('#newChat').click()
    page.evaluate("""() => {
        const originalDate = Date;
        const originalOptions = Intl.DateTimeFormat.prototype.resolvedOptions;
        const instant = new originalDate('2026-12-09T14:59:59.999Z').getTime();
        window.afterEpisodeInput = false;
        window.Date = new Proxy(originalDate, {
            construct: (target, args, newTarget) => Reflect.construct(
                target, args.length ? args : [instant + (window.afterEpisodeInput ? 2 : 0)], newTarget)
        });
        Intl.DateTimeFormat.prototype.resolvedOptions = function() {
            return {...originalOptions.call(this), timeZone:window.afterEpisodeInput ? 'UTC' : 'Asia/Seoul'};
        };
        window.restoreEpisodeClock = () => {
            window.Date = originalDate;
            Intl.DateTimeFormat.prototype.resolvedOptions = originalOptions;
        };
    }""")
    try:
        hold_chat_dispatch(page)
        question = page.locator('#question')
        question.fill('사건 기억: 나는 어제 도서관에서 책을 읽었어.')
        question.press('Enter')
        expect(page.locator('#messages .msg.ai')).to_have_count(0)
        page.evaluate('() => { window.afterEpisodeInput = true; }')
        release_chat_dispatch(page)
        reply = page.locator('#messages .msg.ai .bubble').last
        expect(reply).to_contain_text('어제 → 2026-12-08 (Asia/Seoul)')
        expect(reply).to_contain_text('2026-12-09T14:59:59.999Z')
        request_id = re.search(r'기억 승인: ([\w-]+)', reply.inner_text()).group(1)
        assert '승인을 취소했습니다' in ask('기억 취소: '+request_id)
        new_preview = ask('사건 기억: 나는 오늘 도서관에서 책을 읽었어.')
        request_id = re.search(r'기억 승인: ([\w-]+)', new_preview).group(1)
        assert 'store 완료' in ask('기억 승인: '+request_id)
    finally:
        page.evaluate('() => { window.restoreEpisodeClock(); delete window.restoreEpisodeClock; delete window.afterEpisodeInput; }')
    passed('chat: input instant and time zone survive deferred dispatch; explicit cancel and approval work')


def chat_rendering_gate(page, passed, ask, webgl):
    page.locator('#newChat').click()
    if webgl:
        page.locator('#motion').click()
        expect(page.locator('#motion')).to_have_attribute('aria-pressed', 'true')
    try:
        for index in range(12):
            assert str(200 + index) in ask(f'200+{index}', mode='enter')
    finally:
        if webgl:
            page.locator('#motion').click()
            expect(page.locator('#motion')).to_have_attribute('aria-pressed', 'false')
    expect(page.locator('#messages .msg.ai')).to_have_count(12)
    assert page.locator('#messages').evaluate('(x) => x.scrollHeight-x.scrollTop-x.clientHeight <= 2')
    passed('chat: long conversation and automatic scroll while the robot is active where supported')


def catalog_chat_gate(page, passed, ask):
    # Both dates have different keys from the preceding knowledge test.
    for year in (2098, 2099):
        set_knowledge_date(page, f'{year}-02-01')
        assert '정렬된 배열' in ask('지식팩: 이진 탐색')
        assert '정렬된 배열' in ask('지식팩: 이진 탐색', mode='enter')
        page.locator('#tab-knowledgePack').click()
        page.locator('#packSelection').select_option('none')
        expect(page.locator('#packStatus')).to_contain_text('0개 유효 개념')
        page.locator('#packSelection').select_option('all')
        assert '정렬된 배열' in ask('지식팩: 이진 탐색')
    passed('chat: first catalog request for each date, repeated lookup, and knowledge panel selection')


def multilingual_gate(page, passed, ask):
    # Run against the built self-contained app, not a mocked DOM.
    page.locator('#newChat').click()
    mode = page.locator('#responseLanguage')
    mode.select_option('auto')
    stored = page.evaluate(CHAT_STORAGE)
    assert '성립' in ask('고래는 동물인가?')
    assert 'Registered evidence supports' in ask('Is a whale an animal?')
    assert 'Verified path first classification: "mammal"' in ask('What kind of animal is a whale?')
    assert 'Result: -3.' in ask('Calculate 7 minus 10.')
    assert 'Registered concept: binary search' in ask('What is 이진 탐색?')
    # The pack's civil UTC date is explicit in both the proof and surface.
    as_of = page.evaluate("new Date().toISOString().slice(0,10)")
    expected_at = int(datetime.fromisoformat(as_of+'T00:00:00+00:00').timestamp()*1000)
    text = ask('Is a binary search a search algorithm?')
    assert 'Registered evidence supports' in text and f'As of UTC: {as_of}.' in text
    assert '출처 기반 지식팩' in ask('지식 논리: 이진 탐색 | is_a | 탐색 알고리즘')
    assert 'Registered evidence refutes' in ask('Is binary search not a search algorithm?')
    assert 'insufficient' in ask('Are stacks binary trees?')
    page.locator('#tab-multilingual').click()
    page.locator('#languageKo').fill('지식 논리: 미터 | instance_of | SI 기본 단위')
    page.locator('#languageEn').fill('Is a meter an SI base unit?')
    page.locator('#languageCompare').click()
    pack = json.loads(page.locator('#languageReport').input_value())
    assert pack['meaningEqual'] is True and pack['proofEqual'] is True
    for side in ('first','second'):
        assert pack[side]['analysis']['canonical']['at'] == expected_at
        assert pack[side]['result']['proof']['query']['at'] == expected_at
        assert pack[side]['result']['proof']['verified'] is True
    page.locator('#languageKo').fill('고래는 동물인가?')
    page.locator('#languageEn').fill('Is a whale an animal?')
    mode.select_option('en')
    assert 'Registered evidence supports' in ask('고래는 동물인가?')
    mode.select_option('ko')
    assert '성립' in ask('Is a whale an animal?')
    mode.select_option('auto')
    ask('고래는 동물인가?')
    assert '고래' in ask('Why?')
    assert '"dolphin"' in ask('What about dolphins?')
    assert '돌고래' in ask('그 근거를 알려줘.')
    assert 'unsupported-language' in ask('고래は動物ですか?')
    assert 'No conclusion is asserted' in ask('Why?')
    assert 'No conclusion is asserted' in ask('Is a whale animals?')
    assert 'Registered evidence supports' in ask('Is a whale an animal?')
    page.locator('#tab-multilingual').click()
    page.locator('#languageCompare').click()
    result = json.loads(page.locator('#languageReport').input_value())
    assert result['meaningEqual'] is True and result['proofEqual'] is True
    assert result['second']['result']['proof']['verified'] is True
    assert result['second']['result']['language']['validation']['ok'] is True
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2'), 'multilingual horizontal overflow'
    page.locator('#newChat').click()
    assert 'No conclusion is asserted' in ask('What about dolphins?')
    # A language change cannot authorize a memory write. Existing storage, even
    # when unavailable, must remain untouched.
    page.locator('#tab-memory').click()
    page.locator('#episodeText').fill('나는 어제 도서관에서 책을 읽었어.')
    page.locator('#episodePreviewButton').click()
    if stored is not None:
        expect(page.locator('#episodeApprove')).to_be_enabled()
    ask('Is a whale an animal?')
    expect(page.locator('#episodeApprove')).to_be_disabled()
    assert 'No conclusion is asserted' in ask('Remember my name is Eve.')
    assert page.evaluate(CHAT_STORAGE) == stored
    page.locator('#newChat').click()
    passed('multilingual: both languages, exact arithmetic, supertype, proof lab, context, rejection, memory isolation, layout')



def interaction_gate(page, passed, ask):
    page.locator('#newChat').click()
    page.locator('#responseLanguage').select_option('auto')
    stored = page.evaluate(CHAT_STORAGE)
    assert '원래 단위' in ask('100을 환산해줘')
    page.locator('#tab-interaction').click()
    state = json.loads(page.locator('#interactionLive').input_value())
    rid = state['pending']['id']
    assert state['pending']['requiredSlots'] == ['source-unit', 'target-unit']
    last = page.locator('#messages .msg.ai').last
    last.get_by_role('textbox', name='상호작용 확인 답변').fill('cm | m')
    last.get_by_role('button', name='확인 답변 전송').click()
    expect(page.locator('#chatForm')).to_have_attribute('aria-busy', 'false')
    expect(page.locator('#messages .msg.ai').last.locator('.bubble')).to_contain_text('1 m')
    assert '유효한 확인 요청이 없습니다' in ask(f'상호작용 답변: {rid} | cm | m')
    assert '세 단계' in ask('길이 단위 환산을 공부하고 싶어')
    last = page.locator('#messages .msg.ai').last
    last.get_by_role('button', name='승인', exact=True).click()
    expect(page.locator('#messages .msg.ai').last.locator('.bubble')).to_contain_text('활성화')
    expect(page.locator('#chatForm')).to_have_attribute('aria-busy', 'false')
    assert '일시 중단' in ask('상호작용 목표 중단')
    assert '재개' in ask('상호작용 목표 재개')
    assert '완료 1/3' in ask('상호작용 계속')
    assert 'Completed 2/3' in ask('next step')
    assert '연습' in ask('상호작용 계속')
    state = json.loads(page.locator('#interactionLive').input_value())
    assert state['goal']['completedSteps'] == ['relation','example']
    assert '목표를 완료' in ask(f"상호작용 답변: {state['pending']['id']} | 3000 m")
    assert 'Registered evidence supports' in ask('Is a whale an animal?')
    assert '검증된 핵심 결과' in ask('좀 더 쉽게 설명해줘')
    assert 'Verified rule:' in ask('Explain that in more detail.')
    page.locator('#tab-interaction').click()
    before = page.locator('#interactionLive').input_value()
    page.locator('#interactionScenario').select_option('goal')
    page.locator('#interactionRun').click()
    rows = json.loads(page.locator('#interactionExperiment').input_value())
    assert rows[-1]['state']['goal']['status'] == 'completed'
    assert page.locator('#interactionLive').input_value() == before
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 2')
    assert page.evaluate(CHAT_STORAGE) == stored
    ask('Convert 100')
    stale = json.loads(page.locator('#interactionLive').input_value())['pending']['id']
    page.locator('#newChat').click()
    assert 'No live request' in ask(f'interaction answer: {stale} | cm | m')
    page.locator('#newChat').click()
    passed('interaction: clarification, request reuse, cooperative goal, bilingual replay, lab/storage isolation, layout')


def research_gate(page, passed):
    page.locator('#tab-research').click()
    page.locator('#researchDate').fill('2026-12-15')
    def run(kind, request):
        page.locator('#researchType').select_option(kind)
        page.locator('#researchFields').fill(json.dumps(request, ensure_ascii=False))
        page.locator('#researchPrepare').click()
        assert page.locator('#researchPlan').inner_text()
        page.locator('#researchRun').click()
        page.wait_for_function("() => ['completed','limited','withheld'].includes(document.querySelector('#researchStatus').textContent.split(' / ')[0])")
        return json.loads(page.locator('#researchReport').input_value())
    claim = run('claim', {'question':'Is a whale an animal?'})
    assert claim['claims'][0]['judgment'] == 'supported'
    assert page.locator('#researchExplanationPanel').is_visible()
    assert '지지' in page.locator('#researchExplanationItems [data-explanation-code="supported"]').inner_text()
    page.locator('#researchExplanationLang').select_option('en')
    assert 'supports' in page.locator('#researchExplanationItems [data-explanation-code="supported"]').inner_text()
    assert json.loads(page.locator('#researchReport').input_value()) == claim
    page.locator('#researchExplanationLang').select_option('ko')
    scope = page.locator('#researchScopePanel')
    scope.locator('summary').click()
    scope_export = page.locator('#researchScopeExport')
    assert scope_export.is_disabled()
    page.locator('#researchScopeDateA').fill('2026-12-09')
    page.locator('#researchScopeDateB').fill('2026-12-10')
    page.locator('#researchScopeRun').click()
    page.wait_for_function("() => document.querySelector('#researchScopeStatus').textContent.includes('판정이 같습니다')")
    assert '증명 판정: 지지' in page.locator('#researchScopeResultA').inner_text()
    assert '증명 판정: 지지' in page.locator('#researchScopeResultB').inner_text()
    assert '사용한 등록 근거가 같습니다' in page.locator('#researchScopeEvidence').inner_text()
    assert '동일 2건' in page.locator('#researchScopeEvidence').inner_text()
    with page.expect_download() as scope_dl:
        scope_export.click()
    assert scope_dl.value.suggested_filename == 'logos-research-scope-summary.json'
    summary = json.loads(scope_dl.value.path().read_text(encoding='utf-8'))
    assert summary['schema'] == 'logos.research-scope-summary'
    assert summary['schemaVersion'] == '1.0'
    assert summary['replayable'] is False and 'question' not in summary
    assert summary['left']['asOf'] == '2026-12-09'
    assert summary['right']['asOf'] == '2026-12-10'
    assert summary['left']['judgment'] == 'supported'
    assert len(summary['evidenceDelta']['unchanged']) == 2
    assert json.loads(page.locator('#researchReport').input_value()) == claim
    page.locator('#researchScopePacksB').fill('computing')
    assert scope_export.is_disabled()
    assert page.locator('#researchScopeResultA').is_hidden()
    assert page.locator('#researchScopeResultA').inner_text() == ''
    assert page.locator('#researchScopeEvidence').is_hidden()
    assert page.locator('#researchScopeEvidence').inner_text() == ''
    page.locator('#researchScopeRun').click()
    page.wait_for_function("() => document.querySelector('#researchScopeStatus').textContent.includes('비교할 수 없습니다')")
    assert '증명 판정: 지지' in page.locator('#researchScopeResultA').inner_text()
    assert '증명 ID' not in page.locator('#researchScopeResultB').inner_text()
    assert '등록 근거를 비교할 수 없습니다' in page.locator('#researchScopeEvidence').inner_text()
    assert 'A에서만 사용' not in page.locator('#researchScopeEvidence').inner_text()
    b_result = page.locator('#researchScopeResultB')
    assert '기준일에 활성: computing' in b_result.inner_text()
    assert '선택에서 제외: astronomy, measurement' in b_result.inner_text()
    assert '주어: 등록된 이름이지만' in b_result.inner_text()
    assert '목적어: 등록된 이름이지만' in b_result.inner_text()
    scope_question = page.locator('#researchScopeQuestion')
    original_question = scope_question.input_value()
    scope_question.fill(original_question.replace('astronomy.earth', 'astronomy.unregistered-test'))
    assert b_result.is_hidden()
    page.locator('#researchScopeRun').click()
    page.wait_for_function("() => document.querySelector('#researchScopeStatus').textContent.includes('비교할 수 없습니다')")
    assert '주어: 등록된 이름이나 별칭을 찾지 못했습니다.' in b_result.inner_text()
    assert '목적어: 등록된 이름이지만' in b_result.inner_text()
    scope_question.fill(original_question.replace('instance_of', 'is_a'))
    page.locator('#researchScopePacksB').fill('astronomy')
    page.locator('#researchScopeRun').click()
    page.wait_for_function("() => document.querySelector('#researchScopeStatus').textContent.includes('비교할 수 없습니다')")
    assert '주어: 이 관계에는 분류 개념이 필요합니다.' in b_result.inner_text()
    assert '증명 ID' not in b_result.inner_text()
    assert '목적어: 이 관계에는 분류 개념이 필요합니다.' not in b_result.inner_text()
    scope_question.fill(original_question)
    assert b_result.is_hidden()
    page.locator('#researchScopePacksB').fill('astronomy')
    page.locator('#researchScopeDateB').fill('2028-12-09')
    page.locator('#researchScopeRun').click()
    page.wait_for_function("() => document.querySelector('#researchScopeStatus').textContent.includes('비교할 수 없습니다')")
    assert '선택했으나 기준일에 비활성: astronomy' in b_result.inner_text()
    page.locator('#researchScopeDateB').fill('2026-12-09')
    page.locator('#researchScopePacksB').fill('computing,astronomy,measurement')
    page.locator('#researchScopeRun').click()
    page.wait_for_function("() => document.querySelector('#researchScopeStatus').textContent.includes('활성인 지식팩 목록도 같습니다')")
    assert '기준일에 활성: astronomy, computing, measurement' in b_result.inner_text()
    page.locator('#researchScopeClear').click()
    assert scope_export.is_disabled()
    assert page.locator('#researchScopeResultB').is_hidden()
    assert json.loads(page.locator('#researchReport').input_value()) == claim
    scope.locator('summary').click()
    page.locator('#researchFollowup').click()
    assert claim['id'] in page.locator('#researchStatus').inner_text()
    page.locator('#researchReplay').click()
    assert 'verified-local-replay' in page.locator('#researchStatus').inner_text()
    with page.expect_download() as dl:
        page.locator('#researchExport').click()
    assert dl.value.suggested_filename == 'logos-research.json'
    mixed = run('compound', {'question':'Is a whale an animal?',
                             'secondQuestion':'지식 논리: astronomy.ceres | instance_of | astronomy.planet'})
    assert mixed['claims'][-1]['disposition'] == 'withheld'
    assert page.locator('#researchExplanationItems [data-explanation-code="insufficient-evidence"]').count() == 1
    assert 'proof, proof2' in page.locator('#researchExplanationItems [data-explanation-code="partial-conjunction"]').inner_text()
    comparison = run('hypothesis', {'source':'astronomy.earth','target':'astronomy.jupiter'})
    assert any(c['kind']=='hypothesis' and c['disposition']=='hypothesis-only' for c in comparison['claims'])
    page.locator('#researchHypothesisChoice').locator('xpath=ancestor::details').locator('summary').click()
    page.locator('#researchHypothesisConsent').check()
    page.locator('#researchHypothesisReview').click()
    documentary = json.loads(page.locator('#researchDocumentary').input_value())
    assert documentary['record']['report']['missingQuantitativeBridge'] is True
    assert documentary['confirmed'] is False
    assert json.loads(page.locator('#researchReport').input_value())['id'] == comparison['id']
    model = run('quantitative', {'model':{'preset':'motion','values':{'speed':'2','duration':'30'},'goalOp':'ge','threshold':'60','seed':42}})
    assert model['claims'][0]['value']['quantity']['value'] == '60'
    assert model['claims'][0]['disposition'] == 'conditional'
    page.locator('#researchObservationPanel summary').click()
    page.locator('#researchObservationValue').fill('59')
    page.locator('#researchSameConditions').check()
    page.locator('#researchObservationAdd').click()
    observed = json.loads(page.locator('#researchObservationRecord').input_value())
    assert observed[0]['verified'] is False and observed[0]['residual']['value'] == '-1'
    assert json.loads(page.locator('#researchReport').input_value()) == model
    with page.expect_download() as side:
        page.locator('#researchObservationExport').click()
    assert side.value.suggested_filename == 'logos-research-observation.json'
    page.locator('#researchFields').fill('{}')
    assert page.locator('#researchObservationRecord').input_value() == ''
    assert page.locator('#researchReport').input_value() == ''
    assert page.locator('#researchExport').is_disabled()
    assert page.locator('#researchExplanationPanel').is_hidden()
    assert page.locator('#researchExplanationItems li').count() == 0
    page.locator('#researchFields').fill('{not-json}')
    page.locator('#researchPrepare').click()
    assert page.locator('#researchExplanationPanel').is_visible()
    assert '입력 형식' in page.locator('#researchExplanationNotice').inner_text()
    assert page.locator('#researchExplanationItems li').count() == 0
    assert page.locator('#researchReport').input_value() == ''
    page.locator('#researchType').select_option('claim')
    page.locator('#researchFields').fill('{"question":"고래는 동물인가?"}')
    page.locator('#researchPrepare').click()
    page.locator('#researchCancel').click()
    assert page.locator('#researchStatus').inner_text() == 'cancelled'
    assert page.locator('#researchRun').is_disabled()
    passed('research: proof, hypothesis, conditional model, bilingual followup, replay, export and invalidation')


def focused_chat(browser, label, url, options, origin, out, index, reference=False):
    case = {'name': label, 'iteration': index, 'passed': False, 'checks': []}
    restricted = label.endswith('desktop-file') and index == 5
    case['storage_restricted'] = restricted
    ctx = browser.new_context(**options)
    page = ctx.new_page()
    page.set_default_timeout(10000)
    page.add_init_script(f'({CHAT_OBSERVER})()')
    if restricted:
        page.add_init_script("""Object.defineProperty(window, 'localStorage', {
            get() { throw new DOMException('synthetic storage denial', 'SecurityError'); }
        });""")
    errors, external = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and re.search(r'Content Security Policy|Refused to', m.text, re.I) else None)
    def record_request(request):
        u = urlsplit(request.url)
        if u.scheme in ('http', 'https') and f'{u.scheme}://{u.netloc}' != origin:
            external.append(request.url)
    page.on('request', record_request)
    try:
        start = time.perf_counter()
        page.goto(url, wait_until='domcontentloaded', timeout=15000)
        expect(page.locator('#engineStatus')).to_have_text('LOCAL ENGINE ONLINE')
        case['startup_ms'] = round((time.perf_counter() - start) * 1000, 1)
        stored = page.evaluate(CHAT_STORAGE)
        ask = functools.partial(ask_reference_chat if reference else ask_chat, page, case)
        recent_chat_gate(page, case['checks'].append, ask)
        if not reference:
            multilingual_gate(page, case['checks'].append, ask)
            interaction_gate(page, case['checks'].append, ask)
            research_gate(page, case['checks'].append)
        if restricted:
            expect(page.locator('#memoryStatus')).to_contain_text('세션 전용')
            assert '세션' in ask('기억: 색=파랑')
            assert '파랑' in ask('기억 조회: 색')
            assert page.evaluate(CHAT_STORAGE) is None
        case['storage_changed'] = page.evaluate(CHAT_STORAGE) != stored
        assert not case['storage_changed'] and not errors and not external
        case['passed'] = True
    except Exception:
        case['error'] = traceback.format_exc()
        chat_failure(page, case)
        try:
            page.screenshot(path=str(out / f'{label}-focus-{index}-failure.png'), timeout=3000)
        except Exception:
            pass
    finally:
        case['page_errors'] = errors
        case['external_requests'] = external
        try:
            chat_statistics(page, case)
        except Exception as error:
            case['diagnostics_error'] = str(error)
        finally:
            ctx.close()
    print(json.dumps(case, ensure_ascii=False), flush=True)
    return case


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--artifacts', type=Path, default=ROOT.parent / 'logos-browser-smoke-results')
    parser.add_argument('--focus-repeats', type=int, default=5, choices=range(0, 11))
    parser.add_argument('--executable', help='Optional locally installed Chromium executable')
    parser.add_argument('--reference-html', type=Path, help='Optional prior built HTML in the repository root')
    args = parser.parse_args()
    reference = args.reference_html.resolve() if args.reference_html else None
    if reference and (reference.parent != ROOT or not reference.is_file()):
        parser.error('--reference-html must point to an existing file in the repository root')
    out = args.artifacts.resolve()
    out.mkdir(parents=True, exist_ok=True)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(QuietHandler, directory=str(ROOT)))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    origin = f'http://127.0.0.1:{server.server_port}'
    tests = sum(len(re.findall(r'^test\(', p.read_text(encoding='utf-8'), re.M)) for p in (ROOT / 'tests').glob('*.test.js'))
    report = {'cases': [], 'focused': [], 'reference': [], 'test_count_in_build': tests}
    try:
        with sync_playwright() as pw:
            launch = {'headless': True, 'args': ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']}
            if args.executable:
                launch['executable_path'] = args.executable
            browser = pw.chromium.launch(**launch)
            report['browser'] = browser.version
            for label, url, width, height in [
                ('desktop-http', origin + '/index.html?chatTiming=1', 1440, 900),
                ('mobile-http', origin + '/index.html?chatTiming=1', 390, 844),
                ('desktop-file', (ROOT / 'index.html').as_uri() + '?chatTiming=1', 1440, 900),
            ]:
                case = {'name': label, 'viewport': [width, height], 'passed': False, 'checks': []}
                report['cases'].append(case)
                options = dict(viewport={'width': width, 'height': height}, color_scheme='dark',
                               reduced_motion='reduce', is_mobile=label == 'mobile-http', has_touch=label == 'mobile-http')
                ctx = browser.new_context(**options)
                ctx.tracing.start(screenshots=True, snapshots=True)
                suite_start = time.perf_counter()
                page = ctx.new_page()
                page.set_default_timeout(10000)
                page.add_init_script(f'({CHAT_OBSERVER})()')
                errors, external = [], []
                page.on('pageerror', lambda e: errors.append(str(e)))
                page.on('console', lambda m: errors.append(m.text) if m.type == 'error' and re.search(r'Content Security Policy|Refused to', m.text, re.I) else None)
                def record_request(request):
                    u = urlsplit(request.url)
                    if u.scheme in ('http', 'https') and f'{u.scheme}://{u.netloc}' != origin:
                        external.append(request.url)
                page.on('request', record_request)
                is_http = url.startswith('http:')
                def passed(name):
                    case['checks'].append(name)
                ask = functools.partial(ask_chat, page, case)
                def memory():
                    return page.evaluate("JSON.parse(localStorage.getItem('logos01.v1.memory') || '{}')")
                try:
                    start = time.perf_counter()
                    page.goto(url, wait_until='domcontentloaded', timeout=15000)
                    expect(page.locator('#engineStatus')).to_have_text('LOCAL ENGINE ONLINE')
                    case['startup_ms'] = round((time.perf_counter() - start) * 1000, 1)
                    passed('load')
                    html = page.locator('html')
                    for mode in ['light', 'dark', 'system']:
                        page.locator('#themeMode').select_option(mode)
                        expect(html).to_have_attribute('data-theme', 'dark' if mode == 'system' else mode)
                        expect(html).to_have_attribute('data-theme-mode', mode)
                    page.emulate_media(color_scheme='light')
                    expect(html).to_have_attribute('data-theme', 'light')
                    passed('light/dark/system theme and OS change')
                    assert '8' in ask('2+3*2')
                    assert '후보' in ask('형태소 분석: 학교에서 친구를 만났어요')
                    ask('의미 분석: 나는 어제 도서관에서 책을 읽었어.')
                    assert '읽다' in page.locator('#semanticList').inner_text()
                    assert '저장' in ask('기억: 색=파랑')
                    assert '파랑' in ask('기억 조회: 색')
                    try:
                        before = memory()
                        assert before.get('색') == '파랑'
                        case['persistent_memory'] = True
                    except Exception:
                        if is_http:
                            raise
                        before = None
                        case['persistent_memory'] = False
                    passed('arithmetic, morphology, semantics, explicit memory')
                    text = ask('말투 변환: 격식체 | 나는 어제 도서관에서 책을 읽었어.')
                    assert '읽었습니다' in text and 'verified' in text
                    panels = page.locator('#trace > details.nlg-section')
                    trace = panels.filter(has=page.locator('summary', has_text='NATURAL LANGUAGE GENERATION'))
                    lab = panels.filter(has=page.locator('summary', has_text='NLG LABORATORY'))
                    expect(trace.locator('ul.trace-list').first).to_contain_text('speechLevel · match')
                    expect(trace.locator('ul.trace-list').first).to_contain_text('honorific · match')
                    passed('chat generation and review checks visible')
                    lab.locator('summary').first.click()
                    run = lab.get_by_role('button', name='문장 생성', exact=True)
                    output = lab.locator('ul.trace-list').first
                    run.click()
                    expect(output).to_contain_text('저는 어제 도서관에서 책을 읽었어요.')
                    expect(output).to_contain_text('재분석 검증: verified')
                    lab.get_by_label('술어 검색', exact=True).fill('먹다')
                    lab.get_by_label('술어 기본형', exact=True).select_option('먹다')
                    lab.get_by_label('목적어 / 명사 서술어', exact=True).fill('사과')
                    lab.get_by_label('말투', exact=True).select_option('formal')
                    run.click()
                    expect(output).to_contain_text('저는 어제 도서관에서 사과를 먹었습니다.')
                    expect(output).to_contain_text('speechLevel · match')
                    lab.get_by_label('술어 검색', exact=True).fill('읽다')
                    lab.get_by_label('술어 기본형', exact=True).select_option('읽다')
                    lab.get_by_label('주어 (빈칸: 생략)', exact=True).fill('선생님')
                    lab.get_by_label('목적어 / 명사 서술어', exact=True).fill('책')
                    lab.get_by_label('주체 높임', exact=True).select_option('true')
                    run.click()
                    expect(output).to_contain_text('선생님께서 어제 도서관에서 책을 읽으셨습니다.')
                    expect(output).to_contain_text('honorific · match')
                    expect(output).to_contain_text('재분석 검증: verified')
                    passed('interactive lab: novel combinations, speech, subject honorific')
                    json_panel = lab.locator('details').filter(has=page.locator('summary', has_text='실험실 생성 계획 JSON'))
                    json_panel.locator('summary').click()
                    area = json_panel.locator('textarea')
                    raw = area.input_value()
                    data = json.loads(raw)
                    assert data['ok'] and data['plan']['honorific'] is True
                    assert data['validation']['status'] == 'verified'
                    if is_http:
                        ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=origin)
                    json_panel.get_by_role('button', name='JSON 복사', exact=True).click()
                    # HTTP is a strict readback gate; file:// permission behavior is
                    # browser-specific. A genuine copy fallback is checked if shown.
                    expect(page.locator('#toast')).to_contain_text(re.compile('생성 JSON을 복사했습니다|선택된 JSON을 복사해 주세요'))
                    try:
                        if not is_http:
                            ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin='file://')
                        assert page.evaluate('navigator.clipboard.readText()') == raw
                        case['clipboard'] = 'readback passed'
                    except Exception:
                        if is_http:
                            raise
                        if '선택된 JSON' in page.locator('#toast').inner_text():
                            assert area.evaluate('(x) => x.selectionStart === 0 && x.selectionEnd === x.value.length')
                            case['clipboard'] = 'manual selection fallback passed'
                        else:
                            case['clipboard'] = 'copy reported; file clipboard readback unavailable'
                    passed('JSON plan and clipboard control')
                    lab.get_by_label('주어 (빈칸: 생략)', exact=True).fill('나')
                    run.click()
                    expect(output).to_contain_text('생성 상태: 유보')
                    expect(output).to_contain_text('self-honorific')
                    if before is not None:
                        assert memory() == before
                    passed('invalid plan withheld; lab does not write memory')
                    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), 'horizontal overflow'
                    case['webgl'] = page.evaluate("document.getElementById('fallback').hidden && !!document.getElementById('robot').getContext('webgl')")
                    if not case['webgl']:
                        expect(page.locator('#fallback')).to_be_visible()
                    if label == 'desktop-http':
                        assert case['webgl'], 'WebGL must actually initialize in the desktop browser gate'
                    page.locator('#resetRobot').click()
                    passed('layout and robot')
                    page.screenshot(path=str(out / (label + '-lab.png')), full_page=True, animations='disabled')
                    page.locator('#newChat').click()
                    expect(trace.locator('ul.trace-list').first).to_contain_text('입력을 기다리는 중')
                    expect(output).to_contain_text('입력을 기다리는 중')
                    assert '파랑' in ask('기억 조회: 색')
                    if before is not None:
                        page.reload(wait_until='domcontentloaded')
                        expect(page.locator('#engineStatus')).to_have_text('LOCAL ENGINE ONLINE')
                        assert '파랑' in ask('기억 조회: 색')
                    page.locator('#tab-growth').click()
                    expect(page.locator('#languageStats')).to_contain_text(f'자동 테스트 · {tests:,}개')
                    episodic_gate(page,ctx,origin,label,passed,ask,errors,external)
                    reasoning_gate(page,passed,ask)
                    compositional_gate(page,passed,ask,label)
                    knowledge_gate(page,passed,ask)
                    context_gate(page,passed,ask)
                    meta_gate(page,passed,ask)
                    learning_gate(page,passed,ask)
                    assert '8' in ask('2+3*2')
                    recent_chat_gate(page, passed, ask)
                    chat_recovery_gate(page, passed, ask)
                    chat_episode_anchor_gate(page, passed, ask)
                    catalog_chat_gate(page, passed, ask)
                    multilingual_gate(page, passed, ask)
                    interaction_gate(page, passed, ask)
                    research_gate(page, passed)
                    chat_rendering_gate(page, passed, ask, case['webgl'])
                    page.screenshot(
                        path=str(out / (label + '-reasoning.png')),
                        full_page=True,
                        animations='disabled',
                        timeout=30_000,
                    )
                    assert not errors, errors
                    assert not external, external
                    passed('new chat reset, memory persistence where supported, growth, no JS/CSP errors or external requests')
                    case['passed'] = True
                except Exception:
                    case['error'] = traceback.format_exc()
                    chat_failure(page, case)
                    try:
                        page.screenshot(path=str(out / (label + '-failure.png')), full_page=True, timeout=3000)
                    except Exception:
                        pass
                finally:
                    case['page_errors'] = errors
                    case['external_requests'] = external
                    case['duration_ms'] = round((time.perf_counter() - suite_start) * 1000, 1)
                    try:
                        chat_statistics(page, case)
                        ctx.tracing.stop(path=str(out / f'{label}-trace.zip') if not case['passed'] else None)
                    except Exception as error:
                        case['diagnostics_error'] = str(error)
                    finally:
                        ctx.close()
                    print(json.dumps({k: v for k, v in case.items() if k not in ('chat_timings', 'browser_metrics')}, ensure_ascii=False), flush=True)
                for index in range(1, args.focus_repeats + 1):
                    if reference:
                        old_url = origin + '/' + reference.name if is_http else reference.as_uri()
                        report['reference'].append(focused_chat(browser, 'reference-'+label, old_url, options, origin, out, index, reference=True))
                    report['focused'].append(focused_chat(browser, label, url, options, origin, out, index))
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
        (out / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    if (len(report['cases']) != 3 or len(report['focused']) != 3 * args.focus_repeats
            or not all(c['passed'] for c in report['cases'] + report['focused'])):
        raise SystemExit('Browser gate failed or could not run; inspect report.json.')


if __name__ == '__main__':
    main()
